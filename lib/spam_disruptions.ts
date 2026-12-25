/**
 * spam_disruptions.ts
 *
 *  DVB-I-tools
 *  Copyright (c) 2021-2026, Paul Higgs
 *  BSD-2-Clause license, see LICENSE.txt file
 *
 * The spam blocker (issue #198): a host that asks for one of the paths network scanners probe (e.g. /wp-login.php,
 * /.env) is banned at once, for spamBlocker.banDays days. The connection of that request, and of every later request from
 * the host while it is banned, is closed without a response: to a scanner the server looks like one that does not answer,
 * which is the answer most likely to make it drop the host. The scanners seen crawl, coming back about once a day with
 * several URLs, so the ban is long enough to cover their next visit.
 *
 * The paths are given by the spamBlocker section of the server's configuration file (issue #147), each a path, or a prefix
 * when it ends with "*". They are compared without case. A path that the validator answers cannot be given
 * (neverSpamPathOf()), so a client of the validator is never banned for using it. "endpoints" is DEFAULT_SPAM_ENDPOINTS unless
 * a file gives its own list (which may be []), and "additionalEndpoints" are added to it (spamEndpoints()). So this adds two
 * paths to the coded list:
 *
 *	"spamBlocker": {
 *		"enabled": true,
 *		"additionalEndpoints": [ "/here", "/there*" ],
 *		"banDays": 7
 *	}
 *
 * and with "endpoints": [] as well, the spam blocker uses only those two.
 *
 * The bans are kept in BAN_FILE in the log folder (files.logs), when it exists, so that they are shared by the workers
 * (--workers) and kept across a restart. Each blocked request and refused connection is also written to LOG_FILE there,
 * one line each, for the deployment's firewall (e.g. fail2ban, see the README):
 *
 *	2026-12-04T10:15:00.000Z spam-blocker BLOCKED host=192.0.2.7 path=/wp-login.php
 *	2026-12-04T10:15:01.000Z spam-blocker REFUSED host=192.0.2.7 path=/.env
 *
 * The host is req.ip, so behind a proxy it is the client the proxy reports (the application trusts the first proxy). The
 * server's own addresses (localhost) are never banned
 */

import { appendFileSync, existsSync, readFileSync, renameSync, statSync, writeFileSync } from "fs"
import { join } from "path"
import chalk from "chalk"
import express from "express"

import type { StatsType } from "dvb-i-common/internal/globals.ts"
import { MARKET_IMAGE_ASSETS } from "./market_images.ts"
import { forLog } from "dvb-i-common/internal/utils.ts"

// the settings of the spam blocker, from the configuration (config_file.ts)
export type SpamBlockerSettings = {
	endpoints: string[] // the paths that ban a host, each a path or a prefix ending with "*"
	banDays: number // how long a host is banned for
}

// the files of the spam blocker, in the log folder
export const BAN_FILE = "spam-bans.json",
	LOG_FILE = "spam-blocker.log"

const DAY_MS = 24 * 60 * 60 * 1000
// the number of probed paths shown on /stats
const TOP_PATHS = 5

// the default endpoints of the spam blocker: the paths most often probed by the scanners seen on the deployments. They are only
// here, not copied in the repository's configuration files (all-in-one.json, csr.json), so a new path is added here alone
export const DEFAULT_SPAM_ENDPOINTS: readonly string[] = Object.freeze([
	"/wp-*",
	"/wordpress*",
	"/xmlrpc.php",
	"/.env*",
	"/.git/*",
	"/.git",
	"/.aws/*",
	"/.ssh/*",
	"/.vscode/*",
	"/.ds_store",
	"/mcp",
	"/sse",
	"/phpmyadmin*",
	"/pma/*",
	"/myadmin*",
	"/phpinfo*",
	"/info.php",
	"/cgi-bin/*",
	"/vendor/*",
	"/_next/*",
	"/actuator*",
	"/api",
	"/api/*",
	"/app",
	"/app/*",
	"/admin*",
	"/administrator*",
	"/boaform/*",
	"/hnap1*",
	"/owa/*",
	"/ecp/*",
	"/autodiscover/*",
	"/remote/*",
	"/solr/*",
	"/console*",
	"/manager/*",
	"/druid/*",
	"/telescope/*",
	"/server-status",
	"/config.json",
	"/backup*",
])

