/**
 * slepr.ts
 *
 *  DVB-I-tools
 *  Copyright (c) 2021-2026, Paul Higgs
 *  BSD-2-Clause license, see LICENSE.txt file
 *
 * SLEPR - Service List End Point Resolver
 */

import { readFile } from "fs/promises"
import chalk from "chalk"
import { XmlDocument, XmlError, type XmlElement } from "libxml2-wasm"
import "dvb-i-common/internal/libxml2-wasm-extensions.ts"

import { HasProperty, handleErrors } from "dvb-i-common/internal/utils.ts"
import { tva } from "dvb-i-common/internal/TVA_definitions.ts"
import { dvbi, dvbisld } from "dvb-i-common/internal/DVB-I_definitions.ts"

import { fetch_options, read_string_options } from "dvb-i-common/internal/globals.ts"
import type { StatsType } from "dvb-i-common/internal/globals.ts"
import { isHTTPURL } from "dvb-i-common/internal/pattern_checks.ts"
import { LoadLanguages, LoadCountries, LoadGenres } from "dvb-i-common/internal/reference_data_loaders.ts"
import IANAlanguages from "dvb-i-common/internal/IANA_languages.ts"
import ISOcountries from "dvb-i-common/internal/ISO_countries.ts"
import ClassificationScheme from "dvb-i-common/internal/classification_scheme.ts"
import { isInlineImage, offeringMismatch, parseRegistryQuery, providerMatches, registryQueryProblems, wantsInlineImages } from "dvb-i-common/internal/slr_query.ts"
import type { RegistryQueryValues } from "dvb-i-common/internal/slr_query.ts"
import { reportProblem } from "dvb-i-common/internal/problem_reporter.ts"

// where problems are reported, so that an application does not import the internal modules (issue #313)
/** @public */
export { setProblemReporter } from "dvb-i-common/internal/problem_reporter.ts"
/** @public */
export type { ProblemReporter } from "dvb-i-common/internal/problem_reporter.ts"

const EMPTY_SLEPR = (err?: string) =>
	`<ServiceListEntryPoints xmlns="urn:dvb:metadata:servicelistdiscovery:2024">${err ? `\n<!--${err} -->\n` : ""}<ServiceListRegistryEntity><Name>EMPTY</Name></ServiceListRegistryEntity></ServiceListEntryPoints>`
// the registry document itself is not returned to the client, the problem is logged on the server
const REGISTRY_ERROR = (message: string) => `<Error><Message>${message.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")}</Message></Error>`

/** the processing of a registry that answers queries as A177 says */
export const DEFAULT_PROCESSING = "default"
const ITALY_PROCESSING = "italy"
/**
 * how a registry prunes its document for the A177 revision in the User-Agent of a DVB-I client: "default" leaves out a service
 * list that has no ServiceListURI for that revision, and "italy" leaves out each ServiceListURI of another revision (and,
 * without a DVB-I User-Agent, each that names a revision)
 */
export const SLR_Processing_Modes = [DEFAULT_PROCESSING, ITALY_PROCESSING]

//function parse_UAS_strict(uas) {
//    const DVBi_UAS_Regexp = /(DVB\-I\/A177r)(\d+)( \(([^;]*);([^;]+);([^;]+);([^;]+);([^;]+);([^;]+);([^;]+)\))?/;
//    const found=uas?.match(DVBi_UAS_Regexp);
//    return found ? {ok: true, version: parseInt(found[2]), capabilities: found[4], vendorname: found[5], modelName: found[6], softwareVersion: found[7], hardwareVersion: found[8], family: found[9], reserved: found[10]} : {ok:false};
//}

