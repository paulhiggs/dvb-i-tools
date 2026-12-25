/**
 * config_file.ts
 *
 *  DVB-I-tools
 *  Copyright (c) 2026, Paul Higgs
 *  BSD-2-Clause license, see LICENSE.txt file
 *
 * The configuration files of the servers (issues #147, #190), in the program's folder (the folder of all-in-one.ts and
 * csr.ts): all-in-one.json and csr.json, the repository's, and then the deployment's own all-in-one.local.json and
 * csr.local.json over them (not in git), each read when it exists. The command line options win over both, and a setting
 * that no file gives has the value coded here.
 *
 * A file is checked in this module, with no JSON schema: an unknown setting, a value of the wrong type or out of range,
 * and a file that cannot be read or parsed are all reported together, as one ConfigError, which stops the start-up.
 *
 * Each setting gives the value of one option (the name used on the command line, when the setting is also a command
 * line option), so the result is the same set of options as the command line gives (see loadConfig() in config.ts)
 */

import { existsSync, readFileSync } from "fs"
import { basename, dirname, resolve } from "path"
import chalk from "chalk"

import { Default_SLEPR, SERVER_ROOT } from "./server_root.ts"
import {
	CORSoptions,
	CORSlibrary,
	DEFAULT_FETCH_TIMEOUT_MS,
	DEFAULT_IMAGE_TIMEOUT_MS,
	DEFAULT_USER_AGENT,
	HTTPPort,
	SHUTDOWN_GRACE_MS,
	read_string_options,
} from "dvb-i-common/internal/globals.ts"
import { DEFAULT_PROCESSING, SLR_Processing_Modes } from "dvb-i-slepr"
import { DEFAULT_MAX_TRAVERSAL } from "dvb-i-validator/internal/safe_fetch.ts"
import { NO_MARKET, chooseMarket, isNoMarket } from "dvb-i-validator/internal/markets.ts"
import { DEFAULT_USER_AGENT_SETTINGS, userAgentNameProblem, userAgentRevisionProblem } from "dvb-i-validator/internal/user_agent.ts"
import { HasProperty } from "dvb-i-common/internal/utils.ts"
import { DEFAULT_SPAM_ENDPOINTS, endpointProblem } from "./spam_disruptions.ts"
import type { StatsType } from "dvb-i-common/internal/globals.ts"

// a problem with the configuration, which stops the validator from starting
export class ConfigError extends Error {}

/**
 * the type of a setting's value:
 * - boolean, string
 * - port: a whole number from 0 to 65535
 * - count: a whole number, 0 or more
 * - positive: a whole number, 1 or more
 * - path: the name of a file or folder. A relative name in a configuration file is relative to the folder of that file
 * - endpoints: a list of URL paths, each starting with "/", and a prefix when it ends with "*". None may match a path of the
 *   validator (spam_disruptions.ts)
 * - html: markup the validator shows as it is (the Message Of The Day), or "" for none
 * - limit: a whole number, 1 or more, or "unlimited" (issue #194)
 * - market: the id of a market, or "" or "none" for no market (issue #209). That the market is defined is checked once the
 *   markets are loaded (checkMarkets() in config.ts)
 * - markets: "" for no market, or a list of the ids of markets, in any case (issue #213). That they are defined is checked
 *   once the markets are loaded (checkMarkets() in config.ts). An empty list is the same as ""
 * - uaName: a name in the User-Agent of a validation (issue #208)
 * - uaRevision: the A177 revision in it, "none", or "" for the latest
 */
export type SettingType = "boolean" | "string" | "port" | "count" | "positive" | "path" | "endpoints" | "html" | "limit" | "market" | "markets" | "uaName" | "uaRevision"

// the value of a "limit" setting with no limit
export const UNLIMITED = "unlimited"

export type SettingDefinition = {
	path: string // where the setting is in the file, e.g. "server.httpPort"
	option: string // the option it gives: the command line option, when it is one
	type: SettingType
	default: unknown // the value coded in the validator, used when no file gives the setting
	values?: readonly string[] // the values a string may have
	invert?: boolean // the setting is the opposite of its option, e.g. features.sl and --nosl
	description: string
}

