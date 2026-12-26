/**
 * config.ts
 *
 *  DVB-I-tools
 *  Copyright (c) 2026, Paul Higgs
 *  BSD-2-Clause license, see LICENSE.txt file
 *
 * The validator's configuration: the options of the command line and the configuration files (command_line.ts and
 * config_file.ts, issue #147), checked and normalised once. A problem is reported by throwing a ConfigError, so the
 * decision to stop is left to the entry point
 */

import commandLineArgs from "command-line-args"

import { CORSlibrary, CORSmanual, CORSnone, CORSoptions, setSystemSettings } from "dvb-i-common/internal/globals.ts"
import { Default_SLEPR } from "./server_root.ts"
import { configureFetchPolicy } from "dvb-i-validator/internal/safe_fetch.ts"
import { chooseMarket, definedMarkets, findMarket, isNoMarket } from "dvb-i-validator/internal/markets.ts"
import type { Market } from "dvb-i-validator/internal/markets.ts"
import { flagFileExists, flagsPath } from "./market_images.ts"
import { HasProperty } from "dvb-i-common/internal/utils.ts"
import { ALL_IN_ONE_SETTINGS, CONFIG_FILES, ConfigError, UNLIMITED, checkSetting, optionOrDefault } from "./config_file.ts"
import { spamEndpoints } from "./spam_disruptions.ts"
import type { UserAgentSettings } from "dvb-i-validator/internal/user_agent.ts"
import type { SpamBlockerSettings } from "./spam_disruptions.ts"

// initialise string formatting extensions
import {} from "dvb-i-common/internal/string_extensions.ts"

export { ConfigError }

export type ValidatorConfig = Readonly<{
	features: Readonly<{ sl: boolean; pl: boolean; cg: boolean; slr: boolean; ait: boolean; image: boolean; csr: boolean }> // what the server offers
	useURLs: boolean // load reference data (classification schemes etc.) from the network rather than res/
	csrFile: string // the master SLEPR document for /query
	slrMode: string // how /query responses are produced
	corsMode: string // "library", "manual" or "none"
	allowTraversal: boolean // validations may traverse into referenced documents
	spamBlocker?: Readonly<SpamBlockerSettings> // the endpoints and ban of the spam blocker, when it is enabled (issue #198)
	workers: number // 0 for a single process, otherwise the number of cluster workers
	port: number // HTTP
	sport: number // HTTPS
	tls: Readonly<{ key: string; certificate: string }> // the files of the HTTPS server, which is started when both exist
	shutdownGraceMs: number // how long a shutdown waits for the requests in progress
	maxDocumentBytes: number // the largest document that can be sent to be validated
	motd?: string // HTML shown at the top of each page
	archiveFolder: string // where the documents validated are archived, when the folder exists
	logFolder: string // where the request log is written, when the folder exists
	fetch: Readonly<{
		allowPrivateAddresses: boolean
		fetchConcurrency?: number
		fetchesPerHost?: number
		userAgent: string // the plain User-Agent, of the requests for reference data
		dvbiUserAgent: UserAgentSettings // the parts of the User-Agent of a validation (issue #208)
		timeoutMs: number
		imageTimeoutMs: number // of the retrieval of an image (issue #192)
		maxResponseBytes: number
	}>
	traversal: Readonly<{ maxDocuments: number; maxDepth: number }> // the limits of a validation's traversal (maxDocuments is Infinity for "unlimited", issue #194)
	defaultMarket?: string // the market of a validation whose request names none (issue #209), or undefined for none
	allowedMarkets?: readonly string[] // the ids of the markets the validator offers (issue #213), or undefined for every market
	settings: Readonly<Record<string, unknown>> // the value of every setting (by its option), for the running configuration of /stats
	configFiles: readonly string[] // the configuration files that were read
}>

// the settings that are only in the configuration file (they have no command line option). A configuration made without
// them (e.g. by a test) has their coded values
const FILE_ONLY_OPTIONS = [
	"tls_key",
	"tls_certificate",
	"shutdown_grace_ms",
	"max_document_bytes",
	"user_agent",
	"ua_revision",
	"ua_vendor_name",
	"ua_model_name",
	"ua_family_name",
	"ua_hardware_version",
	"fetch_timeout_ms",
	"image_timeout_ms",
	"max_response_bytes",
	"max_traversal",
	"max_depth",
	"allowed_markets",
	"default_market",
	"archive",
	"logs",
	"spam_endpoints",
	"spam_additional_endpoints",
	"spam_ban_days",
]

