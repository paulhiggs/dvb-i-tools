/**
 * ISO_countries.ts
 *
 *  DVB-I-tools
 *  Copyright (c) 2021-2026, Paul Higgs
 *  BSD-2-Clause license, see LICENSE.txt file
 *
 * Load and check country codes
 */

import { readFile, readFileSync } from "fs"

import chalk from "chalk"
import fetchS from "sync-fetch"

import { DefaultProperty, handleErrors } from "./utils.ts"
import { isHTTPURL } from "./pattern_checks.ts"
import { fetch_options, read_string_options } from "./globals.ts"
import type { FileLocations } from "./classification_scheme.ts"
import type { LoadOptions } from "./globals.ts"
import { reportProblem } from "./problem_reporter.ts"

type CountryDeclaration = {
	country: string
	alpha2: string
	alpha3: string
	numeric: string
}

/**
 * load the countries list into the allowedCountries global array from the specified text
 *
 * @param {string} countryData the text of the country JSON data
 * @returns {} processed JSON object of countries
 */
function loadCountryData(countryData: string): CountryDeclaration[] {
	return JSON.parse(countryData, function (key, value) {
		if (key == "numeric") return Number(value)
		else if (key == "alpha2") {
			if (value.length != 2) return "**"
			else return value
		} else if (key == "alpha3") {
			if (value.length != 3) return "***"
			else return value
		} else return value
	})
}

/** the countries of ISO 3166-1, loaded by LoadCountries(), with their two and three letter codes */
export default class ISOcountries {
	#countriesList: CountryDeclaration[]
	#use2CharCountries: boolean
	#use3CharCountries: boolean

	/**
	 * constructor
	 *
	 * @param {boolean} use2 allow the 2 digit country codes to be searched
	 * @param {boolean} use3 allow the 3 digit country codes to be searched
	 */
	constructor(use2: boolean = true, use3: boolean = false) {
		loadCountryData.bind(this)
		this.#countriesList = []
		this.#use2CharCountries = use2
		this.#use3CharCountries = use3
	}

	/**
	 * load the countries list into the allowedCountries global array from the specified JSON file
	 *
	 * @param {string}  countriesFile   the file name to load
	 * @param {boolean} purge           erase the existing values before loading new
	 */
	#loadCountriesFromFile(countriesFile: string, purge: boolean = false, async: boolean = true, verbose: boolean = true): void {
		if (verbose) console.log(chalk.yellow(`reading countries from ${countriesFile}`))
		if (purge) this.reset()
		if (async)
			readFile(countriesFile, read_string_options, (err: NodeJS.ErrnoException | null, data: string) => {
				if (!err) this.#countriesList = loadCountryData(data)
				else reportProblem(err.message)
			})
		else {
			const langs = readFileSync(countriesFile, read_string_options).toString()
			this.#countriesList = loadCountryData(langs)
		}
	}

	/**
	 * load the countries list into the allowedCountries global array from the specified JSON file
	 *
	 * @param {string}  countriesURL  the URL to the file to load
	 * @param {boolean} purge  erase the existing values before loading new
	 * @param {boolean} async  load asynchronously
	 * @param {boolean} verbose  display verbose output
	 */
	#loadCountriesFromURL(countriesURL: string, purge: boolean = false, async: boolean = true, verbose: boolean = true): void {
		const isHTTPurl = isHTTPURL(countriesURL)
		if (verbose) console.log(chalk.yellow(`${isHTTPurl ? "" : "--> NOT "}retrieving countries from ${countriesURL} using fetch()`))
		if (!isHTTPurl) return

		if (purge) this.reset()
		if (async)
			fetch(countriesURL, fetch_options)
				.then(handleErrors)
				.then((response) => response.text())
				.then((responseText) => (this.#countriesList = loadCountryData(responseText)))
				.catch((error) => reportProblem(`error (${error}) retrieving ${countriesURL}`))
		else {
			let resp = null
			try {
				resp = fetchS(countriesURL, fetch_options)
			} catch (error) {
				reportProblem(error)
			}
			if (resp) {
				if (resp.ok) this.#countriesList = loadCountryData(resp.text())
				else reportProblem(`error (${resp.status} ${resp.statusText}) retrieving ${countriesURL}`)
			}
		}
	}

	loadCountries(source: FileLocations, options: LoadOptions): void {
		DefaultProperty(options, "purge", true)

		if (source.file) this.#loadCountriesFromFile(source.file, options.purge, options.async, options.verbose)
		else if (source.url) this.#loadCountriesFromURL(source.url, options.purge, options.async, options.verbose)
	}

	/** removes all the countries loaded */
	reset(): void {
		this.#countriesList.length = 0
	}

	/**
	 * the number of countries loaded
	 *
	 * @returns {number} the number of countries
	 */
	count(): number {
		return this.#countriesList.length
	}

	/**
	 * determine if the argument contains a valid ISO 3166 country code
	 *
	 * @param {string}  countryCode     the country code to be checked for validity
	 * @param {boolean} caseSensitive   ignore case
	 * @returns {boolean} true if countryCode is known else false
	 */
	isISO3166code(countryCode: string, caseSensitive: boolean = true): boolean {
		let found = false
		const countryCode_lc = countryCode.toLowerCase()

		if (this.#use3CharCountries && countryCode.length == 3) {
			if (caseSensitive ? this.#countriesList.find((elem) => elem.alpha3 == countryCode) : this.#countriesList.find((elem) => elem.alpha3.toLowerCase() == countryCode_lc))
				found = true
		} else if (this.#use2CharCountries && countryCode.length == 2) {
			if (caseSensitive ? this.#countriesList.find((elem) => elem.alpha2 == countryCode) : this.#countriesList.find((elem) => elem.alpha2.toLowerCase() == countryCode_lc))
				found = true
		}
		return found
	}

	/**
	 * determine if the argument is a known country code, in the case of ISO 3166 (upper case)
	 *
	 * @param {string} countryCode  the country code to be checked
	 * @returns {boolean} true if countryCode is known else false
	 */
	has(countryCode: string): boolean {
		return this.isISO3166code(countryCode)
	}
}
