/**
 * reference_data_loaders.ts
 *
 *  DVB-I-tools
 *  Copyright (c) 2021-2026, Paul Higgs
 *  BSD-2-Clause license, see LICENSE.txt file
 *
 * load the reference data that the validator and the service list registry share (dvb-i-common, issue #313): the languages,
 * the countries and the genres. The validator's other classification schemes are loaded by classification_scheme_loaders.ts
 */

import chalk from "chalk"

import IANAlanguages from "./IANA_languages.ts"
import ISOcountries from "./ISO_countries.ts"
import ClassificationScheme from "./classification_scheme.ts"
import { DVBI_ContentSubject, IANA_Subtag_Registry, ISO3166, TVA_ContentCS, TVA_FormatCS } from "./data_locations.ts"
import type { LoadOptions } from "./globals.ts"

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
