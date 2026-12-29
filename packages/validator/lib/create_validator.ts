/**
 * create_validator.ts
 *
 *  DVB-I-tools
 *  Copyright (c) 2026, Paul Higgs
 *  BSD-2-Clause license, see LICENSE.txt file
 *
 * creates the document checkers, for an application that uses the validator as a library (issue #313), and for the server
 * (createServices() in services.ts)
 *
 * The reference data (classification schemes, languages, countries), the schemas and the markets are loaded once, and the
 * checkers are connected, so that a service list validation traverses into the content guides, playlists and XML AITs it
 * refers to, and a registry validation into its service lists:
 *
 *     import { createValidator, ErrorList } from "dvb-i-validator"
 *
 *     const validator = createValidator()
 *     const errs = new ErrorList()
 *     await validator.serviceList.doValidateServiceList(bytes, errs, { market: "DE", traverse: true })
 *
 * What is set for the process, not for one validator: the fetch policy (configureFetchPolicy() in safe_fetch.ts), the markets
 * (loaded once from markets.json, and added to with addMarkets()) and where problems are reported (setProblemReporter() in
 * problem_reporter.ts). ErrorList, configureFetchPolicy() and setProblemReporter() are exported here too, the entry point
 * of the package.
 */

import {
	LoadDeviceTypes,
	LoadRatings,
	LoadVideoCodecCS,
	LoadAudioCodecCS,
	LoadAudioPresentationCS,
	LoadAccessibilityPurpose,
	LoadAudioPurpose,
	LoadSubtitleCodings,
	LoadSubtitlePurposes,
	LoadSubtitleCarriages,
	LoadLinkedApplicationCS,
} from "./classification_scheme_loaders.ts"
import { LoadGenres, LoadLanguages, LoadCountries } from "dvb-i-common/internal/reference_data_loaders.ts"
import { LoadMarkets } from "./markets.ts"
import ServiceListCheck from "./sl_check.ts"
import PlaylistCheck from "./playlist_check.ts"
import ContentGuideCheck from "./cg_check.ts"
import ServiceListRegistryCheck from "./slr_check.ts"
import XmlAitCheck from "./ait_check.ts"
import ImageValidator from "./image_validator.ts"
import IANAlanguages from "dvb-i-common/internal/IANA_languages.ts"
import ISOcountries from "dvb-i-common/internal/ISO_countries.ts"
import ClassificationScheme from "dvb-i-common/internal/classification_scheme.ts"

// what an application needs besides the checkers, so that it does not import the internal modules (issue #313): the list
// that a validation adds its findings to, and the settings of the process
/** @public */
export { default as ErrorList } from "./error_list.ts"
/** @public */
export type { CodeCounts, ErrorDescriptionType, ErrorListOptions, ErrorType, ReportedErrorType, SeverityList } from "./error_list.ts"
// the type of each finding (ErrorType.type)
/** @public */
export { APPLICATION, DEBUG, ERROR, FATAL, INFORMATION, SUPPRESSED, WARNING } from "./error_list.ts"
// the values that the checkers are given: the request of a content guide response, the role of an XML AIT, how images are
// checked, and the markets that a validation can be made for (their ids, for ValidationOptions.market)
/** @public */
export { CG_REQUEST_TYPES } from "./request_checks.ts"
/** @public */
export { AIT_ROLES } from "./MHP_definitions.ts"
/** @public */
export { IMAGE_CHECKING } from "./safe_fetch.ts"
/** @public */
export type { ImageChecking } from "./safe_fetch.ts"
/** @public */
export { definedMarkets } from "./markets.ts"
/** @public */
export type { Market } from "./markets.ts"
/** @public */
export { configureFetchPolicy } from "./safe_fetch.ts"
/** @public */
export type { FetchPolicy, ValidationOptions } from "./safe_fetch.ts"
/** @public */
export { setProblemReporter } from "dvb-i-common/internal/problem_reporter.ts"
/** @public */
export type { ProblemReporter } from "dvb-i-common/internal/problem_reporter.ts"

/** the checkers that a validator can have, the names of CreateValidatorOptions.checkers */
export const CHECKERS = ["serviceList", "contentGuide", "playlist", "registry", "ait", "image"] as const
/** the name of a checker */
export type CheckerName = (typeof CHECKERS)[number]

export type CreateValidatorOptions = {
	/** the checkers to create (default all of them). One not named is not created */
	checkers?: Partial<Record<CheckerName, boolean>>
	/** load the reference data and the markets from their network locations, instead of the local files (default false) */
	useURLs?: boolean
	/** report the progress of the loading on the console (default false). Problems are always reported */
	verbose?: boolean
	/** the languages already loaded (LoadLanguages() of dvb-i-common, e.g. for a SLEPR), which are then not loaded again */
	languages?: IANAlanguages
	/** the countries already loaded (LoadCountries() of dvb-i-common), which are then not loaded again */
	countries?: ISOcountries
	/** the genres already loaded (LoadGenres() of dvb-i-common), which are then not loaded again */
	genres?: ClassificationScheme
}