type parsedUAS = {
	ok: boolean
	version?: number
	capabilities?: string
	vendorName?: string
	modelName?: string
	softwareVersion?: string
	hardwareVersion?: string
	family?: string
	reserved?: string
}
// each field is at most 256 characters, so that a long User-Agent that repeats "DVB-I/A177r0 (" without the fields cannot make
// the match take a time that grows with the square of its length (CodeQL js/polynomial-redos, issue #276)
const DVBi_UAS_Regexp = /(DVB-I\/A177r)(\d{1,4})( \(([^;]{0,256});([^;]{0,256});([^;]{0,256});([^;]{0,256});([^;]{0,256});([^;]{0,256});([^;)]{0,256})\))?/
/**
 * read the User-Agent of a DVB-I client (A177r8 clause 4.6.2). There may be spaces around the fields, and other products after
 * it (issue #208)
 */
export function parse_UAS_loose(uas?: string): parsedUAS {
	const found = uas?.match(DVBi_UAS_Regexp)
	return found
		? {
				ok: true,
				version: parseInt(found[2]),
				capabilities: found[4]?.trim(),
				vendorName: found[5]?.trim(),
				modelName: found[6]?.trim(),
				softwareVersion: found[7]?.trim(),
				hardwareVersion: found[8]?.trim(),
				family: found[9]?.trim(),
				reserved: found[10]?.trim(),
			}
		: { ok: false }
}

/**
 * the query parameters of a request to the registry, as Express parses them (or URLSearchParams with Object.fromEntries()): a
 * value is a string, or an array of strings for a parameter given more than once. The parameters are those of A177 clause
 * 5.1.3.2: TargetCountry, regulatorListFlag, Delivery, Language, Genre, ProviderName, inlineImages and image_variant
 */
export type RegistryQuery = Record<string, unknown>

/** the registry's answer to a query, for the caller to send */
export type RegistryResponse = {
	/** the HTTP status: 200, or 400 for a query that is not valid */
	status: number
	/** the Content-Type of the body */
	contentType: string
	/** the body: the pruned registry document (a ServiceListEntryPoints document), or an error */
	body: string
	/** the request headers the response depends on */
	vary: string[]
	/** why the query is not valid (status 400) */
	parseErr?: string[]
}

/** how a registry loads its reference data (issue #313). The defaults load it synchronously and quietly, from the local files */
export type SLEPROptions = {
	/** load from the network locations, instead of the local files */
	useURLs?: boolean
	/** load asynchronously, so that the data is only there some time after the constructor returns */
	async?: boolean
	/** report the progress of the loading, and of loadServiceListRegistry(), on the console */
	verbose?: boolean
	/** the languages already loaded (LoadLanguages() of dvb-i-common), which are then not loaded again */
	languages?: IANAlanguages
	/** the countries already loaded (LoadCountries()) */
	countries?: ISOcountries
	/** the genres already loaded (LoadGenres()) */
	genres?: ClassificationScheme
}

/**
 * a DVB-I service list registry (A177 clause 5.1.3): it answers each query with its registry document, a Service List Entry
 * Points document, pruned to the providers and service lists that match the query. The registry is given its document with
 * loadServiceListRegistry() or useServiceListRegistry(), and answers queries with processServiceListRequest(), which returns
 * the response, so that the caller sends it as it chooses
 */
export default class SLEPR {
	#numRequests: number
	#knownLanguages: IANAlanguages
	#knownCountries: ISOcountries
	#knownGenres: ClassificationScheme
	#processingMode: string
	#registryFilename: string | undefined
	#readError: string | undefined
	#verbose: boolean
	#registry: string // the registry document that queries are answered from, as text (each registry has its own, issue #313)
	#loads: number // the number of loads started, so that only the last one is kept

	/**
	 * @param SLRmode  how the registry is pruned (SLR_Processing_Modes)
	 * @param options  how the reference data is loaded, or the reference data already loaded (issue #313)
	 */
	constructor(SLRmode: string, options: SLEPROptions = {}) {
		this.#numRequests = 0
		this.#processingMode = SLRmode
		this.#registryFilename = undefined
		this.#registry = ""
		this.#loads = 0
		this.#verbose = options.verbose ?? false
		this.loadDataFiles(options)
	}