// the settings of every server that reads the reference data, uses the network and logs its requests
const MB = 1024 * 1024
const commonSettings = (port: number, workers: { default: number; description: string }): SettingDefinition[] => [
	{ path: "server.httpPort", option: "port", type: "port", default: port, description: "the HTTP port to listen on" },
	{ path: "server.httpsPort", option: "sport", type: "port", default: port + 1, description: "the HTTPS port to listen on, when the key and certificate exist" },
	{ path: "server.tls.key", option: "tls_key", type: "path", default: resolve(SERVER_ROOT, "selfsigned.key"), description: "the private key of the HTTPS server" },
	{ path: "server.tls.certificate", option: "tls_certificate", type: "path", default: resolve(SERVER_ROOT, "selfsigned.crt"), description: "the certificate of the HTTPS server" },
	{ path: "server.workers", option: "workers", type: "count", ...workers },
	{ path: "server.corsMode", option: "CORSmode", type: "string", values: CORSoptions, default: CORSlibrary, description: "the CORS handling" },
	{
		path: "server.shutdownGraceMs",
		option: "shutdown_grace_ms",
		type: "positive",
		default: SHUTDOWN_GRACE_MS,
		description: "how long a shutdown waits for the requests in progress (ms)",
	},
	{
		path: "fetch.userAgent",
		option: "user_agent",
		type: "string",
		default: DEFAULT_USER_AGENT,
		description: 'the plain User-Agent, followed by the Node.js version: of the requests for reference data, and of a validation with the revision "none"',
	},
	{ path: "fetch.timeoutMs", option: "fetch_timeout_ms", type: "positive", default: DEFAULT_FETCH_TIMEOUT_MS, description: "the timeout of a retrieval (ms)" },
	{ path: "slr.file", option: "CSRfile", type: "path", default: Default_SLEPR.file, description: "the master SLEPR document" },
	{ path: "slr.mode", option: "SLRmode", type: "string", values: SLR_Processing_Modes, default: DEFAULT_PROCESSING, description: "the processing of the SLR response" },
	{ path: "referenceData.useURLs", option: "urls", type: "boolean", default: false, description: "load the reference data from the network" },
	{ path: "files.logs", option: "logs", type: "path", default: resolve(SERVER_ROOT, "logs"), description: "the folder of the request log, used when it exists" },
	{ path: "spamBlocker.enabled", option: "spam_blocker", type: "boolean", default: false, description: "enable the frustrator for network scanners" },
	{
		path: "spamBlocker.endpoints",
		option: "spam_endpoints",
		type: "endpoints",
		default: DEFAULT_SPAM_ENDPOINTS,
		description: 'the paths that ban the host that asks for one, each a path or a prefix ending with "*" (the coded list by default)',
	},
	{
		path: "spamBlocker.additionalEndpoints",
		option: "spam_additional_endpoints",
		type: "endpoints",
		default: [],
		description: "paths added to spamBlocker.endpoints, in the same form",
	},
	{ path: "spamBlocker.banDays", option: "spam_ban_days", type: "positive", default: 7, description: "how many days a host that asked for one of the paths is banned for" },
]

const feature = (name: string, option: string, what: string): SettingDefinition => ({
	path: `features.${name}`,
	option,
	type: "boolean",
	default: true,
	invert: true,
	description: `offer ${what}`,
})

