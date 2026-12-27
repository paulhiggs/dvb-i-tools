/**
 * info.ts
 *
 *  DVB-I-tools
 *  Copyright (c) 2021-2026, Paul Higgs
 *  BSD-2-Clause license, see LICENSE.txt file
 *
 * Information pages: /stats (the system, the application with the versions of its packages, the running configuration, the spam blocker and the request counts of each
 * checker), /langs (the languages known to the service list checker) and /markets (the markets, issue #119). The pages are
 * drawn by ui.ts
 */

import os from "node:os"
import process from "process"
import { readFileSync } from "fs"
import { join } from "path"
import express from "express"

import { drawLanguages, drawMarkets, drawStats } from "../ui.ts"
import { allowedMarkets, chooseMarket } from "dvb-i-validator/internal/markets.ts"
import { describeMarket } from "../market_description.ts"
import { read_string_options } from "dvb-i-common/internal/globals.ts"
import type { StatsType } from "dvb-i-common/internal/globals.ts"
import { SERVER_ROOT } from "../server_root.ts"
import { packageVersions } from "../package_versions.ts"
import type { ValidatorServices } from "../services.ts"
import type { ValidatorConfig } from "../config.ts"
import { ALL_IN_ONE_SETTINGS, runningConfiguration } from "../config_file.ts"
import type { SpamBlocker } from "../spam_disruptions.ts"

const pkg = JSON.parse(readFileSync(join(SERVER_ROOT, "package.json"), read_string_options).toString())

/**
 * the /stats and /langs pages
 *
 * @param {ValidatorConfig}   config    the configuration, shown on /stats (issue #147)
 * @param {ValidatorServices} services  the checkers and service list registry, whose statistics are shown
 * @param {SpamBlocker}       spamBlocker  the spam blocker, when it is enabled, whose statistics are shown (issue #198)
 * @returns {express.Router} the router
 */
export function infoRouter(config: ValidatorConfig, services: ValidatorServices, spamBlocker?: SpamBlocker): express.Router {
	const configuration = runningConfiguration(ALL_IN_ONE_SETTINGS, config.settings, config.configFiles)
	// the server's version, then those of its packages and the npm packages they use, as installed (issue #313)
	const application = { version: pkg?.version ? pkg.version : "unknown", ...packageVersions() }
	const router = express.Router()
	const { slcheck, plcheck, cgcheck, slrcheck, aitcheck, imagecheck, csr } = services

	router.get("/stats", async (req: express.Request, res: express.Response) => {
		const InactiveFeatureStats = { active: "false" }
		await drawStats(req, res, [
			[
				"System",
				{
					arch: os.arch(),
					endianness: os.endianness(),
					host: os.hostname(),
					os: os.type(),
					numCPUs: os.cpus().length,
					machine: os.machine(),
					platform: os.platform(),
					release: os.release(),
					version: os.version(),
					node: process.version,
				},
			],
			["Application", application],
			["Configuration", configuration],
			...(spamBlocker ? [["Spam blocker", spamBlocker.stats()] as [string, StatsType]] : []),
			["CSR", csr ? csr.stats() : InactiveFeatureStats],
			["SL", slcheck ? slcheck.stats() : InactiveFeatureStats],
			["PL", plcheck ? plcheck.stats() : InactiveFeatureStats],
			["SLR", slrcheck ? slrcheck.stats() : InactiveFeatureStats],
			["CG", cgcheck ? cgcheck.stats() : InactiveFeatureStats],
			["AIT", aitcheck ? aitcheck.stats() : InactiveFeatureStats],
			["Image", imagecheck ? imagecheck.stats() : InactiveFeatureStats],
		])
		res.status(200).end()
	})

	// the markets (issue #119), with the default market of the deployment marked (issue #209): HTML, or JSON with format=json
	// or Accept: application/json
	router.get("/markets", async (req: express.Request, res: express.Response) => {
		const defaultMarket = chooseMarket(undefined, config).market
		// only the markets this validator offers (issue #213)
		const markets = allowedMarkets(config).map((m) => describeMarket(m, m.id == defaultMarket))
		const json = req.query.format == "json" || (req.query.format == undefined && req.accepts(["text/html", "application/json"]) == "application/json")
		res.vary("Accept")
		if (json) res.status(200).json(markets)
		else {
			await drawMarkets(req, res, markets)
			res.status(200).end()
		}
	})

	router.get("/langs", async (req: express.Request, res: express.Response) => {
		const langs = slcheck ? (slcheck.langs(true) as Record<string, string[]>) : { empty: [] }
		await drawLanguages(req, res, langs)
		res.status(200).end()
	})
	return router
}
