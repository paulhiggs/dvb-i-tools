/**
 * IANA_languages.ts
 *
 *  DVB-I-tools
 *  Copyright (c) 2021-2026, Paul Higgs
 *  BSD-2-Clause license, see LICENSE.txt file
 *
 * Load and check language identifiers
 */

import { readFile, readFileSync } from "fs"

import chalk from "chalk"
import fetchS from "sync-fetch"

import { fetch_options, read_string_options } from "./globals.ts"

import { datatypeIs, DefaultProperty, handleErrors } from "./utils.ts"

import { isHTTPURL } from "./pattern_checks.ts"

import type { FileLocations } from "./classification_scheme.ts"
import type { StatsType, LoadOptions } from "./globals.ts"
import { reportProblem } from "./problem_reporter.ts"

type RedundntLanguageType = {
	tag?: string
	preferred?: string
}

type LanguageRangeType = {
	start: string
	end: string
}

/** whether a language is known (IANAlanguages.isKnown()) */
export type LanguageLookupResponse = {
	/** languageKnown, languageUnknown, languageRedundant, languageNotSpecified or languageInvalidType of the IANAlanguages */
	resp: number
	/** the preferred value of a redundant language, when the registry gives one */
	pref?: string
}

/**
 * the languages of the IANA language subtag registry (BCP 47), loaded by LoadLanguages(): the language subtags, the ranges
 * of private use, the redundant tags (with their preferred values) and the sign languages
 */
export default class IANAlanguages {
	#languagesList
	#redundantLanguagesList: RedundntLanguageType[]
	#languageRanges: LanguageRangeType[]
	#signLanguagesList
	#regionsList
	#languageFileDate?: string

	/** the language is not in the registry */
	languageUnknown: number
	/** the language is in the registry */
	languageKnown: number
	/** the language is a redundant tag of the registry: LanguageLookupResponse.pref gives its preferred value, if any */
	languageRedundant: number
	/** no language was given */
	languageNotSpecified: number
	/** the value given is not a string */
	languageInvalidType: number

	constructor() {
		this.languageUnknown = 0
		this.languageKnown = 1
		this.languageRedundant = 2
		this.languageNotSpecified = 3
		this.languageInvalidType = 4
		this.#languageFileDate = undefined
		this.#languagesList = new Set<string>()
		this.#redundantLanguagesList = []
		this.#languageRanges = []
		this.#signLanguagesList = new Set<string>()
		this.#regionsList = new Set<string>() // we parse regions from the source location but dont use them in DVB-I validation
	}

	/**
	 * Remove all values and reinitialise
	 *
	 */
	clear() {
		this.#languagesList = new Set<string>()
		this.#redundantLanguagesList = []
		this.#languageRanges = []
		this.#signLanguagesList = new Set<string>()
		this.#regionsList = new Set<string>() // we parse regions from the source location but dont use them in DVB-I validation
		this.#languageFileDate = undefined
	}

	/**
	 * the numbers of languages, sign languages and redundant tags loaded
	 *
	 * @returns {string} the numbers, e.g. "lang=8263,sign=..."
	 */
	count(): string {
		return `lang=${this.#languagesList.size},sign=${this.#signLanguagesList.size},redun=${this.#redundantLanguagesList.length}`
	}