/**
 * the checkers of a validator. Each is constructed once, and validates any number of documents, one after another or at
 * the same time:
 * - serviceList: doValidateServiceList(), a service list
 * - contentGuide: doValidateContentGuide(), a content guide response, of one of CG_REQUEST_TYPES
 * - playlist: doValidatePlaylist(), a playlist of a DASH service instance
 * - registry: doValidateServiceListRegistry(), a service list entry points document (a registry response)
 * - ait: doValidateXmlAit(), an XML AIT (ETSI TS 102 809), in one of AIT_ROLES
 * - image: doValidateImage() and doValidateImageFile(), an image on its own
 */
export type Validator = Readonly<{
	serviceList?: ServiceListCheck
	contentGuide?: ContentGuideCheck
	playlist?: PlaylistCheck
	registry?: ServiceListRegistryCheck
	ait?: XmlAitCheck
	image?: ImageValidator
}>

/** a validator with every checker */
export type CompleteValidator = Readonly<Required<Validator>>

/**
 * creates the document checkers. The reference data is loaded synchronously, so the checkers can be used when it returns
 *
 * @param options  the checkers to create, and how to load the reference data
 * @returns the checkers (all of them, when options.checkers is not given)
 * @throws {MarketsError} when the markets cannot be loaded or are not valid
 */
export function createValidator(options?: Omit<CreateValidatorOptions, "checkers">): CompleteValidator
export function createValidator(options: CreateValidatorOptions): Validator
export function createValidator(options: CreateValidatorOptions = {}): Validator {
	const load = { useURLs: options.useURLs ?? false, async: false, verbose: options.verbose ?? false }
	const wanted = (checker: CheckerName): boolean => (options.checkers ? options.checkers[checker] == true : true)
	const sl = wanted("serviceList"),
		cg = wanted("contentGuide"),
		pl = wanted("playlist"),
		slr = wanted("registry"),
		ait = wanted("ait"),
		image = wanted("image")

	// the markets that a validation can be made for (issue #119)
	LoadMarkets(load)

	// the XML AIT checker needs only its schemas. The service list and content guide checkers use it for the AITs that
	// their documents refer to
	const aitcheck = ait ? new XmlAitCheck(load) : undefined
	const imagecheck = image ? new ImageValidator() : undefined
	if (!(sl || pl || cg || slr)) return Object.freeze({ ait: aitcheck, image: imagecheck })

	const knownLanguages = options.languages ?? LoadLanguages(load)
	const isoCountries = options.countries ?? LoadCountries(load)
	const knownGenres = options.genres ?? LoadGenres(load)
	const knownRatings = LoadRatings(load)
	const accessibilityPurposes = LoadAccessibilityPurpose(load)
	const audioPurposes = LoadAudioPurpose(load)
	const subtitleCarriages = LoadSubtitleCarriages(load)
	const subtitleCodings = LoadSubtitleCodings(load)
	const subtitlePurposes = LoadSubtitlePurposes(load)
	const videoFormats = LoadVideoCodecCS(load)
	const audioFormats = LoadAudioCodecCS(load)
	const audioPresentation = LoadAudioPresentationCS(load)
	const linkedApplicationTypes = LoadLinkedApplicationCS(load)
	const deviceTypes = LoadDeviceTypes(load)

	const cgcheck = cg
		? new ContentGuideCheck({
				...load,
				accessibilities: accessibilityPurposes,
				audiofmts: audioFormats,
				audiopres: audioPresentation,
				audiopurps: audioPurposes,
				countries: isoCountries,
				genres: knownGenres,
				languages: knownLanguages,
				ratings: knownRatings,
				stcarriage: subtitleCarriages,
				stcodings: subtitleCodings,
				stpurposes: subtitlePurposes,
				videofmts: videoFormats,
				devicetypes: deviceTypes,
				aitcheck,
			})
		: undefined

	const plcheck = pl ? new PlaylistCheck(load) : undefined

	// the service list checker traverses into content guide documents with the content guide checker, and into playlists with
	// the playlist checker (issue #174)
	const slcheck = sl
		? new ServiceListCheck(
				{
					...load,
					accessibilities: accessibilityPurposes,
					audiofmts: audioFormats,
					audiopres: audioPresentation,
					audiopurps: audioPurposes,
					countries: isoCountries,
					genres: knownGenres,
					languages: knownLanguages,
					stcarriage: subtitleCarriages,
					stcodings: subtitleCodings,
					stpurposes: subtitlePurposes,
					videofmts: videoFormats,
					appfmts: linkedApplicationTypes,
					devicetypes: deviceTypes,
					aitcheck,
					plcheck,
				},
				cgcheck
			)
		: undefined

	// the registry checker traverses into service lists with the service list checker
	const slrcheck = slr
		? new ServiceListRegistryCheck(
				{
					...load,
					countries: isoCountries,
					genres: knownGenres,
					languages: knownLanguages,
					appfmts: linkedApplicationTypes,
				},
				slcheck
			)
		: undefined

	return Object.freeze({ serviceList: slcheck, contentGuide: cgcheck, playlist: plcheck, registry: slrcheck, ait: aitcheck, image: imagecheck })
}
