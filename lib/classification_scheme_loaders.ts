/**
 * classification_scheme_loaders.ts
 *
 *  DVB-I-tools
 *  Copyright (c) 2021-2026, Paul Higgs
 *  BSD-2-Clause license, see LICENSE.txt file
 *
 * Load Classification Schemes and other File related resources, including the flat lists of roles (Role)
 */

import chalk from "chalk"
import { readFile, readFileSync } from "fs"
import fetchS from "sync-fetch"

import IANAlanguages from "./IANA_languages.ts"
import ISOcountries from "./ISO_countries.ts"
import {
	IANA_Subtag_Registry,
	TVA_ContentCS,
	TVA_FormatCS,
	DVBI_ContentSubject,
	DVBI_DeviceTypeCS,
	ISO3166,
	TVA_PictureFormatCS,
	DVBI_ServiceTypeCS,
	DVB_AudioCodecCS,
	DVB_AudioConformanceCS,
	DVB_VideoCodecCS,
	MPEG7_VisualCodingFormatCS,
	DVB_VideoConformanceCS,
	MPEG7_AudioCodingFormatCS,
	MPEG7_AudioPresentationCS,
	DVBI_RecordingInfoCS,
	DVB_ColorimetryCS,
	TVA_AccessibilityPurposeCS,
	TVA_AudioPurposeCS,
	TVA_SubitleCarriageCS,
	TVA_SubitleCodingFormatCS,
	TVA_SubitlePurposeCS,
	TVA_ContentAlertCS,
	DVB_ParentalGuidanceCS,
	DVBI_CreditsItemRoles,
	DVBIv2_CreditsItemRoles,
	DVBI_LinkedApplicationCS,
} from "./data_locations.ts"
import { MPEG1_layer_2 } from "./MPEG7_definitions.ts"

import { isHTTPURL } from "./pattern_checks.ts"
import { fetch_options, read_string_options } from "./globals.ts"
import { handleErrors } from "./utils.ts"

import { xmlRegisterFsInputProviders } from "libxml2-wasm/lib/nodejs.mjs"
xmlRegisterFsInputProviders()

import ClassificationScheme from "./classification_scheme.ts"
import type { FileLocations } from "./classification_scheme.ts"
import type { LoadOptions } from "./globals.ts"
import { reportProblem } from "./problem_reporter.ts"

/**
 * a classification scheme of a flat list of roles, one on each line of a file or of the response of a URL
 */
class Role extends ClassificationScheme {
	constructor() {
		super()
	}