	/**
	 * the statistics of the registry: the number of queries answered, its document, and the reference data loaded
	 *
	 * @returns {StatsType} the statistics, by name
	 */
	stats(): StatsType {
		const res = {
			numRequests: this.#numRequests,
			SLRfile: this.#registryFilename ? this.#registryFilename : "not set",
			SLRreadError: this.#readError ? this.#readError : "",
			mumGenres: this.#knownGenres.count(),
			numCountries: this.#knownCountries.count(),
			processing: this.#processingMode,
		}
		this.#knownLanguages.stats(res)
		return res
	}

	/**
	 * loads the reference data that a query is checked against: the languages, the countries and the genres. Those given are
	 * used, and the others are loaded synchronously and quietly unless the options say otherwise
	 *
	 * @param options  how the reference data is loaded, or the reference data already loaded
	 */
	/* public */ loadDataFiles(options: SLEPROptions = {}) {
		const load = { useURLs: options.useURLs ?? false, async: options.async ?? false, verbose: options.verbose ?? false }
		this.#knownLanguages = options.languages ?? LoadLanguages(load)
		this.#knownCountries = options.countries ?? LoadCountries(load)
		this.#knownGenres = options.genres ?? LoadGenres(load)
	}

	/**
	 * reads the registry document that queries are answered from, as text, from a file or an http(s) URL. A document that
	 * cannot be read is reported (problem_reporter.ts), and queries are then answered from an empty registry
	 *
	 * Only the last load started is kept: a load that finishes after a later one has started is ignored (issue #313)
	 *
	 * @param filename  the file name or URL of the registry document
	 * @returns whether the document was read, once it has been read or has failed
	 */
	/* public */ loadServiceListRegistry(filename: string): Promise<boolean> {
		if (this.#verbose) console.log(chalk.yellow(`loading SLR from ${filename}`))
		const load = ++this.#loads
		this.#registryFilename = filename
		const read: Promise<string> = isHTTPURL(filename)
			? fetch(filename, fetch_options)
					.then(handleErrors)
					.then((response) => response.text())
					.then((responseText) => responseText.replace(/(\r\n|\n|\r|\t)/gm, ""))
					.catch((error) => Promise.reject(new Error(`error (${error}) retrieving ${filename}`)))
			: readFile(filename, read_string_options).then(
					(data) => data.toString(),
					(err: NodeJS.ErrnoException) => Promise.reject(new Error(`readfile error: errno=${err.errno}, code=${err.code}`))
				)
		return read.then(
			(document) => {
				if (load != this.#loads) return false
				this.#registry = document
				this.#readError = undefined
				return true
			},
			(error: Error) => {
				if (load != this.#loads) return false
				this.#readError = error.message
				reportProblem(this.#readError)
				this.#registry = EMPTY_SLEPR(this.#readError)
				return false
			}
		)
	}

	/**
	 * uses the registry document given, instead of reading it from a file or URL. It replaces any load in progress
	 *
	 * @param document  the registry document (a ServiceListEntryPoints element)
	 * @param name      the name of the document for the statistics and the problems reported, if any
	 */
	/* public */ useServiceListRegistry(document: string, name?: string): void {
		this.#loads++
		this.#registry = document
		this.#registryFilename = name
		this.#readError = undefined
	}

	/* private */ #parseQuery(query: RegistryQuery): { values: RegistryQueryValues; parseErr: string[] } {
		const parsed = parseRegistryQuery(Object.entries(query ?? {}))
		const parseErr = registryQueryProblems(parsed, { isCountry: (country) => this.#knownCountries.isISO3166code(country, false), isGenre: (genre) => this.#knownGenres.has(genre) })
		return { values: parsed.values, parseErr }
	}

	/**
	 * whether a registry document has been read or given (it is read asynchronously, see loadServiceListRegistry())
	 */
	get loaded(): boolean {
		return this.#registry.length > 0
	}

	/**
	 * answer a query of the service list registry (A177 clause 5.1.3.2): the master SLEPR, pruned according to the query
	 * and the A177 version in the User-Agent. The response is returned, not written, so the caller decides how it is sent
	 *
	 * @param {RegistryQuery} query      the query parameters
	 * @param {string}        userAgent  the User-Agent header of the request
	 * @returns {RegistryResponse} the response
	 */
	/* public */ processServiceListRequest(query: RegistryQuery, userAgent: string | undefined): RegistryResponse {
		this.#numRequests++
		if (HasProperty(query, "queryCapabilities"))
			return { status: 200, contentType: "text/plain", body: "urn:paulhiggs,2024-06:BabelFish#ja,zh,mi\nurn:ibm.com,1981:CTrlAtlDel\n", vary: [] }

		const UASinfo = parse_UAS_loose(userAgent) // we only care about the A177 version
		const requestedVersion = UASinfo.ok && UASinfo.version! >= 6 ? UASinfo.version! : -1
		// set when the response depends on the A177 version in the User-Agent
		let byUserAgent = false
		const { values: queryParams, parseErr } = this.#parseQuery(query)
		if (parseErr.length > 0)
			// the errors echo the query values supplied by the client, so they must not be interpreted as HTML (the response
			// is sent with X-Content-Type-Options: nosniff)
			return { status: 400, contentType: "text/plain", body: `[${parseErr.join(",\n\t")}]`, vary: [], parseErr }

		let parsed: XmlDocument
		try {
			parsed = XmlDocument.fromString(this.#registry)
		} catch (err) {
			const message = err instanceof XmlError ? err.message : "something bad happened"
			reportProblem(`unable to parse the service list registry (${this.#registryFilename}): ${message}`)
			return { status: 500, contentType: "application/xml", body: REGISTRY_ERROR(`the service list registry could not be parsed: ${message}`), vary: [] }
		}
		// 'using' disposes the document (WASM memory) however this method exits, including exceptions while filtering
		using slepr = parsed
		if (queryParams.ProviderName) {
			// if ProviderName is specified, remove any ProviderOffering entries that do not match the name
			let prov,
				p = 0
			const providerCleanup: XmlElement[] = []
			while ((prov = (slepr.root as XmlElement).getAnyNs(dvbisld.e_ProviderOffering, ++p)) != null) if (!providerMatches(prov, queryParams)) providerCleanup.push(prov)
			providerCleanup.forEach((provider) => provider.remove())
		}

		if (this.#processingMode == ITALY_PROCESSING) {
			// <ServiceListURI> elements must match the requested version
			// no UAS --> remove elements with @standardVersion
			// with UAS --> remove with mismatching @standardVersion

			const hasURIfor = (offering: XmlElement, version: number): boolean => {
				let rc = false
				offering?.forEachNamedChildElement(dvbisld.e_ServiceListURI, (uri) => {
					const vers = uri.attrAnyNsValueOr(dvbisld.a_standardVersion)
					if (vers && vers.lastIndexOf(":") != -1) {
						const uri_version = Number.parseInt(vers.substring(1 + vers.lastIndexOf(":")))
						if (uri_version == version) rc = true
					}
				})
				return rc
			}

			let prov,
				p = 0
			while ((prov = (slepr.root as XmlElement).getAnyNs(dvbisld.e_ProviderOffering, ++p)) != null) {
				let serv,
					s = 0
				while ((serv = prov.getAnyNs(dvbisld.e_ServiceListOffering, ++s)) != null) {
					let uri,
						u = 0
					const explicitUri = hasURIfor(serv, requestedVersion)
					while ((uri = serv.getAnyNs(dvbisld.e_ServiceListURI, ++u)) != null) {
						let remove_uri = false
						// UAS is unspecified, remove version specific URI
						if (requestedVersion == -1 && uri.attrAnyNs(dvbisld.a_standardVersion)) remove_uri = true

						// UAS is specified
						if (requestedVersion != -1) {
							const vers = uri.attrAnyNsValueOr(dvbisld.a_standardVersion)
							if (explicitUri && !vers) remove_uri = true
							if (vers && vers.lastIndexOf(":") != -1) {
								const uri_version = Number.parseInt(vers.substring(1 + vers.lastIndexOf(":")))
								if (uri_version != requestedVersion) remove_uri = true
							}
						}
						if (remove_uri) {
							uri.remove()
							u--
							byUserAgent = true
						}
					}
					if (!serv.hasChild(dvbisld.e_ServiceListURI)) {
						serv.remove()
						s--
					}
				}
				if (!prov.hasChild(dvbisld.e_ServiceListOffering)) {
					prov.remove()
					p--
				}
			}
		}

		if (queryParams.regulatorListFlag || queryParams.Language || queryParams.TargetCountry || queryParams.Genre || queryParams.Delivery || requestedVersion != -1) {
			let prov,
				p = 0
			const servicesToRemove = []
			while ((prov = (slepr.root as XmlElement).getAnyNs(dvbisld.e_ProviderOffering, ++p)) != null) {
				let serv,
					s = 0
				while ((serv = prov.getAnyNs(dvbisld.e_ServiceListOffering, ++s)) != null) {
					let removeService = false

					// remove services that do not match the query (slr_query.ts)
					if (offeringMismatch(serv, queryParams)) removeService = true

					if (!removeService && this.#processingMode == DEFAULT_PROCESSING && requestedVersion != -1) {
						const versionURI = `urn:dvb:metadata:dvbi:standardversion:${requestedVersion}`
						let ServiceListURI,
							u = 0,
							keepService = false
						while (!keepService && (ServiceListURI = serv.getAnyNs(dvbisld.e_ServiceListURI, ++u)) != null) {
							const specifiedVersion = ServiceListURI.attrAnyNs(dvbisld.a_standardVersion)
							if (!specifiedVersion) keepService = true
							else {
								if (specifiedVersion.value == versionURI) keepService = true
							}
						}
						if (!keepService) {
							removeService = true
							byUserAgent = true
						}
					}

					if (removeService) servicesToRemove.push(serv)
				}
			}
			servicesToRemove.forEach((service) => service.remove())
		}

		// remove any <ProviderOffering> elements that no longer have any <ServiceListOffering>
		let prov,
			p = 0
		const providersToRemove = []
		while ((prov = (slepr.root as XmlElement).getAnyNs(dvbisld.e_ProviderOffering, ++p)) != null) {
			if (!prov.getAnyNs(dvbisld.e_ServiceListOffering)) providersToRemove.push(prov)
		}
		providersToRemove.forEach((provider) => provider.remove())

		const keepInlineImages = wantsInlineImages(queryParams)
		if (!keepInlineImages) {
			// remove any 'data:' URLs from RelatedMaterial elements. if there are no remaining MediaLocator elements, then remove the RelatedMaterial
			let prov,
				p = 0
			while ((prov = (slepr.root as XmlElement).getAnyNs(dvbisld.e_ProviderOffering, ++p)) != null) {
				let serv,
					s = 0
				while ((serv = prov.getAnyNs(dvbisld.e_ServiceListOffering, ++s)) != null) {
					let relatedMaterial,
						rm = 0
					const discardRelatedMaterial = []
					while ((relatedMaterial = serv.getAnyNs(dvbi.e_RelatedMaterial, ++rm)) != null) {
						let mediaLocator,
							ml = 0
						const discardLocators = []
						while ((mediaLocator = relatedMaterial.getAnyNs(tva.e_MediaLocator, ++ml)) != null) {
							let mediaUri,
								mu = 0
							const discardURIs = []
							while ((mediaUri = mediaLocator.getAnyNs(tva.e_MediaUri, ++mu)) != null) if (isInlineImage(mediaUri.content)) discardURIs.push(mediaUri)

							discardURIs.forEach((uri) => uri.remove())

							if (!mediaLocator.hasChild(tva.e_MediaUri)) discardLocators.push(mediaLocator)
						}
						discardLocators.forEach((locator) => locator.remove())
						if (!relatedMaterial.hasChild(tva.e_MediaLocator)) discardRelatedMaterial.push(relatedMaterial)
					}
					discardRelatedMaterial.forEach((rm) => rm.remove())
				}
			}
		}

		return { status: 200, contentType: "application/xml", body: slepr.toString(), vary: byUserAgent ? ["User-Agent"] : [] }
	}
}