const positiveWholeNumber = (options: commandLineArgs.CommandLineOptions, name: string): number | undefined => {
	if (!HasProperty(options, name)) return undefined
	const value = options[name]
	if (typeof value != "number" || Number.isNaN(value)) throw new ConfigError(`${name} must be a positive whole number`)
	return value
}

/**
 * check and normalise the command line options
 *
 * @param {commandLineArgs.CommandLineOptions} options  the parsed command line (see OptionDefinitions in all-in-one.ts)
 * @returns {ValidatorConfig} the configuration
 * @throws {ConfigError} when an option is missing or not valid
 */
export function loadConfig(options: commandLineArgs.CommandLineOptions): ValidatorConfig {
	// the settings that have no command line option are checked here too, for a configuration that is not from the files
	const value = (option: string) => optionOrDefault(ALL_IN_ONE_SETTINGS, options, option)
	const problems = FILE_ONLY_OPTIONS.flatMap((option) => {
		const setting = ALL_IN_ONE_SETTINGS.find((s) => s.option == option)!
		// a setting whose coded value is "not set" (markets.allowed, issue #213) is only checked when it is given
		const given = value(option)
		const problem = given === undefined && setting.default === undefined ? undefined : checkSetting(setting, given)
		return problem ? [`${setting.path} ${problem}`] : []
	})
	if (problems.length > 0) throw new ConfigError(problems.join("\n"))

	const features = { sl: !options.nosl, pl: !options.nopl, cg: !options.nocg, slr: !options.noslr, ait: !options.noait, image: !options.noimage, csr: !options.nocsr }
	if (!features.csr && !features.sl && !features.pl && !features.cg && !features.slr && !features.ait && !features.image) throw new ConfigError("nothing to do... exiting")
	if (features.csr && !HasProperty(options, "CSRfile")) throw new ConfigError("SLEPR file not specified... exiting")

	const corsMode = HasProperty(options, "CORSmode") ? options.CORSmode : CORSlibrary
	if (!CORSoptions.includes(corsMode))
		throw new ConfigError(
			`CORSmode must be ${CORSnone.quote()}, ${CORSlibrary.quote()} to use the Express cors() handler, or ${CORSmanual.quote()} to have headers inserted manually`
		)

	const fetchConcurrency = positiveWholeNumber(options, "fetch_concurrency"),
		fetchesPerHost = positiveWholeNumber(options, "fetch_per_host")

	// the HTML of the Message Of The Day, from the configuration files (issue #190), or none when it is empty
	const motd = typeof options.motd == "string" && options.motd.trim().length > 0 ? options.motd : undefined

	const defaultMarket = (value("default_market") as string).trim()
	// "" and [] are no market, and no value is every market (issue #213)
	const allowed = value("allowed_markets") as string | string[] | undefined

	return Object.freeze({
		features: Object.freeze(features),
		useURLs: options.urls == true,
		// the default master SLEPR is fetched from the repository when reference data is loaded from the network
		csrFile: options.urls && options.CSRfile == Default_SLEPR.file ? Default_SLEPR.url : options.CSRfile,
		slrMode: options.SLRmode,
		corsMode,
		allowTraversal: options.allow_traversal == true,
		spamBlocker:
			options.spam_blocker == true
				? Object.freeze({
						endpoints: Object.freeze(spamEndpoints(value("spam_endpoints") as string[], value("spam_additional_endpoints") as string[])) as string[],
						banDays: value("spam_ban_days") as number,
					})
				: undefined,
		workers: options.workers ?? 0,
		port: options.port,
		sport: options.sport,
		tls: Object.freeze({ key: value("tls_key") as string, certificate: value("tls_certificate") as string }),
		shutdownGraceMs: value("shutdown_grace_ms") as number,
		maxDocumentBytes: value("max_document_bytes") as number,
		motd,
		archiveFolder: value("archive") as string,
		logFolder: value("logs") as string,
		// a flag given without a value (null) means true
		fetch: Object.freeze({
			allowPrivateAddresses: options.allow_private_fetch === true || options.allow_private_fetch === null,
			fetchConcurrency,
			fetchesPerHost,
			userAgent: value("user_agent") as string,
			dvbiUserAgent: Object.freeze({
				revision: value("ua_revision") as string,
				vendorName: value("ua_vendor_name") as string,
				modelName: value("ua_model_name") as string,
				familyName: value("ua_family_name") as string,
				hardwareVersion: value("ua_hardware_version") as string,
			}),
			timeoutMs: value("fetch_timeout_ms") as number,
			imageTimeoutMs: value("image_timeout_ms") as number,
			maxResponseBytes: value("max_response_bytes") as number,
		}),
		traversal: Object.freeze({ maxDocuments: value("max_traversal") === UNLIMITED ? Infinity : (value("max_traversal") as number), maxDepth: value("max_depth") as number }),
		// whether it is defined is checked by checkDefaultMarket(), as the markets are not loaded yet
		defaultMarket: defaultMarket.length == 0 || isNoMarket(defaultMarket) ? undefined : defaultMarket,
		// whether they are defined is checked by checkMarkets(), as the markets are not loaded yet
		allowedMarkets: allowed == undefined ? undefined : Object.freeze(Array.isArray(allowed) ? allowed.map((id) => id.trim()) : []),
		settings: Object.freeze(Object.fromEntries(ALL_IN_ONE_SETTINGS.map((s) => [s.option, value(s.option)]))),
		configFiles: Object.freeze(Array.isArray(options[CONFIG_FILES]) ? [...(options[CONFIG_FILES] as string[])] : []),
	})
}

