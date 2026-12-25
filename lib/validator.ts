/**
 * validator.ts
 *
 *  DVB-I-tools
 *  Copyright (c) 2021-2026, Paul Higgs
 *  BSD-2-Clause license, see LICENSE.txt file
 *
 * Starts the validator: the configuration (config.ts), the cluster workers, the checkers and service list registry
 * (services.ts), the Express application (app.ts) and its listeners (server.ts)
 */

import process from "process"
import cluster from "cluster"
import chalk from "chalk"
import commandLineArgs from "command-line-args"

import { ConfigError, applyFetchPolicy, checkMarkets, loadConfig } from "./config.ts"
import type { ValidatorConfig } from "./config.ts"
import { createServices } from "./services.ts"
import { LoadMarkets, MarketsError } from "dvb-i-validator/internal/markets.ts"
import { createApp } from "./app.ts"
import { startServer, startWorkers } from "./server.ts"

/**
 * start the validation and service list registry endpoints
 *
 * @param {commandLineArgs.CommandLineOptions} app_options  Command Line Arguments - see OptionDefinitions in all-in-one.ts
 */
export default function validator(app_options: commandLineArgs.CommandLineOptions): void {
	let config: ValidatorConfig
	try {
		config = loadConfig(app_options)
	} catch (err) {
		if (!(err instanceof ConfigError)) throw err
		console.log(chalk.red(err.message))
		process.exit(1)
	}
	applyFetchPolicy(config)
	// the markets are checked before any worker is started, so that a markets file that is not valid, or a default market
	// that is not defined (issue #209), stops the start-up instead of every worker (issue #119)
	try {
		LoadMarkets({ useURLs: config.useURLs, async: false, verbose: false })
		checkMarkets(config)
	} catch (err) {
		if (!(err instanceof MarketsError || err instanceof ConfigError)) throw err
		console.log(chalk.red(err.message))
		process.exit(1)
	}

	if (config.workers != 0 && cluster.isPrimary) startWorkers(config.workers)
	else startServer(config, createApp(config, createServices(config)))
}