// the settings of all-in-one.ts (all-in-one.json)
export const ALL_IN_ONE_SETTINGS: readonly SettingDefinition[] = Object.freeze([
	...commonSettings(HTTPPort.all_in_one, { default: 0, description: "the number of cluster workers, or 0 for a single process" }),
	{ path: "server.motd", option: "motd", type: "html", default: "", description: "the HTML of the Message Of The Day, shown at the top of each page (none when empty)" },
	{ path: "server.maxDocumentBytes", option: "max_document_bytes", type: "positive", default: 10 * MB, description: "the largest document that can be sent to be validated" },
	feature("sl", "nosl", "Service List validation"),
	feature("pl", "nopl", "Playlist validation"),
	feature("cg", "nocg", "Content Guide validation"),
	feature("slr", "noslr", "Service List Registry validation"),
	feature("ait", "noait", "XML AIT validation"),
	feature("image", "noimage", "the validation of single images"),
	feature("csr", "nocsr", "the SLR function (/query)"),
	{
		path: "fetch.dvbiUserAgent.revision",
		option: "ua_revision",
		type: "uaRevision",
		default: DEFAULT_USER_AGENT_SETTINGS.revision,
		description: 'the A177 revision in the User-Agent of a validation, when neither the request nor its market gives one, "none" for the plain User-Agent, or "" for the latest',
	},
	{
		path: "fetch.dvbiUserAgent.vendorName",
		option: "ua_vendor_name",
		type: "uaName",
		default: DEFAULT_USER_AGENT_SETTINGS.vendorName,
		description: "the vendor name in the User-Agent of a validation",
	},
	{
		path: "fetch.dvbiUserAgent.modelName",
		option: "ua_model_name",
		type: "uaName",
		default: DEFAULT_USER_AGENT_SETTINGS.modelName,
		description: "the model name in the User-Agent of a validation",
	},
	{
		path: "fetch.dvbiUserAgent.familyName",
		option: "ua_family_name",
		type: "uaName",
		default: DEFAULT_USER_AGENT_SETTINGS.familyName,
		description: "the family name in the User-Agent of a validation",
	},
	{
		path: "fetch.dvbiUserAgent.hardwareVersion",
		option: "ua_hardware_version",
		type: "uaName",
		default: DEFAULT_USER_AGENT_SETTINGS.hardwareVersion,
		description: "the hardware version in the User-Agent of a validation (the CPU architecture and operating system by default)",
	},
	{ path: "fetch.imageTimeoutMs", option: "image_timeout_ms", type: "positive", default: DEFAULT_IMAGE_TIMEOUT_MS, description: "the timeout of the retrieval of an image (ms)" },
	{ path: "fetch.maxResponseBytes", option: "max_response_bytes", type: "positive", default: 10 * MB, description: "the largest response that is retrieved" },
	{ path: "fetch.concurrency", option: "fetch_concurrency", type: "positive", default: 16, description: "the most documents retrieved at the same time" },
	{ path: "fetch.perHost", option: "fetch_per_host", type: "positive", default: 8, description: "the most documents retrieved at the same time from one host" },
	{
		path: "fetch.allowPrivateAddresses",
		option: "allow_private_fetch",
		type: "boolean",
		// off, so that a public deployment cannot be used to reach the addresses of its own network (issue #276). A deployment
		// that validates documents on its own network, or a developer's, turns it on in its local settings file
		default: false,
		description: "allow retrievals from localhost and private network addresses",
	},
	{ path: "traversal.allowed", option: "allow_traversal", type: "boolean", default: false, description: "allow validations to traverse into referenced documents" },
	{
		path: "traversal.maxDocuments",
		option: "max_traversal",
		type: "limit",
		default: DEFAULT_MAX_TRAVERSAL,
		description: "the most documents a validation traverses, unless it sets its own limit",
	},
	{ path: "traversal.maxDepth", option: "max_depth", type: "positive", default: 10, description: "the deepest level a validation traverses into" },
	{
		path: "markets.allowed",
		option: "allowed_markets",
		type: "markets",
		default: undefined,
		description: 'the markets this validator offers: a list of their ids, or "" (or []) for none, only A177 itself. Every market when it is not set',
	},
	{
		path: "markets.default",
		option: "default_market",
		type: "market",
		default: "",
		description: 'the market of a validation whose request names none: the id of a market, or "" or "none" for no market (A177 itself)',
	},
	{
		path: "files.archive",
		option: "archive",
		type: "path",
		default: resolve(SERVER_ROOT, "arch"),
		description: "the folder the documents validated are archived in, used when it exists",
	},
])

// the settings of csr.ts (csr.json)
export const CSR_SETTINGS: readonly SettingDefinition[] = Object.freeze(
	commonSettings(HTTPPort.csr, { default: 0, description: "the number of cluster workers, or 0 for one for each CPU" })
)

// the configuration files of each server, in the program's folder: the repository's, and the deployment's own (issue #190)
export const ALL_IN_ONE_CONFIG: string = resolve(SERVER_ROOT, "all-in-one.json"),
	CSR_CONFIG: string = resolve(SERVER_ROOT, "csr.json"),
	ALL_IN_ONE_LOCAL_CONFIG: string = resolve(SERVER_ROOT, "all-in-one.local.json"),
	CSR_LOCAL_CONFIG: string = resolve(SERVER_ROOT, "csr.local.json")

// the settings that have been removed, and why, so that a file that still has one says so (issue #198)
const REMOVED_SETTINGS: Readonly<Record<string, string>> = {
	"spamBlocker.protocol": "the spam blocker no longer redirects: it bans the host (issue #198)",
	"spamBlocker.redirections": "the spam blocker no longer redirects: it bans the host (issue #198)",
}

const isWholeNumber = (value: unknown): value is number => typeof value == "number" && Number.isInteger(value)

/**
 * check the value of a setting
 *
 * @returns {string | undefined} what is wrong with the value (to follow the setting's name), or undefined when it is valid
 */
