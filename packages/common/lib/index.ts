/**
 * index.ts
 *
 *  DVB-I-tools
 *  Copyright (c) 2026, Paul Higgs
 *  BSD-2-Clause license, see LICENSE.txt file
 *
 * the entry point of dvb-i-common: the reference data that the validator and the service list registry share (the
 * languages of the IANA language subtag registry, the ISO 3166 countries and the genres of the TV-Anytime and DVB-I
 * classification schemes), their loaders, the revisions of A177 and TV-Anytime, and where the problems of loading go
 *
 * Load the reference data once and give it to createValidator() (dvb-i-validator) and to each SLEPR (dvb-i-slepr), which
 * then do not load it again. The other modules of the package are its ./internal/* subpath, for dvb-i-tools only, with no
 * semantic version promise.
 */

/** @public */
export { LoadCountries, LoadGenres, LoadLanguages } from "./reference_data_loaders.ts"
/** @public */
export type { LoadOptions } from "./globals.ts"
/** @public */
export { default as IANAlanguages } from "./IANA_languages.ts"
/** @public */
export type { LanguageLookupResponse } from "./IANA_languages.ts"
/** @public */
export type { LanguageTagCheck, LanguageTagFinding } from "./language_tags.ts"
/** @public */
export { default as ISOcountries } from "./ISO_countries.ts"
/** @public */
export { default as ClassificationScheme } from "./classification_scheme.ts"
/** @public */
export { A177Revision, TVARevision } from "./revisions.ts"
/** @public */
export { setProblemReporter } from "./problem_reporter.ts"
/** @public */
export type { ProblemReporter } from "./problem_reporter.ts"
