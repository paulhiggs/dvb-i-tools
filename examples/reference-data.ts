/**
 * reference-data.ts
 *
 *  DVB-I-tools
 *  Copyright (c) 2026, Paul Higgs
 *  BSD-2-Clause license, see LICENSE.txt file
 *
 * An example of dvb-i-common (issue #313): loads the reference data that the validator and the registry share (the languages
 * of the IANA language subtag registry, the ISO 3166 countries and the genres of TV-Anytime and DVB-I), checks values against
 * it, compares revisions of A177, and gives the data to createValidator() and to a SLEPR, so that it is loaded only once.
 *
 *     node reference-data.ts
 *
 * In dvb-i-tools itself: node --conditions=source examples/reference-data.ts
 */

import { A177Revision, LoadCountries, LoadGenres, LoadLanguages, setProblemReporter, TVARevision } from "dvb-i-common"
import type { LoadOptions } from "dvb-i-common"
import { createValidator } from "dvb-i-validator"
import SLEPR, { DEFAULT_PROCESSING } from "dvb-i-slepr"

// a file that cannot be read, or data that is not valid, is reported, for the process: dvb-i-validator and dvb-i-slepr export
// the same setProblemReporter()
const problems: string[] = []
setProblemReporter((message) => problems.push(message))

// from the files of the package (useURLs: false), synchronously (async: false), and quietly (verbose: false)
const load: LoadOptions = { useURLs: false, async: false, verbose: false }
const languages = LoadLanguages(load)
// the countries by their three letter codes (as DVB-I uses them, e.g. TargetCountry), not their two letter codes
const countries = LoadCountries(load, false, true)
const genres = LoadGenres(load)
console.log(`loaded the languages (${languages.count()}), ${countries.count()} countries and ${genres.count()} genres`)

// a language: known, unknown, or redundant with a preferred value (resp is one of the constants of the languages)
for (const language of ["en", "fr", "xx", "zh-yue"]) {
	const known = languages.isKnown(language)
	const state = { [languages.languageKnown]: "known", [languages.languageUnknown]: "unknown", [languages.languageRedundant]: "redundant" }[known.resp]
	console.log(`language ${language}: ${state ?? known.resp}${known.pref ? `, use ${known.pref}` : ""}`)
}
// a tag checked as BCP 47 defines it: whether it is valid, and what was found about each of its subtags
for (const tag of ["en-UK", "de-CH-1996", "en-1996", "sgn-GB"]) {
	const check = languages.checkTag(tag)
	const found = check.findings.map((f) => `${f.kind} ${f.type} ${f.subtag}${f.preferred ? ` (use ${f.preferred})` : ""}${f.prefixes ? ` (after ${f.prefixes.join(" or ")})` : ""}`)
	console.log(`tag ${tag}: ${check.valid ? "valid" : "not valid"}${found.length > 0 ? `, ${found.join(", ")}` : ""}`)
}
console.log(`sign language bfi: ${languages.isKnownSignLanguage("bfi") == languages.languageKnown ? "known" : "unknown"}`)

// a country, by its code (in upper case, or in any case)
for (const country of ["DEU", "deu", "XYZ"]) console.log(`country ${country}: ${countries.isISO3166code(country, false) ? "known" : "unknown"}`)

// a genre, by its term URI: whether the classification schemes have it, and whether it is a leaf of its scheme
for (const genre of ["urn:tva:metadata:cs:ContentCS:2011:3.1.1", "urn:tva:metadata:cs:ContentCS:2011:3.1", "urn:tva:metadata:cs:ContentCS:2011:99"])
	console.log(`genre ${genre}: ${genres.has(genre) ? `known${genres.isLeaf(genre) ? ", a leaf" : ""}` : "unknown"}`)

// the revisions of A177 and of TV-Anytime are compared with < <= > >= == !=, within one specification
const revision = A177Revision.r6
console.log(`${revision.label}: ${revision >= A177Revision.r5 ? "r5 or later" : "before r5"}, with ${revision.tvAnytime.label}`)
console.log(`the latest are ${A177Revision.latest.label} and ${TVARevision.latest.label}`)

// the same reference data for the checkers and for a registry, which then do not load it again
const validator = createValidator({ checkers: { serviceList: true }, languages, countries, genres })
const registry = new SLEPR(DEFAULT_PROCESSING, { languages, countries, genres })
registry.useServiceListRegistry(`<ServiceListEntryPoints xmlns="urn:dvb:metadata:servicelistdiscovery:2026"/>`, "an empty registry")
console.log(`a service list checker: ${validator.serviceList != undefined}, a registry: ${registry.loaded}`)

if (problems.length > 0) {
	console.error(problems.join("\n"))
	process.exit(1)
}