export function checkSetting(setting: SettingDefinition, value: unknown): string | undefined {
	switch (setting.type) {
		case "boolean":
			return typeof value == "boolean" ? undefined : "must be true or false"
		case "string":
		case "path":
			if (typeof value != "string" || value.trim().length == 0) return "must be a string that is not empty"
			if (setting.values && !setting.values.includes(value)) return `must be one of ${setting.values.map((v) => JSON.stringify(v)).join(", ")}`
			return undefined
		case "port":
			return isWholeNumber(value) && value >= 0 && value <= 65535 ? undefined : "must be a port number (0 to 65535)"
		case "count":
			return isWholeNumber(value) && value >= 0 ? undefined : "must be a whole number, 0 or more"
		case "positive":
			return isWholeNumber(value) && value > 0 ? undefined : "must be a positive whole number"
		case "limit":
			return (isWholeNumber(value) && value > 0) || value === UNLIMITED ? undefined : `must be a positive whole number or ${JSON.stringify(UNLIMITED)}`
		case "endpoints": {
			if (!Array.isArray(value)) return "must be a list of paths"
			const problems = value.map(endpointProblem).filter((problem) => problem != undefined)
			return problems.length == 0 ? undefined : `has paths that cannot be given: ${problems.join("; ")}`
		}
		case "html":
			return typeof value == "string" ? undefined : "must be a string of HTML"
		case "uaName":
			return userAgentNameProblem(value)
		case "uaRevision":
			return value === "" ? undefined : userAgentRevisionProblem(value)
		case "market":
			return typeof value == "string" ? undefined : `must be the id of a market, or ${JSON.stringify(NO_MARKET)}`
		case "markets":
			return value === "" || (Array.isArray(value) && value.every((id) => typeof id == "string" && id.trim().length > 0 && !isNoMarket(id)))
				? undefined
				: `must be "", or a list of the ids of markets (not ${JSON.stringify(NO_MARKET)})`
	}
}

/**
 * the options a server has when no configuration file and no command line option is given: the values coded here
 */
export function defaultOptions(settings: readonly SettingDefinition[]): Record<string, unknown> {
	return Object.fromEntries(settings.map((s) => [s.option, s.invert ? !s.default : s.default]))
}

export type ConfigFileContents = {
	options: Record<string, unknown> // the options the file gives
	given: Set<string> // the settings the file gives, by path
}

/**
 * read and check a configuration file
 *
 * @param {string}              file      the file name
 * @param {SettingDefinition[]} settings  the settings of the server
 * @returns {ConfigFileContents} the options the file gives
 * @throws {ConfigError} when the file cannot be read, is not JSON, or has a setting that is unknown or not valid
 */
export function readConfigFile(file: string, settings: readonly SettingDefinition[]): ConfigFileContents {
	let content: unknown
	try {
		content = JSON.parse(readFileSync(file, read_string_options))
	} catch (err) {
		throw new ConfigError(`${file}: cannot be read as JSON (${(err as Error).message})`)
	}
	const problems: string[] = [],
		options: Record<string, unknown> = {},
		given = new Set<string>()
	const isObject = (value: unknown): value is Record<string, unknown> => typeof value == "object" && value != null && !Array.isArray(value)

	const visit = (value: unknown, prefix: string) => {
		if (!isObject(value)) {
			problems.push(`${prefix || "the file"} must be an object`)
			return
		}
		for (const [key, child] of Object.entries(value)) {
			const path = prefix ? `${prefix}.${key}` : key
			const setting = settings.find((s) => s.path == path)
			if (setting) {
				const problem = checkSetting(setting, child)
				if (problem) problems.push(`${path} ${problem}`)
				else {
					given.add(path)
					// a relative file name is relative to the folder of the configuration file
					const resolved = setting.type == "path" ? resolve(dirname(file), child as string) : child
					options[setting.option] = setting.invert ? !resolved : resolved
				}
			} else if (settings.some((s) => s.path.startsWith(`${path}.`))) visit(child, path)
			else if (HasProperty(REMOVED_SETTINGS, path)) problems.push(`${path} is no longer a setting: ${REMOVED_SETTINGS[path]}`)
			else problems.push(`${path} is not a setting`)
		}
	}
	visit(content, "")
	if (problems.length > 0) throw new ConfigError(`${file}:\n  ${problems.join("\n  ")}`)
	return { options, given }
}