	stats(res: StatsType) {
		res.numLanguages = this.#languagesList.size
		res.numRedundantLanguages = this.#redundantLanguagesList.length
		const t: string[] = []
		this.#redundantLanguagesList.forEach((lang) => t.push(`${lang.tag}${lang.preferred ? `~${lang.preferred}` : ""}`))
		res.RedundantLanguages = t.join(", ")
		res.numLanguageRanges = this.#languageRanges.length
		res.numSignLanguages = this.#signLanguagesList.size
		res.numRegions = this.#regionsList.size
		if (this.#languageFileDate) res.languageFileDate = this.#languageFileDate
	}

	loadedLanguages(sort: boolean): Record<string, string[]> {
		const res: Record<string, string[]> = {}

		if (this.#languagesList.size) {
			res.languages = Array.from(this.#languagesList)
			if (sort) res.languages.sort()
		}

		if (this.#redundantLanguagesList.length) {
			res.redundant = this.#redundantLanguagesList.map((r) => `${r.tag}${r.preferred ? ` &rarr; ${r.preferred}` : ""}`)
			if (sort) res.redundant.sort()
		}

		if (this.#signLanguagesList.size) {
			res.sign = Array.from(this.#signLanguagesList)
			if (sort) res.sign.sort()
		}

		if (this.#languageRanges.length) {
			res.ranges = this.#languageRanges.map((r) => `${r.start}-${r.end}`)
			if (sort) res.ranges.sort()
		}

		if (this.#regionsList.size) {
			res.regions = Array.from(this.#regionsList)
			if (sort) res.regions.sort()
		}

		return res
	}

	/**
	 * load the languages into knownLanguages global array from the specified text
	 * file is formatted according to www.iana.org/assignments/language-subtag-registry/language-subtag-registry
	 *
	 * @param {string} languageData the text of the language data
	 */
	/* private method */
	#processLanguageData(languageData: string): void {
		/**
		 * determines if provided language information relates to a sign language
		 *
		 * @param {string[]} items the language subtag
		 * @returns {boolean} true if the language subtag is a sign language
		 */
		function isSignLanguage(items: string[]): boolean {
			for (let i = 0; i < items.length; i++) if (items[i].startsWith("Description") && items[i].toLowerCase().includes("sign")) return true
			return false
		}

		function parseRegion(region: string): string[] {
			const res: string[] = []
			if (region.indexOf("..") == -1) res.push(region)
			else {
				const RegionRange: RegExp = new RegExp(/^(?<start>(?:[A-Z]{2}))\.\.(?<end>(?:[A-Z]{2}))$/)
				const match = region.match(RegionRange)
				if (match && match.groups) {
					const start1 = match.groups.start.charCodeAt(0),
						start2 = match.groups.start.charCodeAt(1)
					const end1 = match.groups.end.charCodeAt(0),
						end2 = match.groups.end.charCodeAt(1)
					for (let a = start1; a <= end1; a++) for (let b = start2; b <= end2; b++) res.push(`${String.fromCharCode(a)}${String.fromCharCode(b)}`)
				}
			}
			return res
		}

		const entries = languageData.split("%%")
		entries.forEach((entry) => {
			const items = entry.replace(/(\r|\t)/gm, "").split("\n")

			if (items[0].startsWith("File-Date")) {
				const tl = items[0].split(":")
				this.#languageFileDate = tl[1]
			}
			if (items.includes("Type: language") || items.includes("Type: extlang")) {
				for (let i = 0; i < items.length; i++)
					if (items[i].startsWith("Subtag:")) {
						const subtag = items[i].split(":")[1].trim()
						if (items.includes("Scope: private-use")) {
							if (subtag.indexOf("..") < 0) this.#languagesList.add(subtag)
							else {
								const range = subtag.split("..")
								if (range[0].length == range[1].length) {
									if (range[0] < range[1]) this.#languageRanges.push({ start: range[0], end: range[1] })
									else this.#languageRanges.push({ start: range[1], end: range[0] })
								}
							}
						} else {
							this.#languagesList.add(subtag)
							if (isSignLanguage(items)) this.#signLanguagesList.add(subtag.toLowerCase())
						}
					}
			} else if (items.includes("Type: variant")) {
				let subtag: string | undefined
				items.forEach((item) => {
					if (item.startsWith("Subtag:")) subtag = item.split(":")[1].trim()
				})
				if (subtag) {
					for (let i = 0; i < items.length; i++)
						items.forEach((item) => {
							if (item.startsWith("Prefix:")) {
								this.#languagesList.add(item.split(":")[1].trim()) // prefix on its own is allowed
								this.#languagesList.add(`${item.split(":")[1].trim()}-${subtag}`) // prefix-suffix is allowed
							}
						})
				}
			} else if (items.includes("Type: redundant")) {
				const redund: RedundntLanguageType = {}
				items.forEach((item) => {
					if (item.startsWith("Tag:")) redund.tag = item.split(":")[1].trim()
					else if (item.startsWith("Preferred-Value:")) redund.preferred = item.split(":")[1].trim()
				})
				if (redund.tag) this.#redundantLanguagesList.push(redund)
			} else if (items.includes("Type: region")) {
				items.forEach((item) => {
					if (item.startsWith("Subtag:")) {
						const regions = parseRegion(item.split(":")[1].trim())
						regions.forEach((region) => this.#regionsList.add(region))
					}
				})
			}
		})
	}

	/**
	 * load the languages list into the knownLanguages global array from the specified file
	 * file is formatted according to www.iana.org/assignments/language-subtag-registry/language-subtag-registry
	 *
	 * @param {string}  languagesFile   the file name to load
	 * @param {boolean} purge           erase the existing values before loading new
	 * @param {boolean} async           use asynchronous loading (sync needed for command line execution)
	 * @param {boolean} verbose         display verbose output
	 */
	/* private method */
	#loadLanguagesFromFile(languagesFile: string, purge: boolean = false, async: boolean = true, verbose: boolean = true) {
		if (verbose) console.log(chalk.yellow(`reading languages from ${languagesFile}`))
		if (purge) this.clear()

		if (async) {
			readFile(languagesFile, read_string_options, (err: NodeJS.ErrnoException | null, data: string) => {
				if (!err) {
					this.#processLanguageData(data)
				} else reportProblem(`error loading languages ${err}`)
			})
		} else {
			const langs = readFileSync(languagesFile, read_string_options).toString()
			this.#processLanguageData(langs)
		}
	}

	/**
	 * load the languages list into the knownLanguages global array from the specified URL
	 *
	 * @param {string}  languagesURL   the URL to load
	 * @param {boolean} purge          erase the existing values before loading new
	 * @param {boolean} async          use asynchronous loading (sync needed for command line execution)
	 * @param {boolean} verbose        display verbose output
	 */
	/* private method */
	#loadLanguagesFromURL(languagesURL: string, purge: boolean = false, async: boolean = true, verbose: boolean = true) {
		const isHTTPurl = isHTTPURL(languagesURL)
		if (verbose) console.log(chalk.yellow(`${isHTTPurl ? "" : "--> NOT "}retrieving languages from ${languagesURL} using fetch()`))
		if (!isHTTPurl) return

		if (purge) this.clear()

		if (async)
			fetch(languagesURL, fetch_options)
				.then(handleErrors)
				.then((response) => response.text())
				.then((responseText) => this.#processLanguageData(responseText))
				.catch((error) => reportProblem(`error (${error}) retrieving ${languagesURL}`))
		else {
			let resp = null
			try {
				resp = fetchS(languagesURL, fetch_options)
			} catch (err) {
				const err_message = err instanceof TypeError || err instanceof RangeError ? err.message : "no message"
				reportProblem(err_message)
			}
			if (resp) {
				if (resp.ok) this.#processLanguageData(resp.text())
				else reportProblem(`status (${resp.status}) retrieving ${languagesURL}`)
			}
		}
	}

	loadLanguages(source: FileLocations, options: LoadOptions) {
		DefaultProperty(source, "purge", false)

		if (source.file) this.#loadLanguagesFromFile(source.file, options.purge, options.async, options.verbose)
		else if (source.url) this.#loadLanguagesFromURL(source.url, options.purge, options.async, options.verbose)
	}

	/**
	 * determines if a language is known
	 *
	 * @param {string} value The value to check for existance
	 * @returns {LanguageLookupResponse} indicating the "known" state of the language
	 */
	isKnown(value: string): LanguageLookupResponse {
		if (value === null || value === undefined) return { resp: this.languageNotSpecified }

		if (datatypeIs(value, "string")) {
			if (this.#languageRanges.find((range) => range.start <= value && value <= range.end)) return { resp: this.languageKnown }

			const found = this.#redundantLanguagesList.find((e) => e.tag!.toLowerCase() == value.toLowerCase())
			if (found) {
				const res: LanguageLookupResponse = { resp: this.languageRedundant }
				if (found?.preferred) res.pref = found.preferred
				return res
			}

			if (value.indexOf("-") != -1) {
				let matches = true
				const parts = value.split("-")
				parts.forEach((part) => {
					matches &&= this.#languagesList.has(part)
				})
				if (matches) return { resp: this.languageKnown }
			}

			return { resp: this.#languagesList.has(value) ? this.languageKnown : this.languageUnknown }
		}
		return { resp: this.languageInvalidType }
	}

	/**
	 * determines if a signing language is known
	 *
	 * @param {string} language The value to check for existance in the list of known signing languages
	 * @returns {number} indicating the "known" state of the language
	 */
	checkSignLanguage(language: string): number {
		return this.#signLanguagesList.has(language.toLowerCase()) ? this.languageKnown : this.languageUnknown
	}

	/**
	 * determines if a sign language is known, as its subtag or with the prefix "sgn-"
	 *
	 * @param {string} value  the sign language, in any case
	 * @returns {number} languageKnown or languageUnknown
	 */
	isKnownSignLanguage(value: string): number {
		const lcValue = value.toLowerCase()
		let res = this.checkSignLanguage(lcValue)
		if (res == this.languageUnknown) res = this.checkSignLanguage(`sgn-${lcValue}`)
		return res
	}
}