// the paths that no endpoint of the spam blocker may match, as asking for one is not a sign of a scanner. This is not a list of
// routes: an endpoint that matches one is refused when the configuration is read (endpointProblem())
const NEVER_SPAM_PATHS: readonly string[] = [
	// the paths that the servers answer (those of csr.ts are among them)
	"/",
	"/check",
	...["sl", "cg", "pl", "slr", "ait", "image"].flatMap((type) => [`/validate_${type}`, `/validate_${type}_json`]),
	"/query",
	"/reload",
	"/stats",
	"/langs",
	"/markets",
	"/healthz",
	"/ui/validator.css",
	"/ui/validator.js",
	"/ui/theme.js",
	// the images of the markets (issue #265)
	...MARKET_IMAGE_ASSETS.map((asset) => asset.path),
	"/ui/dvb-i-logo.svg",
	"/favicon.ico",
	"/robots.txt",
	// the paths that the servers do not answer, but that legitimate clients ask for: search engines, browsers and certificate
	// authorities
	"/sitemap.xml",
	"/apple-touch-icon.png",
	"/apple-touch-icon-precomposed.png",
	"/.well-known/security.txt",
	"/.well-known/acme-challenge/token",
]

/**
 * the endpoints of the spam blocker: those of spamBlocker.endpoints (the coded list unless a file gives its own, which may
 * be []), and those of spamBlocker.additionalEndpoints after them, each once
 *
 * @param {string[]} endpoints   spamBlocker.endpoints
 * @param {string[]} additional  spamBlocker.additionalEndpoints
 * @returns {string[]} the endpoints the spam blocker uses
 */
export function spamEndpoints(endpoints: readonly string[], additional: readonly string[] = []): string[] {
	return [...new Set([...endpoints, ...additional])]
}

/**
 * whether a path is one of an endpoint's: the path itself, or any path that starts with its prefix when it ends with "*".
 * Both are compared without case
 */
export function endpointMatches(endpoint: string, path: string): boolean {
	const e = endpoint.toLowerCase(),
		p = path.toLowerCase()
	return e.endsWith("*") ? p.startsWith(e.slice(0, -1)) : p == e
}

/**
 * the first of NEVER_SPAM_PATHS that an endpoint matches, which makes it one that cannot be given
 */
export function neverSpamPathOf(endpoint: string): string | undefined {
	return NEVER_SPAM_PATHS.find((path) => endpointMatches(endpoint, path))
}

/**
 * what is wrong with an endpoint, for the configuration file (config_file.ts), or undefined when it can be given
 */
export function endpointProblem(endpoint: unknown): string | undefined {
	if (typeof endpoint != "string" || !endpoint.startsWith("/")) return `${JSON.stringify(endpoint)} must start with "/"`
	if (endpoint.indexOf("*") != -1 && endpoint.indexOf("*") != endpoint.length - 1) return `${JSON.stringify(endpoint)} may only have "*" at its end`
	const path = neverSpamPathOf(endpoint)
	return path ? `${JSON.stringify(endpoint)} would block ${JSON.stringify(path)}, a path of the validator or one that legitimate clients ask for` : undefined
}

// an IPv4 address in IPv6 form (::ffff:192.0.2.7) is the IPv4 address
const hostOf = (ip: string | undefined): string => (ip ?? "").replace(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/i, "$1")
// the server's own addresses, which are never banned
const isLocal = (host: string): boolean => host == "" || host == "::1" || host.startsWith("127.")

type Bans = Map<string, number> // the host, and when its ban ends (ms since the epoch)

/**
 * the spam blocker of a server
 */
export class SpamBlocker {
	readonly #endpoints: readonly string[]
	readonly #banMs: number
	readonly #banFile?: string
	readonly #logFile?: string
	readonly #now: () => number
	#bans: Bans = new Map()
	#banFileState = "" // the modification time and size of the ban file when it was last read or written
	#blocked = 0
	#refused = 0
	readonly #paths = new Map<string, number>()

	/**
	 * @param {SpamBlockerSettings} settings   the endpoints and the length of a ban
	 * @param {string}              logFolder  the folder of the ban file and the log of the spam blocker, used when it exists
	 * @param {function}            now        the time, in ms since the epoch (for the tests)
	 */
	constructor(settings: SpamBlockerSettings, logFolder?: string, now: () => number = Date.now) {
		this.#endpoints = Object.freeze([...settings.endpoints])
		this.#banMs = settings.banDays * DAY_MS
		if (logFolder && existsSync(logFolder)) {
			this.#banFile = join(logFolder, BAN_FILE)
			this.#logFile = join(logFolder, LOG_FILE)
		}
		this.#now = now
	}