/**
 * the options of a server: the values coded here, then those of the repository's configuration file, then those of the
 * deployment's local configuration file (each when it exists), then the command line options given
 *
 * @param {SettingDefinition[]} settings        the settings of the server
 * @param {Record}              commandLine     the command line options given (with no default values)
 * @param {string}              repositoryFile  the server's configuration file of the repository (all-in-one.json, csr.json)
 * @param {string}              localFile       the deployment's configuration file (all-in-one.local.json, csr.local.json)
 * @returns {Record<string, unknown>} the options, as loadConfig() takes them
 * @throws {ConfigError} when a configuration file is not valid
 */
export function serverOptions(settings: readonly SettingDefinition[], commandLine: Record<string, unknown>, repositoryFile: string, localFile: string): Record<string, unknown> {
	const options = defaultOptions(settings)
	const files: string[] = []
	const read = (file: string) => {
		console.log(chalk.yellow(`reading configuration from ${chalk.green(file)}`))
		Object.assign(options, readConfigFile(file, settings).options)
		files.push(file)
	}
	for (const file of [repositoryFile, localFile]) if (existsSync(file)) read(file)

	// the files read, for the running configuration of /stats (runningConfiguration())
	options[CONFIG_FILES] = files
	for (const [option, value] of Object.entries(commandLine)) {
		if (value === undefined) continue
		// a flag given without a value (null) is true
		const setting = settings.find((s) => s.option == option)
		options[option] = value === null && setting?.type == "boolean" ? true : value
	}

	return options
}

// the option that lists the configuration files that were read (it is not a setting)
export const CONFIG_FILES = "config_files"

// the settings whose values are not shown on /stats, which is public: the User-Agent may be one given to a deployment under
// an agreement, the names of files and folders show the server's layout, and the spam blocker's lists would tell a
// scanner what to avoid. Only whether they have their coded value is shown. The Message Of The Day is shown on every page,
// so it is not shown again here
const NOT_SHOWN: readonly SettingType[] = ["path", "endpoints", "html", "uaName", "uaRevision"]
const notShown = (setting: SettingDefinition): boolean => NOT_SHOWN.includes(setting.type) || setting.path == "fetch.userAgent"

/**
 * the running configuration, for /stats: each setting (by its name in the file) with the value in effect, from the coded
 * values, the configuration files and the command line together, and the configuration files that were read (by their
 * names, as they are in the program's folder). The values that are not shown are "(default)" when they have the value
 * coded in the validator, and otherwise "(set)"
 *
 * @param {SettingDefinition[]} settings  the settings of the server
 * @param {Record}              options   the options in effect (from serverOptions(), or given to loadConfig())
 * @param {string[]}            files     the configuration files that were read
 * @returns {StatsType} the rows of the page's Configuration table
 */
export function runningConfiguration(settings: readonly SettingDefinition[], options: Record<string, unknown>, files: readonly string[]): StatsType {
	const rows: StatsType = {
		"configuration files": files.length == 0 ? "none (the coded values)" : files.map((f) => basename(f)).join(", "),
	}
	// in the order of the sections of the repository's files
	const SECTIONS = ["server", "features", "fetch", "traversal", "markets", "slr", "referenceData", "files", "spamBlocker"]
	const section = (setting: SettingDefinition) => SECTIONS.indexOf(setting.path.split(".")[0])
	for (const setting of [...settings].sort((x, y) => section(x) - section(y))) {
		const option = optionOrDefault(settings, options, setting.option)
		const value = setting.invert ? !option : option
		if (notShown(setting)) rows[setting.path] = JSON.stringify(value) == JSON.stringify(setting.default) ? "(default)" : "(set)"
		else if (setting.type == "market") rows[setting.path] = chooseMarket(value as string).market ?? NO_MARKET
		else if (setting.type == "markets") rows[setting.path] = value == undefined ? "(all)" : Array.isArray(value) && value.length > 0 ? value.join(", ") : NO_MARKET
		else rows[setting.path] = typeof value == "string" || typeof value == "number" ? value : JSON.stringify(value)
	}
	return rows
}

/**
 * the value of an option, or its coded default when it is not given (e.g. a configuration made by a test)
 */
export function optionOrDefault(settings: readonly SettingDefinition[], options: Record<string, unknown>, option: string): unknown {
	if (HasProperty(options, option) && options[option] !== undefined) return options[option]
	const setting = settings.find((s) => s.option == option)
	return setting ? (setting.invert ? !setting.default : setting.default) : undefined
}