	#addRole(role: string): void {
		this.add({ term: role.trim(), leaf: true })
	}

	/**
	 * read roles from a URL and load them into a lookup list
	 *
	 * @param {string} rolesURL URL to the roles file
	 * @param {boolean} async whether to use asynchronous fetch (true by default)
	 * @param {boolean} verbose  display verbose output
	 */
	#loadFromURL(rolesURL: string, async: boolean = true, verbose: boolean = true): void {
		const isHTTPurl = isHTTPURL(rolesURL)
		if (verbose) console.log(chalk.yellow(`${isHTTPurl ? "" : "--> NOT "}retrieving Roles from ${rolesURL} via fetch()`))
		if (!isHTTPurl) return

		if (async) {
			fetch(rolesURL, fetch_options)
				.then(handleErrors)
				.then((response: Response) => response.text())
				.then((roles: string) =>
					roles.split("\n").forEach((role: string) => {
						this.#addRole(role)
					})
				)
				.catch((error) => reportProblem(`error (${error}) retrieving ${rolesURL}`))
		} else {
			let resp = null
			try {
				resp = fetchS(rolesURL, fetch_options)
			} catch (err) {
				reportProblem(err)
			}
			if (resp) {
				if (resp.ok) {
					resp
						.text()
						.split("\n")
						.forEach((role: string) => {
							this.#addRole(role)
						})
				} else reportProblem(`error (${resp.status}:${resp.statusText}) handling ${rolesURL}`)
			}
		}
	}

	/**
	 * read roles from a local file and load them into a lookup list
	 *
	 * @param {string} rolesFile the filename of the roles file
	 * @param {boolean} async whether to use asynchronous file read (true by default)
	 * @param {boolean} verbose  display verbose output
	 */
	#loadFromFile(rolesFile: string, async: boolean = true, verbose: boolean = true): void {
		if (verbose) console.log(chalk.yellow(`reading Roles from ${rolesFile}`))

		if (async)
			readFile(rolesFile, read_string_options, (err: NodeJS.ErrnoException | null, data: string) => {
				if (!err)
					data.split("\n").forEach((role: string) => {
						this.#addRole(role)
					})
				else reportProblem(err)
			})
		else {
			const data = readFileSync(rolesFile, read_string_options)
			data.split("\n").forEach((role: string) => {
				this.#addRole(role)
			})
		}
	}

	/**
	 * load roles from a list of URLs and/or files, e.g. {url: "http://example.com/roles.txt", file: "local_roles.txt"}
	 *
	 * @param {FileLocations} source  list of URLs and/or files to load, e.g. {url: "http://example.com/roles.txt", file: "local_roles.txt"}
	 * @param {LoadOptions} options   options for loading the roles into a classification scheme
	 */
	loadRoles(source: FileLocations, options: LoadOptions): void {
		if (source.file) this.#loadFromFile(source.file, options.async, options.verbose)
		if (source.files) source.files.forEach((file: string) => this.#loadFromFile(file, options.async, options.verbose))
		if (source.url) this.#loadFromURL(source.url, options.async, options.verbose)
		if (source.urls) source.urls.forEach((url: string) => this.#loadFromURL(url, options.async, options.verbose))
	}
}

/**
 * Load countries
 *
 * @param {LoadOptions} opts    options for loading data from URLs of Files
 * @param {boolean} allow2char  allow 2 characcter country codes in lookups
 * @param {boolean} allow3char  allow 3 characcter country codes in lookups
 * @returns {ISOcountries} class containing the loaded country values
 */
export function LoadCountries(opts: LoadOptions, allow2char: boolean = false, allow3char: boolean = true): ISOcountries {
	if (opts.verbose) console.log(chalk.yellow.underline("loading countries..."))
	const c = new ISOcountries(allow2char, allow3char)
	c.loadCountries(opts.useURLs ? { url: ISO3166.url } : { file: ISO3166.file }, opts)
	return c
}

/**
 * Load languages
 *
 * @param {LoadOptions} opts  options for loading data from URLs of Files
 * @returns {IANAlanguages} class containing the loaded languages
 */
export function LoadLanguages(opts: LoadOptions): IANAlanguages {
	if (opts.verbose) console.log(chalk.yellow.underline("loading languages..."))
	opts.purge = true
	const l = new IANAlanguages()
	l.loadLanguages(opts.useURLs ? { url: IANA_Subtag_Registry.url } : { file: IANA_Subtag_Registry.file }, opts)
	return l
}

/**
 * Load video coding values
 *
 * @param {LoadOptions} opts  options for loading data from URLs of Files
 * @returns {ClassificationScheme} class containing the loaded video codec values
 */
export function LoadVideoCodecCS(opts: LoadOptions): ClassificationScheme {
	if (opts.verbose) console.log(chalk.yellow.underline("loading Video Codecs..."))
	const cs = new ClassificationScheme()
	cs.loadCS(
		opts.useURLs
			? {
					urls: [DVB_VideoCodecCS.y2007.url!, DVB_VideoCodecCS.y2020.url!, DVB_VideoCodecCS.y2021.url!, DVB_VideoCodecCS.y2022.url!, MPEG7_VisualCodingFormatCS.url!],
				}
			: {
					files: [DVB_VideoCodecCS.y2007.file, DVB_VideoCodecCS.y2020.file, DVB_VideoCodecCS.y2021.file, DVB_VideoCodecCS.y2022.file, MPEG7_VisualCodingFormatCS.file],
				},
		opts
	)
	return cs
}

/**
 * Load audio coding values
 *
 * @param {LoadOptions} opts  options for loading data from URLs of Files
 * @returns {ClassificationScheme} class containing the loaded audio codec values
 */
export function LoadAudioCodecCS(opts: LoadOptions): ClassificationScheme {
	if (opts.verbose) console.log(chalk.yellow.underline("loading Audio Codecs..."))
	const cs = new ClassificationScheme()
	cs.loadCS(
		opts.useURLs
			? {
					urls: [MPEG7_AudioCodingFormatCS.url!, DVB_AudioCodecCS.y2007.url!, DVB_AudioCodecCS.y2020.url!, DVB_AudioCodecCS.y2024.url!],
				}
			: {
					files: [MPEG7_AudioCodingFormatCS.file, DVB_AudioCodecCS.y2007.file, DVB_AudioCodecCS.y2020.file, DVB_AudioCodecCS.y2024.file],
				},
		opts,
		[MPEG1_layer_2]
	)
	return cs
}

/**
 * Load genre values
 *
 * @param {LoadOptions} opts  options for loading data from URLs of Files
 * @returns {ClassificationScheme} class containing the loaded genre values
 */
export function LoadGenres(opts: LoadOptions): ClassificationScheme {
	if (opts.verbose) console.log(chalk.yellow.underline("loading Genres ..."))
	const cs = new ClassificationScheme()
	cs.loadCS(
		opts.useURLs ? { urls: [TVA_ContentCS.url!, TVA_FormatCS.url!, DVBI_ContentSubject.url!] } : { files: [TVA_ContentCS.file, TVA_FormatCS.file, DVBI_ContentSubject.file] },
		opts
	)
	return cs
}

/**
 * Load device types
 *
 * @param {LoadOptions} opts  options for loading data from URLs of Files
 * @returns {ClassificationScheme} class containing the loaded device types
 */
export function LoadDeviceTypes(opts: LoadOptions): ClassificationScheme {
	if (opts.verbose) console.log(chalk.yellow.underline("loading Device Types ..."))
	const cs = new ClassificationScheme()
	cs.loadCS(opts.useURLs ? { url: DVBI_DeviceTypeCS.url! } : { file: DVBI_DeviceTypeCS.file }, opts)
	return cs
}

/**
 * Load values for accessibility purpose values
 *
 * @param {LoadOptions} opts  options for loading data from URLs of Files
 * @returns {ClassificationScheme} class containing the loaded purpose values
 */
export function LoadAccessibilityPurpose(opts: LoadOptions): ClassificationScheme {
	if (opts.verbose) console.log(chalk.yellow.underline("loading Accessibility Purposes..."))
	const cs = new ClassificationScheme()
	cs.loadCS(opts.useURLs ? { url: TVA_AccessibilityPurposeCS.url } : { file: TVA_AccessibilityPurposeCS.file }, opts)
	return cs
}

/**
 * Load audio purpose values
 *
 * @param {LoadOptions} opts  options for loading data from URLs of Files
 * @returns {ClassificationScheme} class containing the loaded audio purpose values
 */
export function LoadAudioPurpose(opts: LoadOptions): ClassificationScheme {
	if (opts.verbose) console.log(chalk.yellow.underline("loading Audio Purposes..."))
	const cs = new ClassificationScheme()
	cs.loadCS(opts.useURLs ? { url: TVA_AudioPurposeCS.url } : { file: TVA_AudioPurposeCS.file }, opts)
	return cs
}

/**
 * Load audio coding values
 *
 * @param {LoadOptions} opts  options for loading data from URLs of Files
 * @returns {ClassificationScheme} class containing the loaded audio codec values
 */
export function LoadSubtitleCarriages(opts: LoadOptions): ClassificationScheme {
	if (opts.verbose) console.log(chalk.yellow.underline("loading Subtitle Carriages..."))
	const cs = new ClassificationScheme()
	cs.loadCS(opts.useURLs ? { url: TVA_SubitleCarriageCS.url } : { file: TVA_SubitleCarriageCS.file }, opts)
	return cs
}

/**
 * Load subtitle coding/format values
 *
 * @param {LoadOptions} opts  options for loading data from URLs of Files
 * @returns {ClassificationScheme} class containing the loaded subtitle coding/format values
 */
export function LoadSubtitleCodings(opts: LoadOptions): ClassificationScheme {
	if (opts.verbose) console.log(chalk.yellow.underline("loading Subtitle Codings..."))
	const cs = new ClassificationScheme()
	cs.loadCS(opts.useURLs ? { url: TVA_SubitleCodingFormatCS.url } : { file: TVA_SubitleCodingFormatCS.file }, opts)
	return cs
}

/**
 * Load subtitle purpose values
 *
 * @param {LoadOptions} opts  options for loading data from URLs of Files
 * @returns {ClassificationScheme} class containing the loaded subtitle purpose values
 */
export function LoadSubtitlePurposes(opts: LoadOptions): ClassificationScheme {
	if (opts.verbose) console.log(chalk.yellow.underline("loading Subtitle Purposes..."))
	const cs = new ClassificationScheme()
	cs.loadCS(opts.useURLs ? { url: TVA_SubitlePurposeCS.url } : { file: TVA_SubitlePurposeCS.file }, opts)
	return cs
}

/**
 * Load audio conformance point values
 *
 * @param {LoadOptions} opts  options for loading data from URLs of Files
 * @returns {ClassificationScheme} class containing the loaded audio conformance point values
 */
export function LoadAudioConformanceCS(opts: LoadOptions): ClassificationScheme {
	if (opts.verbose) console.log(chalk.yellow.underline("loading Audio Conformance Points..."))
	const cs = new ClassificationScheme()
	cs.loadCS(
		opts.useURLs
			? { urls: [DVB_AudioConformanceCS.y2017.url!, DVB_AudioConformanceCS.y2024.url!] }
			: { files: [DVB_AudioConformanceCS.y2017.file, DVB_AudioConformanceCS.y2024.file] },
		opts
	)
	return cs
}

/**
 * Load video conformance point values
 *
 * @param {LoadOptions} opts  options for loading data from URLs of Files
 * @returns {ClassificationScheme} class containing the loaded video conformance point values
 */
export function LoadVideoConformanceCS(opts: LoadOptions): ClassificationScheme {
	if (opts.verbose) console.log(chalk.yellow.underline("loading Video Conformance Points..."))
	const cs = new ClassificationScheme()
	cs.loadCS(
		opts.useURLs
			? {
					urls: [
						DVB_VideoConformanceCS.y2017.url!,
						DVB_VideoConformanceCS.y2021.url!,
						DVB_VideoConformanceCS.y2022.url!,
						DVB_VideoConformanceCS.y2024.url!,
						DVB_VideoConformanceCS.y2026.url!,
					],
				}
			: {
					files: [
						DVB_VideoConformanceCS.y2017.file,
						DVB_VideoConformanceCS.y2021.file,
						DVB_VideoConformanceCS.y2022.file,
						DVB_VideoConformanceCS.y2024.file,
						DVB_VideoConformanceCS.y2026.file,
					],
				},
		opts
	)
	return cs
}

/**
 * Load audio presentation values
 *
 * @param {LoadOptions} opts  options for loading data from URLs of Files
 * @returns {ClassificationScheme} class containing the loaded audio presentation values
 */
export function LoadAudioPresentationCS(opts: LoadOptions): ClassificationScheme {
	if (opts.verbose) console.log(chalk.yellow.underline("loading AudioPresentation..."))
	const cs = new ClassificationScheme()
	cs.loadCS(opts.useURLs ? { url: MPEG7_AudioPresentationCS.url } : { file: MPEG7_AudioPresentationCS.file }, opts)
	return cs
}

/**
 * Load recording status values
 *
 * @param {LoadOptions} opts  options for loading data from URLs of Files
 * @returns {ClassificationScheme} class containing the loaded recording status values
 */
export function LoadRecordingInfoCS(opts: LoadOptions): ClassificationScheme {
	if (opts.verbose) console.log(chalk.yellow.underline("loading Recording Info..."))
	const cs = new ClassificationScheme()
	cs.loadCS(opts.useURLs ? { url: DVBI_RecordingInfoCS.url } : { file: DVBI_RecordingInfoCS.file }, opts)
	return cs
}

/**
 * Load picture formt values
 *
 * @param {LoadOptions} opts  options for loading data from URLs of Files
 * @returns {ClassificationScheme} class containing the loaded picture format values
 */
export function LoadPictureFormatCS(opts: LoadOptions): ClassificationScheme {
	if (opts.verbose) console.log(chalk.yellow.underline("loading Picture Formats..."))
	const cs = new ClassificationScheme()
	cs.loadCS(opts.useURLs ? { url: TVA_PictureFormatCS.url } : { file: TVA_PictureFormatCS.file }, opts)
	return cs
}

/**
 * Load colorimetry values
 *
 * @param {LoadOptions} opts  options for loading data from URLs of Files
 * @returns {ClassificationScheme} class containing the loaded colorimetry values
 */
export function LoadColorimetryCS(opts: LoadOptions): ClassificationScheme {
	if (opts.verbose) console.log(chalk.yellow.underline("loading Colorimetry..."))
	const cs = new ClassificationScheme()
	cs.loadCS(opts.useURLs ? { url: DVB_ColorimetryCS.y2020.url } : { file: DVB_ColorimetryCS.y2020.file }, opts)
	return cs
}

/**
 * Load service type values
 *
 * @param {LoadOptions} opts  options for loading data from URLs of Files
 * @returns {ClassificationScheme} class containing the loaded service type values
 */
export function LoadServiceTypeCS(opts: LoadOptions): ClassificationScheme {
	if (opts.verbose) console.log(chalk.yellow.underline("loading Service Types..."))
	const cs = new ClassificationScheme()
	cs.loadCS(opts.useURLs ? { url: DVBI_ServiceTypeCS.url } : { file: DVBI_ServiceTypeCS.file }, opts)
	return cs
}

/**
 * Load content ratings values
 *
 * @param {LoadOptions} opts  options for loading data from URLs of Files
 * @returns {ClassificationScheme} class containing the loaded content ratings values
 */
export function LoadRatings(opts: LoadOptions): ClassificationScheme {
	if (opts.verbose) console.log(chalk.yellow.underline("loading Ratings..."))
	const cs = new ClassificationScheme()
	cs.loadCS(opts.useURLs ? { urls: [TVA_ContentAlertCS.url!, DVB_ParentalGuidanceCS.url!] } : { files: [TVA_ContentAlertCS.file, DVB_ParentalGuidanceCS.file] }, opts)
	return cs
}

/**
 * Load program credits values
 *
 * @param {LoadOptions} opts  options for loading data from URLs of Files
 * @returns {Role} class containing the loaded credits values
 */
export function LoadCredits(opts: LoadOptions): ClassificationScheme {
	if (opts.verbose) console.log(chalk.yellow.underline("loading CreditsItem roles..."))
	const credits = new Role()
	credits.loadRoles(
		opts.useURLs ? { urls: [DVBI_CreditsItemRoles.url!, DVBIv2_CreditsItemRoles.url!] } : { files: [DVBI_CreditsItemRoles.file, DVBIv2_CreditsItemRoles.file] },
		opts
	)
	return credits
}

/**
 * Load linked application type values
 *
 * @param {LoadOptions} opts  options for loading data from URLs of Files
 * @returns {ClassificationScheme} class containing the loaded linked application type values
 */
export function LoadLinkedApplicationCS(opts: LoadOptions): ClassificationScheme {
	if (opts.verbose) console.log(chalk.yellow.underline("loading Linked Application Types..."))
	const cs = new ClassificationScheme()
	cs.loadCS(opts.useURLs ? { url: DVBI_LinkedApplicationCS.url } : { file: DVBI_LinkedApplicationCS.file }, opts)
	return cs
}
