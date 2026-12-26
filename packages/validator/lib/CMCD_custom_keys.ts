/**
 * CMCD_custom_keys.ts
 *
 *  DVB-I-tools
 *  Copyright (c) 2021-2026, Paul Higgs
 *  BSD-2-Clause license, see LICENSE.txt file
 *
 * The CMCD custom keys registered by other organisations: the registry of the SVTA (Streaming Video Technology Alliance)
 *
 * Only what the validator uses is read from the registry (issue #218): its version, and the name and value definition of each
 * key. The SVTA gives a JSON schema for it (schemas/registry.schema.json in its repository), where "version" (semver) and "keys"
 * are required, and each key requires a "keyName" and a "valueDefinition" among others. A registry without a "keys" array is
 * not loaded, and a key without these two strings is left out, so that a change of the format is reported when it is loaded
 * rather than making every key unknown. The other properties are ignored, so new ones do not stop it from loading.
 */

import { readFile, readFileSync } from "fs"

import chalk from "chalk"
import fetchS from "sync-fetch"

import { handleErrors } from "dvb-i-common/internal/utils.ts"
import { CMCD_CustomKeys } from "./validator_data_locations.ts"
import { fetch_options, read_string_options } from "dvb-i-common/internal/globals.ts"
import type { LoadOptions, StatsType } from "dvb-i-common/internal/globals.ts"
import { reportProblem } from "dvb-i-common/internal/problem_reporter.ts"

// the major version of the registry format that this module reads: a major version is a breaking change of the format
const KNOWN_MAJOR_VERSION = 1

export type CustomKey = Readonly<{ keyName: string; valueDefinition: string }>
export type CustomKeysRegistry = Readonly<{ version?: string; keys: ReadonlyMap<string, CustomKey> }>

let registry: CustomKeysRegistry | undefined = undefined

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value == "object" && value != null && !Array.isArray(value)

const isCustomKey = (value: unknown): value is CustomKey => isRecord(value) && typeof value.keyName == "string" && typeof value.valueDefinition == "string"

/**
 * read the registry from its JSON text
 *
 * @param {string} text    the text of the registry
 * @param {string} source  the file or URL it was read from, for the messages
 * @returns {CustomKeysRegistry | undefined} the registry, or undefined when it cannot be read
 */
export function parseCustomKeysRegistry(text: string, source: string): CustomKeysRegistry | undefined {
	let json: unknown
	try {
		json = JSON.parse(text)
	} catch (error) {
		reportProblem(`the CMCD custom keys registry ${source} is not JSON: ${error instanceof Error ? error.message : error}`)
		return undefined
	}
	if (!isRecord(json) || !Array.isArray(json.keys)) {
		reportProblem(`the CMCD custom keys registry ${source} has no "keys" array`)
		return undefined
	}

	const version = typeof json.version == "string" ? json.version : undefined
	const major = version ? parseInt(version.split(".")[0], 10) : NaN
	if (major != KNOWN_MAJOR_VERSION) reportProblem(`the CMCD custom keys registry ${source} has version ${version ?? "(none)"}: only version ${KNOWN_MAJOR_VERSION}.x.x is known`)

	const keys = new Map<string, CustomKey>()
	let leftOut = 0
	for (const key of json.keys as unknown[])
		if (isCustomKey(key)) keys.set(key.keyName, { keyName: key.keyName, valueDefinition: key.valueDefinition })
		else leftOut++
	if (leftOut > 0) reportProblem(`${leftOut} keys of the CMCD custom keys registry ${source} have no "keyName" or "valueDefinition", and are left out`)

	return Object.freeze({ version, keys })
}

function loadFromFile(file: string, async: boolean): void {
	if (async)
		readFile(file, read_string_options, (err: NodeJS.ErrnoException | null, data: string) => {
			if (!err) registry = parseCustomKeysRegistry(data, file)
			else reportProblem(err.message)
		})
	// a file that cannot be read stops the start-up, as for the other reference data
	else registry = parseCustomKeysRegistry(readFileSync(file, read_string_options).toString(), file)
}

function loadFromURL(url: string, async: boolean): void {
	if (async)
		fetch(url, fetch_options)
			.then(handleErrors)
			.then((response) => response.text())
			.then((responseText) => (registry = parseCustomKeysRegistry(responseText, url)))
			.catch((error) => reportProblem(`error (${error}) retrieving ${url}`))
	else {
		let resp = null
		try {
			resp = fetchS(url, fetch_options)
		} catch (error) {
			reportProblem(error instanceof Error ? error.message : error)
		}
		if (resp) {
			if (resp.ok) registry = parseCustomKeysRegistry(resp.text(), url)
			else reportProblem(`error (${resp.status} ${resp.statusText}) retrieving ${url}`)
		}
	}
}

/**
 * load the registry of the CMCD custom keys, from its file in res/CMCD, or from the SVTA's repository with --urls
 *
 * @param {LoadOptions} opts  where and how to load it
 */
export function LoadKnownCustomKeysRegistry(opts: LoadOptions): void {
	if (opts.verbose) console.log(chalk.yellow.underline("loading known CMCD Custom keys ..."))
	if (opts.useURLs && CMCD_CustomKeys.url) {
		if (opts.verbose) console.log(chalk.yellow(`retrieving known keys from ${CMCD_CustomKeys.url}`))
		loadFromURL(CMCD_CustomKeys.url, opts.async)
	} else {
		if (opts.verbose) console.log(chalk.yellow(`reading known keys from ${CMCD_CustomKeys.file}`))
		loadFromFile(CMCD_CustomKeys.file, opts.async)
	}
}

/**
 * Check if the given key is a known CMCD custom key
 *
 * @param {string} key   key to check
 * @returns {string | undefined} the value definition of the custom key, if it is known, otherwise undefined
 */
export function isKnownCMCDCustomKey(key: string): string | undefined {
	return registry?.keys.get(key)?.valueDefinition
}

/**
 * add the number of known custom keys, and the version of their registry, to the statistics
 *
 * @param {StatsType} res  the statistics
 */
export function CMCD_custom_stats(res: StatsType): void {
	if (!registry) return
	res.numSVTA_CustomKeys = registry.keys.size
	if (registry.version) res.SVTA_CustomKeysVersion = registry.version
}