/**
 * check the markets of the configuration once the markets are loaded (LoadMarkets()): that each market it allows is defined
 * (issue #213), and that its default market is defined (issue #209) and allowed. Also that the flag of each market that has
 * one is in icon/flags, for the pages (issue #265), which only the server has (issue #313)
 *
 * @param {ValidatorConfig} config  the configuration
 * @throws {ConfigError} when one is not
 */
export function checkMarkets(config: ValidatorConfig): void {
	const undefinedIds = (config.allowedMarkets ?? []).filter((id) => !findMarket(id))
	if (undefinedIds.length > 0)
		throw new ConfigError(
			`markets.allowed: ${undefinedIds.map((id) => id.quote()).join(", ")} ${undefinedIds.length == 1 ? "is not a market" : "are not markets"}: the markets are ${definedMarkets()
				.map((m) => m.id.quote())
				.join(", ")}`
		)
	const { parseErr } = chooseMarket(undefined, config)
	if (parseErr) throw new ConfigError(`markets.default: ${parseErr.join("\n")}`)
	const missing = flagProblems(definedMarkets())
	if (missing.length > 0) throw new ConfigError(missing.join("\n"))
}

/**
 * the markets whose flag is not in icon/flags (issue #265). The pages show each market by its flag, and only the server has
 * the pages, so this is checked by the server and not by parseMarkets() (issue #313)
 *
 * @param markets  the markets
 * @returns a problem for each market whose flag is not there
 */
export const flagProblems = (markets: readonly Market[]): string[] =>
	markets.filter((m) => m.flag != undefined && !flagFileExists(m.flag)).map((m) => `market ${m.id.quote()}: the flag ${m.flag!.quote()} is not in ${flagsPath}`)

/**
 * set the fetch policy for the validations made through the server, and the settings of the process (the plain User-Agent and
 * timeout of the retrievals of reference data, the shutdown grace period, and the archive and log folders)
 */
export function applyFetchPolicy(config: ValidatorConfig): void {
	setSystemSettings({
		userAgent: config.fetch.userAgent,
		fetchTimeoutMs: config.fetch.timeoutMs,
		shutdownGraceMs: config.shutdownGraceMs,
		archiveFolder: config.archiveFolder,
		logFolder: config.logFolder,
	})
	configureFetchPolicy({
		allowPrivateAddresses: config.fetch.allowPrivateAddresses,
		userAgent: config.fetch.dvbiUserAgent,
		timeout: config.fetch.timeoutMs,
		imageTimeout: config.fetch.imageTimeoutMs,
		maxResponseBytes: config.fetch.maxResponseBytes,
		maxTraversalDocuments: config.traversal.maxDocuments,
		maxTraversalDepth: config.traversal.maxDepth,
	})
	// every validation made through the server retrieves and checks the images it references. The library default is off,
	// so documents validated directly (e.g. by the testsuite) do not make network requests for their images
	configureFetchPolicy({ checkImages: true })
	// references with a signature policy have the certificate chain of their HTTPS connection and the signature of their
	// response checked. These are separate settings, so either can be turned off without the other
	configureFetchPolicy({ checkConnectionCertificates: true, checkResponseSignatures: true })
	if (config.fetch.fetchConcurrency != undefined) configureFetchPolicy({ fetchConcurrency: config.fetch.fetchConcurrency })
	if (config.fetch.fetchesPerHost != undefined) configureFetchPolicy({ fetchesPerHost: config.fetch.fetchesPerHost })
}