	// the bans in the ban file, without those that have ended
	#readBanFile(): Bans {
		const bans: Bans = new Map(),
			now = this.#now()
		if (!this.#banFile || !existsSync(this.#banFile)) return bans
		try {
			const content: unknown = JSON.parse(readFileSync(this.#banFile, { encoding: "utf8" }))
			if (typeof content == "object" && content != null) for (const [host, until] of Object.entries(content)) if (typeof until == "number" && until > now) bans.set(host, until)
		} catch (err) {
			console.log(chalk.red(`spam blocker: ${this.#banFile} cannot be read (${(err as Error).message})`))
		}
		return bans
	}

	// the modification time and size of the ban file, or "none"
	#banFileStateNow(): string {
		try {
			const stat = statSync(this.#banFile!)
			return `${stat.mtimeMs}:${stat.size}`
		} catch {
			return "none"
		}
	}

	// read the ban file again when another worker (or another run of the server) has changed it
	#refresh(): void {
		if (!this.#banFile) return
		const state = this.#banFileStateNow()
		if (state == this.#banFileState) return
		this.#banFileState = state
		this.#bans = this.#readBanFile()
	}

	// ban a host, and write the bans to the ban file, with those other workers have added since it was read
	#ban(host: string): void {
		const until = this.#now() + this.#banMs
		this.#bans.set(host, until)
		if (!this.#banFile) return
		const bans = this.#readBanFile()
		for (const [h, u] of this.#bans) if (u > this.#now() && (bans.get(h) ?? 0) < u) bans.set(h, u)
		this.#bans = bans
		try {
			const temporary = `${this.#banFile}.${process.pid}`
			writeFileSync(temporary, JSON.stringify(Object.fromEntries(bans), null, "\t"))
			renameSync(temporary, this.#banFile)
			this.#banFileState = this.#banFileStateNow()
		} catch (err) {
			console.log(chalk.red(`spam blocker: ${this.#banFile} cannot be written (${(err as Error).message})`))
		}
	}

	// a line of the log, for the deployment's firewall
	#log(action: "BLOCKED" | "REFUSED", host: string, path: string): void {
		const line = `${new Date(this.#now()).toISOString()} spam-blocker ${action} host=${forLog(host)} path=${forLog(encodeURI(decodeURIOrSame(path)))}`
		console.log(chalk.yellow(line))
		if (this.#logFile)
			try {
				appendFileSync(this.#logFile, `${line}\n`)
			} catch (err) {
				console.log(chalk.red(`spam blocker: ${this.#logFile} cannot be written (${(err as Error).message})`))
			}
	}

	/**
	 * whether a host is banned now
	 */
	isBanned(host: string): boolean {
		this.#refresh()
		const until = this.#bans.get(host)
		return until != undefined && until > this.#now()
	}

	/**
	 * the middleware, registered before every other route and middleware. A request from a banned host, or for one of
	 * the endpoints, has its connection closed without a response
	 */
	middleware(): express.RequestHandler {
		return (req: express.Request, res: express.Response, next: express.NextFunction) => {
			const host = hostOf(req.ip)
			if (isLocal(host)) return next()
			if (this.isBanned(host)) {
				this.#refused++
				this.#log("REFUSED", host, req.path)
			} else if (this.#endpoints.some((endpoint) => endpointMatches(endpoint, req.path))) {
				this.#blocked++
				const path = req.path.toLowerCase()
				this.#paths.set(path, (this.#paths.get(path) ?? 0) + 1)
				this.#ban(host)
				this.#log("BLOCKED", host, req.path)
			} else return next()
			req.socket.destroy()
		}
	}

	/**
	 * the statistics of /stats: those of this process (each worker has its own), and the hosts banned now (by every worker)
	 */
	stats(): StatsType {
		this.#refresh()
		const now = this.#now()
		const top = [...this.#paths.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, TOP_PATHS)
		return {
			"blocked requests": this.#blocked,
			"refused requests": this.#refused,
			"hosts banned now": [...this.#bans.values()].filter((until) => until > now).length,
			"most probed paths": top.length == 0 ? "none" : top.map(([path, count]) => `${path} (${count})`).join(", "),
			"ban (days)": this.#banMs / DAY_MS,
		}
	}
}

// a path as it is, when it cannot be decoded
function decodeURIOrSame(path: string): string {
	try {
		return decodeURI(path)
	} catch {
		return path
	}
}
