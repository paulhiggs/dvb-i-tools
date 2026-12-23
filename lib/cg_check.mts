/**
 * cg_check.mts
 *
 *  DVB-I-tools
 *  Copyright (c) 2021-2026, Paul Higgs
 *  BSD-2-Clause license, see LICENSE.txt file
 *
 * Validate content guide metadata
 */

import process from "process"
import { readFileSync } from "fs"

import chalk from "chalk"
import { XmlDocument } from "libxml2-wasm"

import { attribute, elementize, quote, DefaultProperty } from "./utils.mts"

import { mpeg7 } from "./MPEG7_definitions.mts"
import { tva, tvaEA, tvaEC } from "./TVA_definitions.mts"
import { cgVersions, slVersions, dvbi } from "./DVB-I_definitions.mts"

import { TVAschema, schemaURL } from "./data_locations.mts"

import ErrorList, { WARNING, APPLICATION } from "./error_list.mts"
import { nestedTraversal, TRAVERSAL_LIMITS, traversalFinished, traversalSkipped, traversalStarted } from "./traversal.mts"
import { collectScheduleEvents } from "./schedule_coverage.mts"
import type { ScheduleWindow } from "./schedule_coverage.mts"
import type { ReportedErrorType } from "./error_list.mts"
import { unEntity, DuplicatedValue, parameterCheck } from "./utils.mts"
import { isHTTPURL, isDVBLocator, isUTCDateTime, isCRIDURI, isTAGURI } from "./pattern_checks.mts"
import { ValidatePromotionalStillImage } from "./related_material_checks.mts"
import { checkReferencedResource, checkSignedResponse, signaturePolicyOf } from "./resource_checks.mts"
import type { ValidationOptions } from "./safe_fetch.mts"
import { cg_InvalidHrefValue, NoChildElement, keys, CStermUsage } from "./common_errors.mts"
import { checkAttributes, checkTopElementsAndCardinality, SchemaCheck, SchemaLoad, SchemaVersionCheck } from "./schema_checks.mts"
import { checkImageVariantRevision, paginationWithImageVariant, refusedImageVariant, withImageVariant } from "./image_variants.mts"
import { boxSetFormat, FORMAT_GROUPED, FORMAT_PAGINATED, withBoxSetFormat } from "./box_set_format.mts"
import type { BoxSetFormat } from "./box_set_format.mts"
import type { ElementCardinalityType } from "./schema_checks.mts"
import { checkOutermostUrlLength } from "./URL_length.mts"
import { checkLanguage, GetNodeLanguage, checkXMLLangs } from "./multilingual_element.mts"
import document_logger from "./logger.mts"
import { StandardStatus } from "./globals.mts"
import {
	LoadGenres,
	LoadRatings,
	LoadVideoCodecCS,
	LoadAudioCodecCS,
	LoadAudioPresentationCS,
	LoadAccessibilityPurpose,
	LoadAudioPurpose,
	LoadSubtitleCarriages,
	LoadSubtitleCodings,
	LoadSubtitlePurposes,
	LoadLanguages,
	LoadCountries,
	LoadCredits,
} from "./classification_scheme_loaders.mts"
import CheckAccessibilityAttributes from "./accessibility_attributes_checks.mts"
import { mlLanguage, NO_DOCUMENT_LANGUAGE } from "./multilingual_element.mts"
import { CaseInsensitiveSet } from "./case_insensitive_set.mts"
import type { ValidatorOptions } from "./sl_check.mts"
import type XmlAitCheck from "./ait_check.mts"
import type { AIT_Reference } from "./ait_check.mts"
import { AIT_ROLE_DEEPLINK, AIT_ROLE_TEMPLATE } from "./MHP_definitions.mts"
import { FoundDocumentItems } from "./sl_check.mts"
import ClassificationScheme from "./classification_scheme.mts"
import type { StatsType, LoadOptions } from "./globals.mts"

import {
	allowTraversal,
	currentRequest,
	currentValidation,
	deferRetrieval,
	documentRevision,
	isOutermostDocument,
	retrieveTraversal,
	setDocumentRevision,
	ValidationScope,
} from "./safe_fetch.mts"
import { checkContentGuideResponse, reportNoRequest, REQUEST_KEY } from "./request_checks.mts"
import { contentGuideRevision, marketSummary, newestPermitted } from "./market_checks.mts"
import { LoadMarkets } from "./markets.mts"

/**
 * checks is the specified element (elem) has an attribute named attrName and that its value is on the given list)
 *
 * @param {XmlElement} elem     the XML element to be checked
 * @param {string} attrName     the name of the attribute carrying the boolean value
 * @param {string[]} allowed    the set or permitted values
 * @param {ErrorList} errs      errors found in validaton
 * @param {string} errCode      the error number used as a prefix for reporting errors
 * @param {string} clause       the specification clause that gives the permitted values
 * @param {boolean} isRequired  true if the specified attribute is required to be specified for the element
 */
function AllowedValue(elem: XmlElement, attrName: string, allowed: string[], errs: ErrorList, errCode: string, clause: string, isRequired: boolean = true): void {
	if (!parameterCheck("AllowedValue", elem, null, errs, "AV000")) return

	const attr_value = elem.attrAnyNsValueOr(attrName)
	if (attr_value) {
		if (!allowed.includes(attr_value))
			errs.addError({
				code: `${errCode}-1`,
				message: `${attrName.attribute(`${elem.parent?.name}.${elem.name}`)} must be ${allowed.join(" or ")}`,
				fragment: elem,
				clause,
			})
	} else if (isRequired)
		errs.addError({
			code: `${errCode}-2`,
			message: `${attrName.attribute()} must be specified for ${elem.parent?.name}.${elem.name}`,
			fragment: elem,
			clause,
		})
}

/**
 * checks is the specified element (elem) has an attribute named attrName and that its value is "true" or "false"
 *
 * @param {XmlElement} elem       the XML element to be checked
 * @param {string}     attrName   the name of the attribute carrying the boolean value
 * @param {ErrorList}  errs       errors found in validaton
 * @param {string}     errCode    the error number used as a prefix for reporting errors
 * @param {string}     clause     the specification clause that gives the permitted values
 * @param {boolean}    isRequired true if the specified attribute is required to be specified for the element
 */
const BooleanValue = (elem: XmlElement, attrName: string, errs: ErrorList, errCode: string, clause: string, isRequired: boolean = true): void =>
	AllowedValue(elem, attrName, ["true", "false"], errs, errCode, clause, isRequired)

/**
 * checks is the specified element (elem) has an attribute named attrName and that its value is "true"
 *
 * @param {XmlElement} elem       the XML element to be checked
 * @param {string}     attrName   the name of the attribute carrying the boolean value
 * @param {ErrorList}  errs       errors found in validaton
 * @param {string}     errCode    the error number used as a prefix for reporting errors
 * @param {string}     clause     the specification clause that gives the permitted values
 * @param {boolean}    isRequired? true if the specified attribute is required to be specified for the element
 */
const TrueValue = (elem: XmlElement, attrName: string, errs: ErrorList, errCode: string, clause: string, isRequired: boolean = true): void =>
	AllowedValue(elem, attrName, ["true"], errs, errCode, clause, isRequired)

/**
 * checks is the specified element (elem) has an attribute named attrName and that its value is "false"
 *
 * @param {XmlElement} elem       the XML element to be checked
 * @param {string}     attrName   the name of the attribute carrying the boolean value
 * @param {ErrorList}  errs       errors found in validaton
 * @param {string}     errCode    the error number used as a prefix for reporting errors
 * @param {string}     clause     the specification clause that gives the permitted values
 * @param {boolean}    isRequired? true if the specified attribute is required to be specified for the element
 */
const FalseValue = (elem: XmlElement, attrName: string, errs: ErrorList, errCode: string, clause: string, isRequired: boolean = true): void =>
	AllowedValue(elem, attrName, ["false"], errs, errCode, clause, isRequired)

/**
 * @param {string} genre the value to check as being a restart availability genre
 * @returns {boolean} true if the value provided is a valid restart availability genre
 */
const isRestartAvailability = (genre: string): boolean => [dvbi.RESTART_AVAILABLE, dvbi.RESTART_CHECK, dvbi.RESTART_PENDING].includes(genre)

/**
 * @param {string} href the value to check as being a link to a restart Template XML AIT link
 * @returns {boolean} true if the value provided is a valid restart link
 */
const isRestartLink = (href: string): boolean => href == dvbi.RESTART_LINK

/**
 * when a program event is, for the restart signalling in its <InstanceDescription> (A177r8 clause 6.5.5.3, issue #224):
 * - current: the current ("now") program of a Now/Next filtered schedule
 * - future: a <ScheduleEvent> that starts after the time of the validation
 * - other: any other event, or an <OnDemandProgram>
 */
type EventTiming = "current" | "future" | "other"

/**
 * when an event starts: its <ActualStartTime>, or else its <PublishedStartTime>, as a DVB-I client determines the current event
 * (A177r8 clause 6.5.6)
 *
 * @param {XmlElement} Event  the <ScheduleEvent> or <BroadcastEvent>
 * @returns {Temporal.Instant | undefined} the start, or undefined when it has no valid start time
 */
function eventStart(Event: XmlElement): Temporal.Instant | undefined {
	const start = [tva.e_ActualStartTime, tva.e_PublishedStartTime].map((name) => Event.getAnyNs(name)?.content.trim()).find((value) => value && isUTCDateTime(value))
	if (!start) return undefined
	try {
		return Temporal.Instant.from(start)
	} catch {
		// an invalid time is reported where the element itself is checked
		return undefined
	}
}

/**
 * @param {string} label the synopsis length type
 * @param {number} length the number of characters allowed for the length type
 * @param {number} actual the number of characters found in the synopsis
 * @returns {string} a reportable error message
 */
const synopsisLengthError = (label: string, length: number, actual: number): string =>
	`length of ${tva.a_length.attribute(tva.e_Synopsis)}=${label.quote()} exceeds ${length} characters, measured(${actual})`

/**
 * @param {string} length the synopsis length type
 * @param {string} lang the language specified for the synopsis
 * @returns {string} a reportable error message
 */
const singleLengthLangError = (length: string, lang: string): string => `only a single ${tva.e_Synopsis.elementize()} is permitted per length (${length}) and language (${lang})`

/**
 * @param {string} length the synopsis length type
 * @returns {string} a reportable error message
 */
const requiredSynopsisError = (length: string): string => `a ${tva.e_Synopsis.elementize()} with ${tva.a_length.attribute()}=${length.quote()} is required`

// convenience/readability values
const DEFAULT_LANGUAGE = "***"
const CATEGORY_GROUP_NAME = '"category group"'

export const CG_REQUEST_SCHEDULE_TIME = "Time"
export const CG_REQUEST_SCHEDULE_NOWNEXT = "NowNext"
export const CG_REQUEST_SCHEDULE_WINDOW = "Window"
export const CG_REQUEST_PROGRAM = "ProgInfo"
export const CG_REQUEST_MORE_EPISODES = "MoreEpisodes"
export const CG_REQUEST_BS_CATEGORIES = "bsCategories"
export const CG_REQUEST_BS_LISTS = "bsLists"
export const CG_REQUEST_BS_CONTENTS = "bsContents"

/**
 * the clause and table of A177r8 that profile the BasicDescription of a ProgramInformation or GroupInformation in a response
 * (clause 6.10.5, issue #273)
 *
 * @param {string}  parent         the name of the element of the BasicDescription: ProgramInformation or GroupInformation
 * @param {string}  requestType    the type of content guide request
 * @param {boolean} isParentGroup  for Box Set Categories, whether the GroupInformation is the parent category
 * @returns {string} the clause and table, or clause 6.10.5 when the response has no BasicDescription profile
 */
export function basicDescriptionClause(parent: string, requestType: string, isParentGroup: boolean | null): string {
	if (parent == tva.e_ProgramInformation)
		switch (requestType) {
			case CG_REQUEST_SCHEDULE_TIME:
			case CG_REQUEST_SCHEDULE_NOWNEXT:
			case CG_REQUEST_SCHEDULE_WINDOW:
				return "A177r8 clause 6.10.5.2, table 42"
			case CG_REQUEST_PROGRAM:
				return "A177r8 clause 6.10.5.3, table 43"
			case CG_REQUEST_BS_CONTENTS:
				return "A177r8 clause 6.10.5.4, table 44"
			case CG_REQUEST_MORE_EPISODES:
				return "A177r8 clause 6.10.5.5, table 45"
		}
	if (parent == tva.e_GroupInformation)
		switch (requestType) {
			case CG_REQUEST_BS_LISTS:
				return "A177r8 clause 6.10.5.6, table 46"
			case CG_REQUEST_BS_CONTENTS:
				return "A177r8 clause 6.10.5.6, table 46a"
			case CG_REQUEST_MORE_EPISODES:
				return "A177r8 clause 6.10.5.7, table 47"
			case CG_REQUEST_BS_CATEGORIES:
				return isParentGroup ? "A177r8 clause 6.10.5.8, table 48" : "A177r8 clause 6.10.5.8, table 49"
		}
	return "A177r8 clause 6.10.5"
}

/**
 * the clause and table of A177r8 that profile the OnDemandProgram of a response (clause 6.10.8, issue #273)
 *
 * @param {string} requestType  the type of content guide request
 * @returns {string} the clause and table
 */
export const onDemandProgramClause = (requestType: string): string =>
	requestType == CG_REQUEST_MORE_EPISODES
		? "A177r8 clause 6.10.8.3, table 53"
		: requestType == CG_REQUEST_BS_CONTENTS
			? "A177r8 clause 6.10.8.4, table 54"
			: "A177r8 clause 6.10.8.2, table 52"

/** the clause of A177r8 that defines the request of each type */
const REQUEST_CLAUSES: Record<string, string> = {
	[CG_REQUEST_SCHEDULE_TIME]: "A177r8 clause 6.5.2",
	[CG_REQUEST_SCHEDULE_NOWNEXT]: "A177r8 clause 6.5.3",
	[CG_REQUEST_SCHEDULE_WINDOW]: "A177r8 clause 6.5.3",
	[CG_REQUEST_PROGRAM]: "A177r8 clause 6.6.2",
	[CG_REQUEST_MORE_EPISODES]: "A177r8 clause 6.7.2",
	[CG_REQUEST_BS_CATEGORIES]: "A177r8 clause 6.8.2.2",
	[CG_REQUEST_BS_LISTS]: "A177r8 clause 6.8.3.2",
	[CG_REQUEST_BS_CONTENTS]: "A177r8 clause 6.8.4.2",
}
/** the clause of A177r8 that gives the tables of the response to each type of request */
const RESPONSE_CLAUSES: Record<string, string> = {
	[CG_REQUEST_SCHEDULE_TIME]: "A177r8 clause 6.5.4.1",
	[CG_REQUEST_SCHEDULE_NOWNEXT]: "A177r8 clause 6.5.4.1",
	[CG_REQUEST_SCHEDULE_WINDOW]: "A177r8 clause 6.5.4.1",
	[CG_REQUEST_PROGRAM]: "A177r8 clause 6.6.3",
	[CG_REQUEST_MORE_EPISODES]: "A177r8 clause 6.7.3",
	[CG_REQUEST_BS_CATEGORIES]: "A177r8 clause 6.8.2.3",
	[CG_REQUEST_BS_LISTS]: "A177r8 clause 6.8.3.3",
	[CG_REQUEST_BS_CONTENTS]: "A177r8 clause 6.8.4.3",
}
const requestClause = (requestType: string): string => REQUEST_CLAUSES[requestType] ?? "A177r8 clause 6.1"
const responseClause = (requestType: string): string => RESPONSE_CLAUSES[requestType] ?? "A177r8 clause 6.10.1"

export type CGRequestType = {
	value: string
	label: string
}
const supportedRequests: CGRequestType[] = [
	{ value: CG_REQUEST_SCHEDULE_TIME, label: "Schedule Info (time stamp)" },
	{ value: CG_REQUEST_SCHEDULE_NOWNEXT, label: "Schedule Info (now/next)" },
	{ value: CG_REQUEST_SCHEDULE_WINDOW, label: "Schedule Info (window)" },
	{ value: CG_REQUEST_PROGRAM, label: "Program Info" },
	{ value: CG_REQUEST_MORE_EPISODES, label: "More Episodes" },
	{ value: CG_REQUEST_BS_CATEGORIES, label: "Box Set Categories" },
	{ value: CG_REQUEST_BS_LISTS, label: "Box Set Lists" },
	{ value: CG_REQUEST_BS_CONTENTS, label: "Box Set Contents" },
]

import type { LoadedVersionInfo } from "./slr_data_versions.mts"
import type { TVARevision } from "./revisions.mts"
const CG_SchemaVersions: LoadedVersionInfo<TVARevision>[] = [
	{
		namespace: TVAschema.v2027.namespace,
		version: cgVersions.r3,
		filename: TVAschema.v2027.file,
		schema: undefined,
		status: StandardStatus.CURRENT,
	},
	{
		namespace: TVAschema.v2024.namespace,
		version: cgVersions.r2,
		filename: TVAschema.v2024.file,
		schema: undefined,
		status: StandardStatus.ETSI,
	},
	{
		namespace: TVAschema.v2023.namespace,
		version: cgVersions.r1,
		filename: TVAschema.v2023.file,
		schema: undefined,
		status: StandardStatus.OLD,
	},
	{
		namespace: TVAschema.v2019.namespace,
		version: cgVersions.r0,
		filename: TVAschema.v2019.file,
		schema: undefined,
		status: StandardStatus.OLD,
	},
]

/**
 * determine the schema version (and hence the specificaion version) in use
 *
 * @param {string} namespace  The namespace used in defining the schema
 * @returns {number} Representation of the schema version or error code if unknown
 */
export const CG_SchemaVersion = (namespace: string): TVARevision => {
	const x = CG_SchemaVersions.find((ver) => ver.namespace == namespace)
	return x ? x.version : cgVersions.unknown
}

/**
 * converts a decimal representation of a string to a number
 *
 * @param {string} str    string contining the decimal value
 * @returns {number}  the decimal representation of the string, or 0 if non-digits are included
 */
const valUnsignedInt = (str: string): number => {
	const intRegex = /[\d]+/
	const s = str.match(intRegex)
	return s && s[0] === str ? parseInt(str, 10) : 0
}

/**
 * Extract the HowRelated@href value from a RelatedMaterial element
 * @param {XmlElement} RelatedMaterial
 * @returns {string | null} the value of the HowRelated@href attribute or null is not present
 */
const getHowRelated = (RelatedMaterial: XmlElement): string | null => {
	const HR = RelatedMaterial.name == tva.e_RelatedMaterial ? RelatedMaterial.getAnyNs(tva.e_HowRelated) : null
	return HR ? HR?.attrAnyNsValueOr(tva.a_href) : null
}

/**
 * Extract the value from a <MediaLocator><MediaUri> element in a RelatedMaterial element
 * @param {XmlElement} RelatedMaterial
 * @returns {string | null} the value of <MediaUri> or null i   not present
 */
const getMediaUri = (RelatedMaterial: XmlElement): string | null => {
	const MediaLocator = RelatedMaterial.name == tva.e_RelatedMaterial ? RelatedMaterial.getAnyNs(tva.e_MediaLocator) : null
	const Uri = MediaLocator?.getAnyNs(tva.e_MediaUri)
	return Uri ? Uri.content.trim() : null
}

let CGschemasLoaded = false
function LoadCGschemas(opts: LoadOptions): void {
	if (CGschemasLoaded) return
	CGschemasLoaded = true
	// TODO: implement useURLs and async options to load from URL rather than local file
	if (opts.verbose) console.log(chalk.yellow.underline("loading content guide schemas..."))
	CG_SchemaVersions.forEach((version) => {
		if (opts.verbose) process.stdout.write(chalk.yellow(`..loading ${version.version} ${version.namespace} from ${version.filename} `))
		const schema = readFileSync(version.filename)
		if (schema) version.schema = XmlDocument.fromBuffer(schema, { url: schemaURL(version.filename) })
		if (opts.verbose) process.stdout.write(`${version.schema ? chalk.green("OK") : chalk.red.bold("FAIL")}\n`)
	})
}

// the endpoints a content guide document's references are built from, which come from the service list that refers to it
export type CG_Endpoints = {
	progInfo_ep?: string // ProgramInfoEndpoint
	grpInfo_ep?: string // GroupInfoEndpoint
	mEpisodes_ep?: string // MoreEpisodesEndpoint
	// the @contentType of each endpoint, which its responses are checked against (RSP002, issue #172)
	scheduleInfo_type?: string // ScheduleInfoEndpoint
	progInfo_type?: string
	grpInfo_type?: string
	mEpisodes_type?: string
}

// a timestamp filtered schedule requested during traversal: the window of the service's schedule that it is for, whose
// events are added to the service's coverage (issue #122)
export type CG_ScheduleWindow = {
	scheduleWindow?: ScheduleWindow
}

// a document requested by following the "next" pagination link of a More Episodes or Box Set response (A177 clause 6.9).
// It is traversed at the depth of the page that refers to it, so that every page of the response is validated. It applies
// only to that document: the documents it refers to are not next pages
export type CG_Pagination = {
	nextPage?: boolean
}

// the choices of a content guide validation (see ValidationRequest), and the endpoints of this document. For a document
// reached by traversal, the choices of the validation that traversed into it are used, and only the endpoints (and the
// schedule window and pagination) are its own
// the request a document is the response to (issue #162): the URL it was requested with, given by the traversal and by the
// routes for a document given by URL, and for a Box Set Contents response, the format of the request that its rules depend
// on, which is worked out from the URL by doValidateContentGuide(). Both are values of this document only
export type CG_Request = {
	documentUrl?: string
	boxSetFormat?: BoxSetFormat
}

export type CG_Validator_Options = ValidationOptions & CG_Endpoints & CG_ScheduleWindow & CG_Pagination & CG_Request

export default class ContentGuideCheck {
	#numRequests
	#knownLanguages
	#allowedGenres
	#allowedVideoSchemes
	#allowedAudioSchemes
	#audioPresentations
	#allowedCreditItemRoles
	#allowedRatings
	#knownCountries
	#accessibilityPurposes
	#audioPurposes
	#subtitleCarriages
	#subtitleCodings
	#subtitlePurposes
	#aitCheck?: XmlAitCheck
	supportedRequests

	constructor(opts: ValidatorOptions) {
		DefaultProperty(opts, "useURLs", false)
		DefaultProperty(opts, "async", true)
		DefaultProperty(opts, "verbose", true)

		LoadCGschemas(opts)
		LoadMarkets(opts)

		this.#numRequests = 0
		this.supportedRequests = supportedRequests

		this.#knownCountries = opts?.countries || LoadCountries(opts)
		this.#knownLanguages = opts?.languages || LoadLanguages(opts)

		if (opts.verbose) console.log(chalk.yellow.underline("CG: loading classification schemes..."))
		this.#accessibilityPurposes = opts?.accessibilities || LoadAccessibilityPurpose(opts)
		this.#allowedAudioSchemes = opts?.audiofmts || LoadAudioCodecCS(opts)
		this.#audioPresentations = opts?.audiopres || LoadAudioPresentationCS(opts)
		this.#audioPurposes = opts?.audiopurps || LoadAudioPurpose(opts)
		this.#allowedGenres = opts?.genres || LoadGenres(opts)
		this.#subtitleCarriages = opts?.stcarriage || LoadSubtitleCarriages(opts)
		this.#subtitleCodings = opts?.stcodings || LoadSubtitleCodings(opts)
		this.#subtitlePurposes = opts?.stpurposes || LoadSubtitlePurposes(opts)
		this.#allowedVideoSchemes = opts?.videofmts || LoadVideoCodecCS(opts)

		this.#allowedCreditItemRoles = opts?.credits || LoadCredits(opts)
		this.#allowedRatings = opts?.ratings || LoadRatings(opts)
		this.#aitCheck = opts?.aitcheck
	}

	stats(): StatsType {
		const res: StatsType = {}
		res.numRequests = this.#numRequests
		res.numKnownCountries = this.#knownCountries?.count()
		this.#knownLanguages.stats(res)

		res.numAccessibilityPurposes = this.#accessibilityPurposes?.count()
		res.numAllowedAudioSchemes = this.#allowedAudioSchemes?.count()
		res.numAudioPresentations = this.#audioPresentations?.count()
		res.numAudioPurporses = this.#audioPurposes?.count()
		res.numAllowedGenres = this.#allowedGenres?.count()
		res.numSubtitleCariages = this.#subtitleCarriages?.count()
		res.numSubtitleCodings = this.#subtitleCodings?.count()
		res.numSubtitlePurposes = this.#subtitlePurposes?.count()
		res.numAllowedVideoSchemes = this.#allowedVideoSchemes?.count()

		res.numCreditItemRoles = this.#allowedCreditItemRoles.count()
		res.numRatings = this.#allowedRatings.count()

		return res
	}

	/*private*/ #doSchemaVerification(TVAdoc: XmlDocument, errs: ErrorList, errCode: string, report_schema_version: boolean = true): boolean {
		let _rc = true
		const ns = (TVAdoc.root as XmlElement).documentNamespace()
		const x = CG_SchemaVersions.find((s) => s.namespace == ns)
		if (x && x.schema) {
			SchemaCheck(TVAdoc, x.schema, x.filename, errs, `${errCode}:${CG_SchemaVersion(ns)}`)
			if (report_schema_version) SchemaVersionCheck(TVAdoc, x.status, errs, `${errCode}a`, newestPermitted(CG_SchemaVersion(ns)))
		} else _rc = false
		return _rc
	}

	/**
	 * check that the serviceIdRef attribute is a TAG URI and report warnings
	 *
	 * @param {XmlElement} elem     the node containing the element being checked
	 * @param {ErrorList}  errs     errors found in validaton
	 * @param {string}     errCode  error code prefix to be used in reports
	 * @returns {string} the serviceIdRef, whether it is valid of not
	 */
	/* private */ #checkTAGUri(elem: XmlElement, errs: ErrorList, errCode: string): string {
		const svcID = elem?.attrAnyNsValueOr(tva.a_serviceIDRef)
		if (svcID) {
			if (!isTAGURI(svcID))
				errs.addError({
					type: WARNING,
					code: errCode,
					key: keys.k_InvalidTag,
					message: `${tva.a_serviceIDRef.attribute(elem.name)} ${svcID.quote()} is not a TAG URI`,
					line: elem.line,
					// the service identifier that it refers to is a TAG URI, as the service list checks (SL110)
					clause: "A177r8 clause 5.2.2",
					description:
						"@serviceIDRef refers to the Service.UniqueIdentifier or Service.ContentGuideServiceRef of a service, whose identifier should be a tag: URI according to IETF RFC 4151.",
				})
			return svcID
		}
		return ""
	}

	/**
	 * validate the <Synopsis> elements
	 *
	 * @param {XmlElement} BasicDescription    the element whose children should be checked
	 * @param {string[]}   requiredLengths     @length attributes that are required to be present
	 * @param {string[]}   optionalLengths     @length attributes that can optionally be present
	 * @param {ErrorList}  errs                errors found in validaton
	 * @param {string}     errCode             error code prefix to be used in reports
	 * @param {string}     clause              the clause and table of the BasicDescription of this response (issue #273)
	 */
	/* private */ #ValidateSynopsis(
		BasicDescription: XmlElement,
		requiredLengths: string[],
		optionalLengths: string[],
		errs: ErrorList,
		errCode: string,
		clause: string = "A177r8 clause 6.10.5"
	): void {
		if (!parameterCheck("ValidateSynopsis", BasicDescription, tva.e_BasicDescription, errs, "SY000")) return

		let hasShort: boolean = false,
			hasMedium: boolean = false,
			hasLong: boolean = false
		const shortLangs = new Set<string>(),
			mediumLangs = new Set<string>(),
			longLangs = new Set<string>()

		BasicDescription.forEachNamedChildElement(tva.e_Synopsis, (Synopsis) => {
			checkAttributes(Synopsis, [tva.a_length], [tva.a_lang], tvaEA.Synopsis, errs, `${errCode}-1`)

			const synopsisLang = GetNodeLanguage(Synopsis, false, errs, `${errCode}-2`)
			const synopsisLength = Synopsis.attrAnyNsValueOr(tva.a_length)

			if (synopsisLength) {
				if (requiredLengths.includes(synopsisLength) || optionalLengths.includes(synopsisLength)) {
					const _len = unEntity(Synopsis.content).length
					switch (synopsisLength) {
						case tva.SYNOPSIS_SHORT_LABEL:
							if (_len > tva.SYNOPSIS_SHORT_LENGTH)
								errs.addError({
									code: `${errCode}-11`,
									clause,
									description: `A short synopsis shall not exceed ${tva.SYNOPSIS_SHORT_LENGTH} characters.`,
									message: synopsisLengthError(tva.SYNOPSIS_SHORT_LABEL, tva.SYNOPSIS_SHORT_LENGTH, _len),
									fragment: Synopsis,
									key: keys.k_LengthError,
								})
							hasShort = true
							break
						case tva.SYNOPSIS_MEDIUM_LABEL:
							if (_len > tva.SYNOPSIS_MEDIUM_LENGTH)
								errs.addError({
									code: `${errCode}-12`,
									clause,
									description: `A medium synopsis shall not exceed ${tva.SYNOPSIS_MEDIUM_LENGTH} characters.`,
									message: synopsisLengthError(tva.SYNOPSIS_MEDIUM_LABEL, tva.SYNOPSIS_MEDIUM_LENGTH, _len),
									fragment: Synopsis,
									key: keys.k_LengthError,
								})
							hasMedium = true
							break
						case tva.SYNOPSIS_LONG_LABEL:
							if (_len > tva.SYNOPSIS_LONG_LENGTH)
								errs.addError({
									code: `${errCode}-13`,
									clause,
									description: `A long synopsis shall not exceed ${tva.SYNOPSIS_LONG_LENGTH} characters.`,
									message: synopsisLengthError(tva.SYNOPSIS_LONG_LABEL, tva.SYNOPSIS_LONG_LENGTH, _len),
									fragment: Synopsis,
									key: keys.k_LengthError,
								})
							hasLong = true
							break
					}
				} else
					errs.addError({
						code: `${errCode}-14`,
						clause,
						description: "The tables of clause 6.10.5 give the Synopsis @length values of each response.",
						message: `${tva.a_length.attribute()}=${synopsisLength.quote()} is not permitted for this request type`,
						fragment: Synopsis,
						key: "unexpected length",
					})
			}

			if (synopsisLang && synopsisLength) {
				switch (synopsisLength) {
					case tva.SYNOPSIS_SHORT_LABEL:
						if (DuplicatedValue(shortLangs, synopsisLang))
							errs.addError({
								code: `${errCode}-16`,
								clause,
								description: "A Synopsis is given once for each @length and language.",
								message: singleLengthLangError(synopsisLength, synopsisLang),
								fragment: Synopsis,
								key: keys.k_DuplicatedSynopsisLength,
							})
						break
					case tva.SYNOPSIS_MEDIUM_LABEL:
						if (DuplicatedValue(mediumLangs, synopsisLang))
							errs.addError({
								code: `${errCode}-17`,
								clause,
								description: "A Synopsis is given once for each @length and language.",
								message: singleLengthLangError(synopsisLength, synopsisLang),
								fragment: Synopsis,
								key: keys.k_DuplicatedSynopsisLength,
							})
						break
					case tva.SYNOPSIS_LONG_LABEL:
						if (DuplicatedValue(longLangs, synopsisLang))
							errs.addError({
								code: `${errCode}-18`,
								clause,
								description: "A Synopsis is given once for each @length and language.",
								message: singleLengthLangError(synopsisLength, synopsisLang),
								fragment: Synopsis,
								key: keys.k_DuplicatedSynopsisLength,
							})
						break
				}
			}
		})

		if (requiredLengths.includes(tva.SYNOPSIS_SHORT_LABEL) && !hasShort)
			errs.addError({
				code: `${errCode}-19`,
				clause,
				description: "The tables of clause 6.10.5 give the Synopsis @length values that are mandatory in each response.",
				message: requiredSynopsisError(tva.SYNOPSIS_SHORT_LABEL),
				line: BasicDescription.line,
				key: keys.k_MissingSynopsisLength,
			})
		if (requiredLengths.includes(tva.SYNOPSIS_MEDIUM_LABEL) && !hasMedium)
			errs.addError({
				code: `${errCode}-20`,
				clause,
				description: "The tables of clause 6.10.5 give the Synopsis @length values that are mandatory in each response.",
				message: requiredSynopsisError(tva.SYNOPSIS_MEDIUM_LABEL),
				line: BasicDescription.line,
				key: keys.k_MissingSynopsisLength,
			})
		// no table of clause 6.10.5 makes a long synopsis mandatory in A177r8, but a later revision might (issue #282)
		if (requiredLengths.includes(tva.SYNOPSIS_LONG_LABEL) && !hasLong)
			errs.addError({
				code: `${errCode}-21`,
				clause,
				description: "The tables of clause 6.10.5 give the Synopsis @length values that are mandatory in each response.",
				message: requiredSynopsisError(tva.SYNOPSIS_LONG_LABEL),
				line: BasicDescription.line,
				key: keys.k_MissingSynopsisLength,
			})
	}

	/**
	 * validate the <Keyword> elements specified
	 *
	 * @param {XmlElement} BasicDescription  the element whose children should be checked
	 * @param {number}     minKeywords       the minimum number of keywords
	 * @param {number}	   maxKeywords       the maximum number of keywords
	 * @param {ErrorList}  errs              errors found in validaton
	 * @param {string}     errCode           error code prefix to be used in reports
	 * @param {string}     clause              the clause and table of the BasicDescription of this response (issue #273)
	 */
	/* private */ #ValidateKeyword(
		BasicDescription: XmlElement,
		minKeywords: number,
		maxKeywords: number,
		errs: ErrorList,
		errCode: string,
		clause: string = "A177r8 clause 6.10.5"
	): void {
		if (!parameterCheck("ValidateKeyword", BasicDescription, tva.e_BasicDescription, errs, "KW000")) return

		const counts: Record<string, XmlElement[]> = {}
		BasicDescription.forEachNamedChildElement(tva.e_Keyword, (Keyword) => {
			checkAttributes(Keyword, [], [tva.a_lang, tva.a_type], tvaEA.Keyword, errs, `${errCode}-1`)

			const keywordType: string = Keyword.attrAnyNsValueOr(tva.a_type, tva.DEFAULT_KEYWORD_TYPE)!
			const keywordLang = GetNodeLanguage(Keyword, false, errs, `${errCode}-2`)

			if (counts[keywordLang] === undefined) counts[keywordLang] = [Keyword]
			else counts[keywordLang].push(Keyword)

			if (keywordType != tva.KEYWORD_TYPE_MAIN && keywordType != tva.KEYWORD_TYPE_OTHER)
				errs.addError({
					code: `${errCode}-11`,
					clause,
					description: "The @type attribute on the Keyword element shall carry the value of main unless it is an editorial label, in which case a value of other shall be carried.",
					key: keys.k_InvalidKeywordType,
					message: `${tva.a_type.attribute()}=${keywordType.quote()} not permitted for ${tva.e_Keyword.elementize()}`,
					fragment: Keyword,
				})
			if (unEntity(Keyword.content).length > dvbi.MAX_KEYWORD_LENGTH)
				errs.addError({
					code: `${errCode}-12`,
					clause,
					description: `The character length of any Keyword shall not exceed ${dvbi.MAX_KEYWORD_LENGTH} characters.`,
					message: `length of ${tva.e_Keyword.elementize()} is greater than ${dvbi.MAX_KEYWORD_LENGTH}`,
					fragment: Keyword,
					key: keys.k_InvalidKeywordType,
				})
		})

		for (const i in counts) {
			if (counts[i].length != 0 && counts[i].length > maxKeywords)
				errs.addError({
					code: `${errCode}-13`,
					clause,
					description: "The tables of clause 6.10.5 give the maximum number of Keyword elements of each response, such as 20.",
					key: "excess keywords",
					message: `More than ${maxKeywords} ${tva.e_Keyword.elementize()} element${maxKeywords > 1 ? "s" : ""} specified${
						i == DEFAULT_LANGUAGE ? "" : ` for language ${i.quote()}`
					}`,
					multiElementError: counts[i],
				})
			// every table of clause 6.10.5 gives a minimum of 0 keywords in A177r8, but a later revision might not (issue #282)
			if (counts[i].length != 0 && counts[i].length < minKeywords)
				errs.addError({
					code: `${errCode}-14`,
					clause,
					description: "The tables of clause 6.10.5 give the minimum number of Keyword elements of each response.",
					key: "insufficient keywords",
					message: `Less than ${minKeywords} ${tva.e_Keyword.elementize()} element${minKeywords > 1 ? "s" : ""} specified${
						i == DEFAULT_LANGUAGE ? "" : ` for language ${i.quote()}`
					}`,
					multiElementError: counts[i],
				})
		}
	}

	/**
	 * validate the <Genre> elements specified
	 *
	 * @param {XmlElement} BasicDescription  the element whose children should be checked
	 * @param {ErrorList}  errs              errors found in validaton
	 * @param {string}     errCode           error code prefix to be used in reports
	 * @param {string}     clause              the clause and table of the BasicDescription of this response (issue #273)
	 */
	/* private */ #ValidateGenre(BasicDescription: XmlElement, errs: ErrorList, errCode: string, clause: string = "A177r8 clause 6.10.5"): void {
		if (!parameterCheck("ValidateGenre", BasicDescription, tva.e_BasicDescription, errs, "GE000")) return

		BasicDescription.forEachNamedChildElement(tva.e_Genre, (Genre) => {
			const genreType = Genre.attrAnyNsValueOr(tva.a_type, tva.DEFAULT_GENRE_TYPE)!
			if (genreType != tva.GENRE_TYPE_MAIN)
				errs.addError({
					code: `${errCode}-1`,
					key: "disallowed genre type",
					message: `${tva.a_type.attribute(tva.e_Genre)}=${genreType.quote()} not permitted for ${tva.e_Genre.elementize()}`,
					fragment: Genre,
					clause,
					description: `${tva.a_type.attribute(tva.e_Genre)} must be ${tva.GENRE_TYPE_MAIN.quote()}, semantic definitions of ${tva.e_Genre.elementize()}`,
				})

			const genreValue = Genre.attrAnyNsValueOr(tva.a_href)
			if (genreValue && !this.#allowedGenres.has(genreValue))
				errs.addError({
					code: `${errCode}-2`,
					key: "invalid genre",
					message: `invalid ${tva.a_href.attribute()} value ${genreValue.quote()} for ${tva.e_Genre.elementize()}`,
					fragment: Genre,
					clause,
					description: `The value of ${tva.a_href.attribute(tva.e_Genre)} must be as specified in the semantic definitions of ${tva.e_Genre.elementize()}`,
				})
		})
	}

	/**
	 * validate the <ParentalGuidance> elements specified.
	 *
	 * @param {XmlElement} BasicDescription  the element whose children should be checked
	 * @param {ErrorList}  errs              errors found in validaton
	 * @param {string}     errCode           error code prefix to be used in reports
	 */
	/* private */ #ValidateParentalGuidance(BasicDescription: XmlElement, errs: ErrorList, errCode: string): void {
		if (!parameterCheck("ValidateParentalGuidance", BasicDescription, tva.e_BasicDescription, errs, "PG000")) return

		type CountryRatingType = {
			country: string
			pgCount: number
			MinimumAge?: XmlElement
			ParentalRating?: XmlElement
		}
		const UNSPECIFIED_COUNTRY = "*!*"
		const foundCountries: CountryRatingType[] = []

		const CheckExploratoryTextLangs = (elementLocation: string, node: XmlElement, errs: ErrorList, errCode: string) => {
			const elementLanguages = new Set<string>()
			node.forEachNamedChildElement(tva.e_ExplanatoryText, (child) => {
				const length = child.attrAnyNsValueOr(tva.a_length, "long")!
				const lang = mlLanguage(child)
				const hash = `length=${length}/lang=${lang}`
				if (DuplicatedValue(elementLanguages, hash))
					errs.addError({
						code: `${errCode}-2`,
						message: `${lang == NO_DOCUMENT_LANGUAGE ? "default language" : `xml:lang=${lang.quote()}`} with length=${length.quote()} already specifed for ${child.name.elementize()} in ${elementLocation}`,
						fragment: child,
						key: "duplicate @xml:lang/length",
						clause: "A177r8 clause 6.10.15, table 61",
						description: "otherwise optional {0..1} per language.",
					})

				if (child.content.length == 0)
					errs.addError({
						code: `${errCode}-3`,
						clause: "A177r8 clause 6.10.15, table 61",
						description: "ExplanatoryText gives the reason for the parental rating, as its text.",
						message: `value must be specified for ${child.parent?.name.elementize()}${child.name.elementize()}`,
						fragment: child,
						key: "empty value",
					})

				// if lang is specified, validate the format and value of the attribute against BCP47 (RFC 5646)
				if (child.attrAnyNs(tva.a_lang) && lang != NO_DOCUMENT_LANGUAGE) checkLanguage(lang, child, errs, `${errCode}-4`)
			})
		}

		BasicDescription.forEachNamedChildElement(tva.e_ParentalGuidance, (ParentalGuidance) => {
			let pgCountries = UNSPECIFIED_COUNTRY
			if (ParentalGuidance.hasChild(tva.e_CountryCodes)) pgCountries = ParentalGuidance.getAnyNs(tva.e_CountryCodes)!.content

			const pgCountriesList = pgCountries.split(",")
			pgCountriesList.forEach((pgCountry: string) => {
				let thisCountry = foundCountries.find((c) => c.country == pgCountry)
				if (!thisCountry) {
					thisCountry = { country: pgCountry, pgCount: 0 }
					foundCountries.push(thisCountry)
				}

				if (pgCountry != UNSPECIFIED_COUNTRY && !this.#knownCountries.isISO3166code(pgCountry))
					errs.addError({
						code: `${errCode}-5`,
						clause: "A177r8 clause 6.10.15, table 61",
						description:
							"The country to which a parental rating applies is given by an ISO 3166 country code. When no country is defined, the rating shall apply irrespective of the country.",
						key: keys.k_ParentalGuidance,
						message: `invalid country code (${pgCountry}) specified`,
						fragment: ParentalGuidance.getAnyNs(tva.e_CountryCodes)!,
					})

				// first <ParentalGuidance> element must contain an <mpeg7:MinimumAge> element
				ParentalGuidance.forEachChildElement((pgChild) => {
					switch (pgChild.name) {
						case tva.e_MinimumAge:
							checkAttributes(pgChild, [], [], tvaEA.MinimumAge, errs, `${errCode}-10`)
							if (thisCountry.MinimumAge) {
								// only one minimum age value is permitted per country
								errs.addError({
									code: `${errCode}-11`,
									clause: "A177r8 clause 6.10.15, table 61",
									description:
										"mpeg7:MinimumAge indicates the minimum age required by the parental rating attributed to the content, in a country or, when no country is defined, irrespective of the country: so one minimum age applies in each.",
									key: keys.k_ParentalGuidance,
									message: `only a single ${tva.e_ParentalGuidance.elementize()} containing ${tva.e_MinimumAge.elementize()} can be specified per country ${
										pgCountry == UNSPECIFIED_COUNTRY ? "" : `(${pgCountry})`
									}`,
									fragment: pgChild,
								})
							}
							thisCountry.MinimumAge = pgChild
							// eslint-disable-next-line no-case-declarations
							const age = parseInt(pgChild.content)
							if ((age < 4 || age > 18) && age != 255)
								errs.addError({
									code: `${errCode}-12`,
									clause: "A177r8 clause 6.10.15, table 61",
									description:
										"To align with the parental_rating_descriptor of ETSI EN 300 468, the minimum age shall be in the range 4 to 18. In markets where age-based ratings are not used, the minimum age shall be set to a value of 255.",
									key: keys.k_ParentalGuidance,
									message: `value of ${tva.e_MinimumAge.elementize()} must be between 4 and 18 (to align with parental_rating_descriptor) or be 255`,
									fragment: pgChild,
								})
							break
						case tva.e_ParentalRating:
							checkAttributes(pgChild, [tva.a_href], [], tvaEA.ParentalRating, errs, `${errCode}-20`)
							if (thisCountry.ParentalRating) {
								// only one parental rating value is permitted per country
								errs.addError({
									code: `${errCode}-21`,
									clause: "A177r8 clause 6.10.15, table 61",
									description:
										"mpeg7:ParentalRating indicates the classification-based parental rating attributed to the content, in a country or, when no country is defined, irrespective of the country: so one rating applies in each.",
									key: keys.k_ParentalGuidance,
									message: `only a single ${tva.e_ParentalGuidance.elementize()} containing ${tva.e_ParentalRating.elementize()} can be specified per country ${
										pgCountry == UNSPECIFIED_COUNTRY ? "" : `(${pgCountry})`
									}`,
									fragment: pgChild,
								})
							}
							// eslint-disable-next-line no-case-declarations
							const rating = pgChild.attrAnyNsValueOr(tva.a_href)
							if (rating) {
								if (this.#allowedRatings.hasScheme(rating)) {
									if (!this.#allowedRatings.has(rating))
										errs.addError({
											code: `${errCode}-22`,
											clause: "A177r8 clause 6.10.15, table 61",
											description: "mpeg7:ParentalRating is a term of a content rating classification scheme, such as the ContentRatingCS or the DTGContentWarningCS.",
											key: keys.k_ParentalGuidance,
											fragment: pgChild,
											message: `invalid rating term ${rating.quote()}`,
										})
								} else
									errs.addError({
										type: WARNING,
										code: `${errCode}-23`,
										clause: "A177r8 clause 6.10.15, table 61",
										description: "mpeg7:ParentalRating is a term of a content rating classification scheme: the DVB-I client may not know one that is not of DVB or TV-Anytime.",
										key: keys.k_ParentalGuidance,
										message: "foreign (non DVB or TVA) parental rating scheme used",
										fragment: pgChild,
									})
								if (rating.startsWith(dvbi.DTG_CONTENT_WARNING_CS_SCHEME)) {
									// <ExplanatoryText> is required for DTG Content Warning CS
									if (!ParentalGuidance.hasChild(tva.e_ExplanatoryText))
										errs.addError({
											code: `${errCode}-24`,
											clause: "A177r8 clause 6.10.15, table 61",
											description: "ExplanatoryText is mandatory if the DTGContentWarningCS is used.",
											key: keys.k_ParentalGuidance,
											message: `${tva.e_ExplanatoryText.elementize()} is required for DTGContentWarningCS`,
											fragment: ParentalGuidance,
										})
								}
							}
							thisCountry.ParentalRating = pgChild
							break
						case tva.e_ExplanatoryText:
							checkAttributes(pgChild, [tva.a_length], [tva.a_lang], tvaEA.ExplanatoryText, errs, `${errCode}-30`)
							// eslint-disable-next-line no-case-declarations
							const lengthAttr = pgChild.attrAnyNsValueOr(tva.a_length)
							if (lengthAttr && lengthAttr != tva.v_lengthLong)
								errs.addError({
									code: `${errCode}-31`,
									clause: "A177r8 clause 6.10.15, table 61",
									description: "There shall only be one ExplanatoryText element, and a @length attribute shall be provided which will have the value long.",
									message: `${tva.a_length.attribute()}=${lengthAttr.quote()} is not allowed for ${tva.e_ExplanatoryText.elementize()}`,
									fragment: pgChild,
									key: keys.k_LengthError,
								})
							if (unEntity(pgChild.content).length > dvbi.MAX_EXPLANATORY_TEXT_LENGTH)
								errs.addError({
									code: `${errCode}-32`,
									clause: "A177r8 clause 6.10.15, table 61",
									description: `The length of ExplanatoryText shall not exceed ${dvbi.MAX_EXPLANATORY_TEXT_LENGTH} characters.`,
									message: `length of ${tva.e_ExplanatoryText.elementize()} cannot exceed ${dvbi.MAX_EXPLANATORY_TEXT_LENGTH} characters`,
									fragment: pgChild,
									key: keys.k_LengthError,
								})
							break
					}
				})
				CheckExploratoryTextLangs(`${BasicDescription.name}.${tva.e_ParentalGuidance}`, ParentalGuidance, errs, `${errCode}-50`)
			})
		})

		// now check that for each country, there is a MinimumAge element specified
		foundCountries.forEach((pgCountry: CountryRatingType) => {
			if (pgCountry.ParentalRating && !pgCountry.MinimumAge)
				errs.addError({
					code: `${errCode}-60`,
					key: keys.k_ParentalGuidance,
					message: `a ${tva.e_ParentalGuidance.elementize()} element contining ${tva.e_MinimumAge.elementize()} is not specified for ${
						pgCountry.country == UNSPECIFIED_COUNTRY ? "default country" : pgCountry.country
					}`,
					fragment: pgCountry.ParentalRating,
					description: "Mandatory for the first ParentalGuidance element defined",
					clause: "A177r8 clause 6.10.15, table 61",
				})
		})
	}

	/**
	 * validate the <CreditsList> elements specified
	 *
	 * @param {XmlElement} BasicDescription   the element whose children should be checked
	 * @param {ErrorList}  errs               errors found in validaton
	 * @param {string}     errCode            error code prefix to be used in reports
	 */
	/* private */ #ValidateCreditsList(BasicDescription: XmlElement, errs: ErrorList, errCode: string): void {
		if (!parameterCheck("ValidateCreditsList", BasicDescription, tva.e_BasicDescription, errs, "CL000")) return

		/**
		 * validate a name (either PersonName of Character) to ensure a single GivenName is present with a single optional FamilyName
		 *
		 * @param {XmlElement} elem      the element whose children should be checked
		 * @param {ErrorList}  errs      errors found in validaton
		 * @param {string}     errCode   error code prefix to be used in reports
		 */
		function ValidateName(elem: XmlElement, errs: ErrorList, errCode: string) {
			if (!parameterCheck("ValidateName", elem, [tva.e_PersonName, tva.e_Character], errs, "VN000")) return

			const checkNamePart = (elem: XmlElement, errs: ErrorList, errCode: string) => {
				if (unEntity(elem.content).length > dvbi.MAX_NAME_PART_LENGTH)
					errs.addError({
						code: errCode,
						clause: "A177r8 clause 6.10.14, table 60",
						description: `The length of the text of each part of a name shall not exceed ${dvbi.MAX_NAME_PART_LENGTH} characters.`,
						fragment: elem,
						message: `${elem.name.elementize()} in ${elem.parent?.name.elementize()} is longer than ${dvbi.MAX_NAME_PART_LENGTH} characters`,
						key: keys.k_LengthError,
					})
			}

			const familyNameCount: XmlElement[] = []
			let givenNameCount = 0

			elem.forEachChildElement((child) => {
				switch (child.name) {
					case tva.e_GivenName:
						givenNameCount++
						checkNamePart(child, errs, `${errCode}-2`)
						break
					case tva.e_FamilyName:
						familyNameCount.push(child)
						checkNamePart(child, errs, `${errCode}-3`)
						break
				}
			})

			if (givenNameCount == 0)
				errs.addError({
					code: `${errCode}-4`,
					clause: "A177r8 clause 6.10.14, table 60",
					description: "GivenName is mandatory when PersonName or Character is present: it is the name used to address the person or character, typically the first name.",
					message: `${tva.e_GivenName.elementize()} is mandatory in ${elem.name.elementize()}`,
					line: elem.line,
					key: "missing element",
				})
			if (familyNameCount.length > 1)
				errs.addError({
					code: `${errCode}-5`,
					clause: "A177r8 clause 6.10.14, table 60",
					description: "FamilyName is the name of the family of the person or character, which is given at most once.",
					message: `only a single ${tva.e_FamilyName.elementize()} is permitted in ${elem.name.elementize()}`,
					multiElementError: familyNameCount,
					key: "multiple element",
				})
		}

		const CreditsList = BasicDescription.getAnyNs(tva.e_CreditsList)
		if (CreditsList) {
			let numCreditsItems = 0
			CreditsList.forEachNamedChildElement(tva.e_CreditsItem, (CreditsItem) => {
				numCreditsItems++
				checkAttributes(CreditsItem, [tva.a_role], [], tvaEA.CreditsItem, errs, `${errCode}-1`)
				const CreditsItemRole = CreditsItem.attrAnyNsValueOr(tva.a_role)
				if (CreditsItemRole) {
					if (!this.#allowedCreditItemRoles.has(CreditsItemRole))
						errs.addError({
							code: `${errCode}-6`,
							clause: "A177r8 clause 6.10.14, table 60",
							description: "The value of CreditsItem@role shall be an item from either the RoleCS or TVARoleCS classification schemes.",
							message: `${CreditsItemRole.quote()} is not valid for ${tva.a_role.attribute(tva.e_CreditsItem)}`,
							fragment: CreditsItem,
							key: keys.k_InvalidValue,
						})
				}

				const foundPersonName: XmlElement[] = [],
					foundCharacter: XmlElement[] = [],
					foundOrganizationName: XmlElement[] = []

				checkTopElementsAndCardinality(
					CreditsItem,
					[
						{ name: tva.e_PersonName, minOccurs: 0 },
						{ name: tva.e_Character, minOccurs: 0 },
						{ name: tva.e_OrganizationName, minOccurs: 0 },
					],
					tvaEC.CreditsItem,
					false,
					errs,
					`${errCode}-10`
				)

				CreditsItem.forEachChildElement((child) => {
					switch (child.name) {
						case tva.e_PersonName:
							foundPersonName.push(child)
							// required to have a GivenName optionally have a FamilyName
							ValidateName(child, errs, `${errCode}-11`)
							checkXMLLangs(tva.e_GivenName, tva.e_PersonName, child, errs, `${errCode}-12`)
							checkXMLLangs(tva.e_FamilyName, tva.e_PersonName, child, errs, `${errCode}-13`)
							break
						case tva.e_Character:
							foundCharacter.push(child)
							// required to have a GivenName optionally have a FamilyName
							ValidateName(child, errs, `${errCode}-21`)
							checkXMLLangs(tva.e_GivenName, tva.e_Character, child, errs, `${errCode}-22`)
							checkXMLLangs(tva.e_FamilyName, tva.e_Character, child, errs, `${errCode}-23`)
							break
						case tva.e_OrganizationName:
							foundOrganizationName.push(child)
							if (unEntity(child.content).length > dvbi.MAX_ORGANIZATION_NAME_LENGTH)
								errs.addError({
									code: `${errCode}-31`,
									clause: "A177r8 clause 6.10.14, table 60",
									description: `The length of the text of OrganizationName shall not exceed ${dvbi.MAX_ORGANIZATION_NAME_LENGTH} characters.`,
									message: `length of ${tva.e_OrganizationName.elementize()} in ${tva.e_CreditsItem.elementize()} exceeds ${dvbi.MAX_ORGANIZATION_NAME_LENGTH} characters`,
									fragment: child,
									key: keys.k_LengthError,
								})
							break
					}
				})
				const singleElementError = (elementName: string, parentElementName: string) => `only a single ${elementName.elementize()} is permitted in ${parentElementName.elementize()}`
				checkXMLLangs(tva.e_OrganizationName, tva.e_CreditsItem, CreditsItem, errs, `${errCode}-14`)
				if (foundPersonName.length > 1)
					errs.addError({
						code: `${errCode}-51`,
						clause: "A177r8 clause 6.10.14, table 60",
						description: "CreditsItem elements shall be specified in one of the following ways: PersonName, PersonName and Character, or OrganizationName.",
						message: singleElementError(tva.e_PersonName, tva.e_CreditsItem),
						multiElementError: foundPersonName,
						key: keys.k_InvalidElement,
					})
				if (foundCharacter.length > 1)
					errs.addError({
						code: `${errCode}-52`,
						clause: "A177r8 clause 6.10.14, table 60",
						description: "CreditsItem elements shall be specified in one of the following ways: PersonName, PersonName and Character, or OrganizationName.",
						message: singleElementError(tva.e_Character, tva.e_CreditsItem),
						multiElementError: foundCharacter,
						key: keys.k_InvalidElement,
					})
				if (foundOrganizationName.length > 1)
					errs.addError({
						code: `${errCode}-53`,
						clause: "A177r8 clause 6.10.14, table 60",
						description: "CreditsItem elements shall be specified in one of the following ways: PersonName, PersonName and Character, or OrganizationName.",
						message: singleElementError(tva.e_OrganizationName, tva.e_CreditsItem),
						multiElementError: foundOrganizationName,
						key: keys.k_InvalidElement,
					})
				if (foundCharacter.length > 0 && foundPersonName.length == 0)
					errs.addError({
						code: `${errCode}-54`,
						clause: "A177r8 clause 6.10.14, table 60",
						description: "Character shall only be supplied if PersonName is also present.",
						message: `${tva.e_Character.elementize()} in ${tva.e_CreditsItem.elementize()} requires ${tva.e_PersonName.elementize()}`,
						line: CreditsItem.line,
						key: keys.k_InvalidElement,
					})
				if (foundOrganizationName.length > 0 && (foundPersonName.length > 0 || foundCharacter.length > 0))
					errs.addError({
						code: `${errCode}-55`,
						clause: "A177r8 clause 6.10.14, table 60",
						description: "OrganizationName shall only be supplied if PersonName is not present, and PersonName shall only be supplied if OrganizationName is not present.",
						message: `${tva.e_OrganizationName.elementize()} can only be present when ${tva.e_PersonName.elementize()} and ${tva.e_OrganizationName.elementize()} are absent in ${tva.e_CreditsItem.elementize()}`,
						line: CreditsItem.line,
						key: keys.k_InvalidElement,
					})
			})
			if (numCreditsItems > dvbi.MAX_CREDITS_ITEMS)
				errs.addError({
					code: `${errCode}-16`,
					clause: "A177r8 clause 6.10.14, table 60",
					description: `A maximum of ${dvbi.MAX_CREDITS_ITEMS} CreditsItem elements shall be present within a CreditsList element.`,
					message: `a maximum of ${dvbi.MAX_CREDITS_ITEMS} ${tva.e_CreditsItem.elementize()} elements are permitted in ${tva.e_CreditsList.elementize()}`,
					line: CreditsList.line,
					key: `excess ${tva.e_CreditsItem.elementize()}`,
				})
		}
	}

	/**
	 * validate the <RelatedMaterial> elements specified
	 *
	 * @param {XmlElement} BasicDescription  the element whose children should be checked
	 * @param {ErrorList}  errs              errors found in validaton
	 */
	/* private */ #ValidateRelatedMaterial_PromotionalStillImage(BasicDescription: XmlElement, errs: ErrorList): void {
		if (!parameterCheck("ValidateRelatedMaterial_PromotionalStillImage", BasicDescription, tva.e_BasicDescription, errs, "RMPSI000")) return

		const di = new FoundDocumentItems(false)
		BasicDescription.forEachNamedChildElement(tva.e_RelatedMaterial, (RelatedMaterial) =>
			ValidatePromotionalStillImage(RelatedMaterial, `${BasicDescription.name.elementize()} in ${BasicDescription.parent!.name.elementize()}`, di, errs, "RMPSI001")
		)
	}

	/**
	 * validate the <RelatedMaterial> elements containing pagination links
	 *
	 * @param {XmlElement} BasicDescription   the element whose children should be checked
	 * @param {string}     Location           The location of the Basic Description element
	 * @param {ErrorList}  errs               errors found in validaton
	 */
	/* private */ #ValidateRelatedMaterial_Pagination(BasicDescription: XmlElement, Location: string, errs: ErrorList): void {
		if (!parameterCheck("ValidateRelatedMaterial_Pagination", BasicDescription, tva.e_BasicDescription, errs, "VP000")) return

		function checkLinkCounts(elements: XmlElement[], label: string, errs: ErrorList, errCode: string): number {
			if (elements.length > 1) {
				errs.addError({
					code: errCode,
					clause: "A177r8 clause 6.9, table 40",
					description: "Table 40 gives the pagination links: the first, previous, next and last pages, each given once.",
					message: `more than 1 ${quote(`${label} pagination`)} link is specified`,
					multiElementError: elements,
				})
				return 1
			}
			return 0
		}

		const countPaginationFirst: XmlElement[] = [],
			countPaginationPrev: XmlElement[] = [],
			countPaginationNext: XmlElement[] = [],
			countPaginationLast: XmlElement[] = []
		BasicDescription.forEachNamedChildElement(tva.e_RelatedMaterial, (RelatedMaterial) => {
			const HowRelated = RelatedMaterial.getAnyNs(tva.e_HowRelated)
			if (!HowRelated) errs.addError(NoChildElement(tva.e_HowRelated.elementize(), RelatedMaterial, Location, "VP001", "A177r8 clause 6.9, table 40"))
			else {
				checkAttributes(HowRelated, [tva.a_href], [], tvaEA.HowRelated, errs, "VP002")
				const HowRelated_href = HowRelated.attrAnyNsValueOr(tva.a_href)
				switch (HowRelated_href) {
					case dvbi.PAGINATION_FIRST_URI:
						countPaginationFirst.push(HowRelated)
						break
					case dvbi.PAGINATION_PREV_URI:
						countPaginationPrev.push(HowRelated)
						break
					case dvbi.PAGINATION_NEXT_URI:
						countPaginationNext.push(HowRelated)
						break
					case dvbi.PAGINATION_LAST_URI:
						countPaginationLast.push(HowRelated)
						break
				}
				const MediaLocator = RelatedMaterial.getAnyNs(tva.e_MediaLocator)
				const MediaURI = MediaLocator ? MediaLocator.getAnyNs(tva.e_MediaUri) : null
				if (MediaURI) {
					if (!isHTTPURL(MediaURI.content))
						errs.addError({
							code: "VP015",
							clause: "A177r8 clause 6.9, table 40",
							description: "A DVB-I client shall only use the provided relative links, without modification, in order to traverse the results set.",
							message: `${tva.e_MediaUri.elementize()}=${MediaURI.content.quote()} is not a valid Pagination URL`,
							key: keys.k_InvalidURL,
							fragment: MediaURI,
						})
				} else
					errs.addError({
						code: "VP010",
						clause: "A177r8 clause 6.9, table 40",
						description: "The navigation links are held as RelatedMaterial elements in the GroupInformation fragment of the response, with the URL of the page in their MediaUri.",
						message: `${tva.e_MediaLocator.elementize()}${tva.e_MediaUri.elementize()} not specified for pagination link`,
						fragment: RelatedMaterial,
						key: keys.k_MissingElement,
					})
			}
		})

		const linkCountErrs =
			checkLinkCounts(countPaginationFirst, "first", errs, "VP011") +
			checkLinkCounts(countPaginationPrev, "previous", errs, "VP012") +
			checkLinkCounts(countPaginationNext, "next", errs, "VP013") +
			checkLinkCounts(countPaginationLast, "last", errs, "VP014")

		if (linkCountErrs == 0) {
			const numPaginations = countPaginationFirst.length + countPaginationPrev.length + countPaginationNext.length + countPaginationLast.length
			if (numPaginations != 0 && numPaginations != 2 && numPaginations != 4)
				errs.addError({
					code: "VP020",
					clause: "A177r8 clause 6.9, table 40",
					description:
						'Where pagination is possible, all links of table 40 are included, except that the "First" and "Previous" links shall be omitted from the first page, and the "Next" and "Last" links from the last page.',
					message: `only 0, 2 or 4 paginations links may be signalled in ${tva.e_RelatedMaterial.elementize()} elements for ${Location}`,
					multiElementError: countPaginationFirst.concat(countPaginationPrev).concat(countPaginationNext).concat(countPaginationLast),
				})
			else if (numPaginations == 2) {
				if (countPaginationPrev.length == 1 && countPaginationLast.length == 1)
					errs.addError({
						code: "VP021",
						clause: "A177r8 clause 6.9, table 40",
						description:
							'Where pagination is possible, all links of table 40 are included, except that the "First" and "Previous" links shall be omitted from the first page, and the "Next" and "Last" links from the last page.',
						message: `"previous" and "last" links cannot be specified alone`,
						multiElementError: countPaginationPrev.concat(countPaginationLast),
					})
				if (countPaginationFirst.length == 1 && countPaginationNext.length == 1)
					errs.addError({
						code: "VP022",
						clause: "A177r8 clause 6.9, table 40",
						description:
							'Where pagination is possible, all links of table 40 are included, except that the "First" and "Previous" links shall be omitted from the first page, and the "Next" and "Last" links from the last page.',
						message: `"first" and "next" links cannot be specified alone`,
						multiElementError: countPaginationFirst.concat(countPaginationNext),
					})
			}
		}
	}

	/**
	 * validate the <RelatedMaterial> elements in  More Episodes response
	 *
	 * @param {XmlElement} BasicDescription   the element whose children should be checked
	 * @param {ErrorList}  errs               errors found in validaton
	 */
	/* private */ #ValidateRelatedMaterial_MoreEpisodes(BasicDescription: XmlElement, errs: ErrorList): void {
		if (!parameterCheck("ValidateRelatedMaterial_MoreEpisodes", BasicDescription, tva.e_BasicDescription, errs, "RMME000")) return
		const di = new FoundDocumentItems(false)

		switch (BasicDescription.parent!.name) {
			case tva.e_ProgramInformation:
				BasicDescription.forEachNamedChildElement(tva.e_RelatedMaterial, (RelatedMaterial) => ValidatePromotionalStillImage(RelatedMaterial, "More Episodes", di, errs, "RMME001"))
				break
			case tva.e_GroupInformation:
				this.#ValidateRelatedMaterial_Pagination(BasicDescription, "More Episodes", errs)
				break
		}
	}

	/** TemplateAITPromotional Still Image
	 *
	 * @param {XmlElement} RelatedMaterial  the <RelatedMaterial> element (a libxmls ojbect tree) to be checked
	 * @param {string}     Location         the printable name used to indicate the location of the <RelatedMaterial> element being checked. used for error reporting
	 * @param {ErrorList}  errs             the class where errors and warnings relating to the serivce list processing are stored
	 */
	/* private */ #ValidateTemplateAIT(RelatedMaterial: XmlElement, Location: string, errs: ErrorList): void {
		if (!parameterCheck("ValidateTemplateAIT", RelatedMaterial, tva.e_RelatedMaterial, errs, "TA000")) return

		let HowRelated: XmlElement | undefined = undefined
		const MediaLocator: XmlElement[] = []

		RelatedMaterial.forEachChildElement((child) => {
			switch (child.name) {
				case tva.e_HowRelated:
					HowRelated = child
					break
				case tva.e_MediaLocator:
					MediaLocator.push(child)
					break
			}
		})

		if (HowRelated == undefined) {
			errs.addError(NoChildElement(tva.e_HowRelated.elementize(), RelatedMaterial, Location, "TA001", "A177r8 clause 6.10.5.6, table 46"))
			return
		}

		checkAttributes(HowRelated, [tva.a_href], [], tvaEA.HowRelated, errs, "TA002")
		const HowRelated_href = (HowRelated as XmlElement).attrAnyNsValueOr(tva.a_href)
		if (HowRelated_href) {
			if (HowRelated_href != dvbi.TEMPLATE_AIT_URI)
				errs.addError({
					code: "TA003",
					clause: "A177r8 clause 6.10.5.6, table 46",
					description: "The RelatedMaterial for the Template AIT of a Box Set has a HowRelated@href that designates a Template AIT, and determines device compatibility.",
					message: `${tva.a_href.attribute(tva.e_HowRelated)}=${HowRelated_href.quote()} does not designate a Template AIT`,
					fragment: HowRelated,
					key: "not template AIT",
				})
			else {
				if (MediaLocator.length != 0)
					MediaLocator.forEach((locator: XmlElement) => {
						let hasAuxiliaryURI = false
						locator.forEachNamedChildElement(tva.e_AuxiliaryURI, (AuxiliaryURI: XmlElement) => {
							hasAuxiliaryURI = true
							checkAttributes(
								AuxiliaryURI,
								[tva.a_contentType],
								CG_SchemaVersion(AuxiliaryURI.documentNamespace()) >= cgVersions.r3 ? [tva.a_integrity, tva.a_verificationPolicy] : [],
								tvaEA.AuxiliaryURI,
								errs,
								"TA010"
							)
							const contentType = AuxiliaryURI.attrAnyNsValueOr(tva.a_contentType)
							if (contentType && contentType != dvbi.XML_AIT_CONTENT_TYPE)
								errs.addError({
									code: "TA011",
									clause: "A177r8 clause 6.10.5.6, table 46",
									description: "The Template AIT is an XML AIT, so its @contentType is application/vnd.dvb.ait+xml.",
									message: `invalid ${tva.a_contentType.attribute()}=${contentType.quote()} specified for ${RelatedMaterial.name.elementize()}${tva.e_MediaLocator.elementize()} in ${Location}`,
									fragment: AuxiliaryURI,
									key: keys.k_InvalidValue,
								})
							checkReferencedResource(AuxiliaryURI, new FoundDocumentItems(false), errs, {
								digest: "TA021",
								policy: CG_SchemaVersion(AuxiliaryURI.documentNamespace()) >= cgVersions.r3 ? "TA022" : undefined,
							})
							if (contentType == dvbi.XML_AIT_CONTENT_TYPE) this.#validateReferencedAit(AuxiliaryURI, AIT_ROLE_TEMPLATE, errs)
						})
						if (!hasAuxiliaryURI) errs.addError(NoChildElement(tva.e_AuxiliaryURI.elementize(), locator, Location, "TA031", "A177r8 clause 6.10.5.6, table 46"))
					})
				else errs.addError(NoChildElement(tva.e_MediaLocator.elementize(), RelatedMaterial, Location, "TA041", "A177r8 clause 6.10.5.6, table 46"))
			}
		}
	}

	/**
	 * validate the <RelatedMaterial> elements specified in a Box Set List
	 *
	 * @param {XmlElement} BasicDescription   the element whose children should be checked
	 * @param {ErrorList}  errs               errors found in validaton
	 */
	/* private */ #ValidateRelatedMaterial_BoxSetList(BasicDescription: XmlElement, errs: ErrorList): void {
		if (!parameterCheck("ValidateRelatedMaterial_BoxSetList", BasicDescription, tva.e_BasicDescription, errs, "RM-BSL000")) return

		const countImage: XmlElement[] = [],
			countTemplateAIT: XmlElement[] = []
		let hasPagination = false

		BasicDescription.forEachNamedChildElement(tva.e_RelatedMaterial, (RelatedMaterial) => {
			const HowRelated = RelatedMaterial.getAnyNs(tva.e_HowRelated)
			if (!HowRelated) errs.addError(NoChildElement(tva.e_HowRelated.elementize(), RelatedMaterial, undefined, "MB009", "A177r8 clause 6.10.5.6, table 46"))
			else {
				checkAttributes(HowRelated, [tva.a_href], [], tvaEA.HowRelated, errs, "MB010")
				const hrHref = HowRelated.attrAnyNsValueOr(tva.a_href)
				switch (hrHref) {
					case null:
						break
					case dvbi.TEMPLATE_AIT_URI:
						countTemplateAIT.push(HowRelated)
						this.#ValidateTemplateAIT(RelatedMaterial, BasicDescription.name.elementize(), errs)
						break
					case dvbi.PAGINATION_FIRST_URI:
					case dvbi.PAGINATION_PREV_URI:
					case dvbi.PAGINATION_NEXT_URI:
					case dvbi.PAGINATION_LAST_URI:
						// pagination links are allowed, but checked in ValidateRelatedMaterial_Pagination()
						hasPagination = true
						break
					case tva.cs_PromotionalStillImage:
						countImage.push(HowRelated)
						ValidatePromotionalStillImage(RelatedMaterial, "Box Set List", new FoundDocumentItems(false), errs, "MB012")
						break
					default:
						errs.addError(cg_InvalidHrefValue(hrHref, HowRelated, `${tva.e_RelatedMaterial.elementize()} in Box Set List`, "MB011", "A177r8 clause 6.10.5.6, table 46"))
				}
			}
		})
		if (countTemplateAIT.length == 0)
			errs.addError({
				code: "MB021",
				clause: "A177r8 clause 6.10.5.6, table 46",
				description: "The RelatedMaterial for the Template AIT of a Box Set is mandatory in a Box Set List: it determines device compatibility.",
				message: `a ${tva.e_RelatedMaterial.elementize()} element signalling the Template XML AIT must be specified for a Box Set List`,
				multiElementError: countTemplateAIT,
			})
		if (countTemplateAIT.length > 1)
			errs.addError({
				code: "MB022",
				clause: "A177r8 clause 6.10.5.6, table 46",
				description: "The RelatedMaterial for the Template AIT of a Box Set is mandatory {1} in a Box Set List.",
				message: `only one ${tva.e_RelatedMaterial.elementize()} element signalling the Template XML AIT can be specified for a Box Set List`,
				multiElementError: countTemplateAIT,
			})
		if (countImage.length > 1)
			errs.addError({
				code: "MB023",
				clause: "A177r8 clause 6.10.5.6, table 46",
				description: "A maximum of one RelatedMaterial element identifying an image shall be specified.",
				message: `only one ${tva.e_RelatedMaterial.elementize()} element signalling the promotional still image can be specified for a Box Set List`,
				multiElementError: countImage,
			})

		if (hasPagination) this.#ValidateRelatedMaterial_Pagination(BasicDescription, "Box Set List", errs)
	}

	/**
	 * validate the <RelatedMaterial> elements specified in a Box Set Contents
	 *
	 * @param {XmlElement} BasicDescription   the element whose children should be checked
	 * @param {ErrorList}  errs               errors found in validaton
	 */
	/* private */ #ValidateRelatedMaterial_BoxSetContents(BasicDescription: XmlElement, errs: ErrorList): void {
		if (!parameterCheck("ValidateRelatedMaterial_BoxSetContents", BasicDescription, tva.e_BasicDescription, errs, "RM-BSC000")) return

		const countImage: XmlElement[] = []
		let hasPagination = false

		BasicDescription.forEachNamedChildElement(tva.e_RelatedMaterial, (RelatedMaterial) => {
			const HowRelated = RelatedMaterial.getAnyNs(tva.e_HowRelated)
			if (!HowRelated) errs.addError(NoChildElement(tva.e_HowRelated.elementize(), RelatedMaterial, undefined, "MC009", "A177r8 clause 6.10.5.6, table 46a"))
			else {
				checkAttributes(HowRelated, [tva.a_href], [], tvaEA.HowRelated, errs, "MC010")
				const hrHref = HowRelated.attrAnyNsValueOr(tva.a_href)
				switch (hrHref) {
					case null:
						break
					case dvbi.TEMPLATE_AIT_URI:
						errs.addError({
							code: "MC013",
							message: `${tva.e_RelatedMaterial.elementize()} for TemplateAIT is not allowed in Box Set Contents responses`,
							fragment: RelatedMaterial,
							key: keys.k_InvalidHRef,
							clause: "A177r8 clause 6.10.5.6, table 46a",
							description: "The RelatedMaterial for the Template AIT is given for a Box Set in a Box Set Lists response, not in a Box Set Contents response.",
						})
						break
					case dvbi.PAGINATION_FIRST_URI:
					case dvbi.PAGINATION_PREV_URI:
					case dvbi.PAGINATION_NEXT_URI:
					case dvbi.PAGINATION_LAST_URI:
						// pagination links are allowed, but checked in ValidateRelatedMaterial_Pagination()
						hasPagination = true
						break
					case tva.cs_PromotionalStillImage:
						countImage.push(HowRelated)
						ValidatePromotionalStillImage(RelatedMaterial, "Box Set Contents", new FoundDocumentItems(false), errs, "MC012")
						break
					default:
						errs.addError(cg_InvalidHrefValue(hrHref, HowRelated, `${tva.e_RelatedMaterial.elementize()} in Box Set Contents`, "MC011", "A177r8 clause 6.10.5.6, table 46a"))
				}
			}
		})
		if (countImage.length > 1)
			errs.addError({
				code: "MC023",
				clause: "A177r8 clause 6.10.5.6, table 46a",
				description: "A maximum of one RelatedMaterial element identifying an image shall be specified.",
				message: `only one ${tva.e_RelatedMaterial.elementize()} element signalling the promotional still image can be specified for a Box Set Contents`,
				multiElementError: countImage,
			})

		if (hasPagination) this.#ValidateRelatedMaterial_Pagination(BasicDescription, "Box Set Contents", errs)
	}

	/**
	 * validate the <Title> elements specified
	 *
	 * @param {XmlElement} BasicDescription  the element whose children should be checked
	 * @param {boolean}    allowSecondary    indicates if  Title with @type="secondary" is permitted
	 * @param {boolean}    TypeIsRequired    true is the @type is a required attribute in this use of <Title>
	 * @param {ErrorList}  errs              errors found in validaton
	 * @param {string}     errCode           error code prefix to be used in reports
	 * @param {string}     clause              the clause and table of the BasicDescription of this response (issue #273)
	 */
	/* private */ #ValidateTitle(
		BasicDescription: XmlElement,
		allowSecondary: boolean,
		TypeIsRequired: boolean,
		errs: ErrorList,
		errCode: string,
		clause: string = "A177r8 clause 6.10.5"
	): void {
		if (!parameterCheck("ValidateTitle", BasicDescription, tva.e_BasicDescription, errs, "VT000")) return

		type TitleInfo = {
			lang: string
			elem: XmlElement
		}
		const mainTitles: TitleInfo[] = [],
			secondaryTitles: TitleInfo[] = []
		const requiredAttributes: string[] = [],
			optionalAttributes = [tva.a_lang]

		if (TypeIsRequired) requiredAttributes.push(tva.a_type)
		else optionalAttributes.push(tva.a_type)

		BasicDescription.forEachNamedChildElement(tva.e_Title, (Title) => {
			checkAttributes(Title, requiredAttributes, optionalAttributes, tvaEA.Title, errs, `${errCode}-1`)

			const titleType = Title.attrAnyNsValueOr(tva.a_type, mpeg7.DEFAULT_TITLE_TYPE)!
			const titleLang = GetNodeLanguage(Title, false, errs, `${errCode}-2`)
			const titleStr = unEntity(Title.content)

			if (titleStr.length > dvbi.MAX_TITLE_LENGTH)
				errs.addError({
					code: `${errCode}-11`,
					clause,
					message: `${tva.e_Title.elementize()} length exceeds ${dvbi.MAX_TITLE_LENGTH} characters`,
					fragment: Title,
					description: "refer clause 6.10.5 in A177",
				})
			switch (titleType) {
				case mpeg7.TITLE_TYPE_MAIN:
					if (mainTitles.find((e) => e.lang == titleLang))
						errs.addError({
							code: `${errCode}-12`,
							clause,
							description: "The main Title is mandatory, once per language.",
							message: `only a single language (${titleLang}) is permitted for ${tva.a_type.attribute(tva.e_Title)}=${mpeg7.TITLE_TYPE_MAIN.quote()}`,
						})
					else mainTitles.push({ lang: titleLang, elem: Title })
					break
				case mpeg7.TITLE_TYPE_SECONDARY:
					if (allowSecondary) {
						if (secondaryTitles.find((e) => e.lang == titleLang))
							errs.addError({
								code: `${errCode}-13`,
								clause,
								description: "The secondary Title is optional, once per language.",
								message: `only a single language (${titleLang}) is permitted for ${tva.a_type.attribute(tva.e_Title)}=${mpeg7.TITLE_TYPE_SECONDARY.quote()}`,
							})
						else secondaryTitles.push({ lang: titleLang, elem: Title })
					} else
						errs.addError({
							code: `${errCode}-14`,
							clause,
							description: "The tables of clause 6.10.5 give the Title types of each response: the @type attribute may only carry a value of main for some.",
							message: `${tva.a_type.attribute(tva.e_Title)}=${mpeg7.TITLE_TYPE_SECONDARY.quote()} is not permitted for this ${BasicDescription.name.elementize()}`,
							fragment: Title,
						})
					break
				default:
					errs.addError({
						code: `${errCode}-15`,
						clause,
						message: `${tva.a_type.attribute()} must be ${mpeg7.TITLE_TYPE_MAIN.quote()} or ${mpeg7.TITLE_TYPE_SECONDARY.quote()} for ${tva.e_Title.elementize()}`,
						fragment: Title,
						description: "refer to the relevant subsection of clause 6.10.5 in A177",
					})
					break
			}
		})
		secondaryTitles.forEach((title: TitleInfo) => {
			if (!mainTitles.find((e) => e.lang == title.lang)) {
				const tLoc = title.lang != DEFAULT_LANGUAGE ? ` for @xml:${tva.a_lang}=${title.lang.quote()}` : ""
				errs.addError({
					code: `${errCode}-16`,
					clause,
					description: "A secondary Title is given in addition to the main Title of the same language.",
					message: `${tva.a_type.attribute()}=${mpeg7.TITLE_TYPE_SECONDARY.quote()} specified without ${tva.a_type.attribute()}=${mpeg7.TITLE_TYPE_MAIN.quote()}${tLoc}`,
					fragment: title.elem,
				})
			}
		})
	}

	/**
	 * validate the <ReleaseInformation> elements specified.
	 *
	 * @param {XmlElement} BasicDescription  the element whose children should be checked
	 * @param {ErrorList}  errs              errors found in validaton
	 * @param {string}     errCode           error code prefix to be used in reports
	 * @param {string}     clause            the clause and table of the BasicDescription of this response (issue #273)
	 */
	/* private */ #ValidateReleaseInformation(BasicDescription: XmlElement, errs: ErrorList, errCode: string, clause: string = "A177r8 clause 6.10.5"): void {
		if (!parameterCheck("ValidateReleaseInformation", BasicDescription, tva.e_BasicDescription, errs, "VRI000")) return

		const defaultLocation: string = "##default##"
		const locations = new Set<string>()
		BasicDescription.forEachNamedChildElement(tva.e_ReleaseInformation, (release) => {
			if (!release.hasChild(tva.e_ReleaseDate) && !release.hasChild(tva.e_ReleaseLocation)) {
				errs.addError({
					code: `${errCode}-11`,
					clause,
					description: "ReleaseInformation gives the date and/or location of the release of the programme.",
					type: WARNING,
					message: `${tva.e_ReleaseDate.elementize()} and/or ${tva.e_ReleaseLocation.elementize()} should be specified`,
					fragment: release,
					key: "empty element",
				})
			} else {
				const location = release.getAnyNs(tva.e_ReleaseLocation)
				const ReleaseLocation = location?.content || defaultLocation
				if (DuplicatedValue(locations, ReleaseLocation))
					errs.addError({
						code: `${errCode}-21`,
						clause,
						description: "ReleaseInformation gives the date and/or location of the release of the programme, once for each location.",
						type: WARNING,
						message:
							ReleaseLocation == defaultLocation
								? `${tva.e_ReleaseInformation} for all regions already specified.`
								: `${tva.e_ReleaseInformation} for region ${ReleaseLocation.quote()} already specified.`,
						key: "duplicate release location",
						fragment: location || undefined, // addError will use @line if @fragment is null or not specified
						line: release.line,
					})
			}
		})
	}

	/**
	 * validate the <BasicDescription> element against the profile for the given request/response type
	 *
	 * @param {XmlElement} parentElement   the element whose children should be checked
	 * @param {string}     requestType     the type of content guide request being checked
	 * @param {XmlElement | null} categoryGroup   the GroupInformation element that others must refer to through <MemberOf>
	 * @param {ErrorList}  errs            errors found in validaton
	 */
	/* private */ #ValidateBasicDescription(parentElement: XmlElement, requestType: string, categoryGroup: XmlElement | null, errs: ErrorList): void {
		if (!parameterCheck("ValidateBasicDescription", parentElement, null, errs, "BD000")) return

		const isParentGroup = categoryGroup ? parentElement.line == categoryGroup.line : null
		const clause = basicDescriptionClause(parentElement.name, requestType, isParentGroup)
		const BasicDescription = parentElement.getAnyNs(tva.e_BasicDescription)
		if (!BasicDescription) {
			// BasicDescription is mandatory in a ProgramInformation (table 41) and in the GroupInformation of each request (tables 63 to 65)
			const clause =
				parentElement.name == tva.e_ProgramInformation
					? "A177r8 clause 6.10.4, table 41"
					: requestType == CG_REQUEST_SCHEDULE_NOWNEXT
						? "A177r8 clause 6.10.17.3, table 64"
						: requestType == CG_REQUEST_MORE_EPISODES
							? "A177r8 clause 6.10.17.4, table 65"
							: "A177r8 clause 6.10.17.2, table 63"
			errs.addError(NoChildElement(tva.e_BasicDescription.elementize(), parentElement, undefined, "BD001", clause))
			return
		}

		switch (parentElement.name) {
			case tva.e_ProgramInformation:
				switch (requestType) {
					case CG_REQUEST_SCHEDULE_NOWNEXT: //6.10.5.2
					case CG_REQUEST_SCHEDULE_WINDOW:
					case CG_REQUEST_SCHEDULE_TIME:
						checkTopElementsAndCardinality(
							BasicDescription,
							[
								{ name: tva.e_Title, maxOccurs: Infinity },
								{ name: tva.e_Synopsis, maxOccurs: Infinity },
								{ name: tva.e_Genre, minOccurs: 0 },
								{ name: tva.e_ParentalGuidance, minOccurs: 0, maxOccurs: Infinity },
								{ name: tva.e_RelatedMaterial, minOccurs: 0 },
							],
							tvaEC.BasicDescription,
							false,
							errs,
							"BD010"
						)
						this.#ValidateTitle(BasicDescription, true, true, errs, "BD011", clause)
						this.#ValidateSynopsis(BasicDescription, [tva.SYNOPSIS_MEDIUM_LABEL], [tva.SYNOPSIS_SHORT_LABEL], errs, "BD012", clause)
						this.#ValidateGenre(BasicDescription, errs, "BD013", clause)
						this.#ValidateParentalGuidance(BasicDescription, errs, "BD014")
						this.#ValidateRelatedMaterial_PromotionalStillImage(BasicDescription, errs)
						break
					case CG_REQUEST_PROGRAM: // 6.10.5.3
						checkTopElementsAndCardinality(
							BasicDescription,
							[
								{ name: tva.e_Title, maxOccurs: Infinity },
								{ name: tva.e_Synopsis, maxOccurs: Infinity },
								{ name: tva.e_Keyword, minOccurs: 0, maxOccurs: Infinity },
								{ name: tva.e_Genre, minOccurs: 0 },
								{ name: tva.e_ParentalGuidance, minOccurs: 0, maxOccurs: Infinity },
								{ name: tva.e_CreditsList, minOccurs: 0 },
								{ name: tva.e_RelatedMaterial, minOccurs: 0 },
								{ name: tva.e_ReleaseInformation, minOccurs: 0, maxOccurs: Infinity },
							],
							tvaEC.BasicDescription,
							false,
							errs,
							"BD020"
						)
						this.#ValidateTitle(BasicDescription, true, true, errs, "BD021", clause)
						this.#ValidateSynopsis(BasicDescription, [tva.SYNOPSIS_MEDIUM_LABEL], [tva.SYNOPSIS_SHORT_LABEL, tva.SYNOPSIS_LONG_LABEL], errs, "BD022", clause)
						this.#ValidateKeyword(BasicDescription, 0, 20, errs, "BD023", clause)
						this.#ValidateGenre(BasicDescription, errs, "BD024", clause)
						this.#ValidateParentalGuidance(BasicDescription, errs, "BD025")
						this.#ValidateCreditsList(BasicDescription, errs, "BD026")
						this.#ValidateRelatedMaterial_PromotionalStillImage(BasicDescription, errs)
						this.#ValidateReleaseInformation(BasicDescription, errs, "BD027", clause)
						break
					case CG_REQUEST_BS_CONTENTS: // 6.10.5.4
						checkTopElementsAndCardinality(
							BasicDescription,
							[
								{ name: tva.e_Title, maxOccurs: Infinity },
								{ name: tva.e_Synopsis, minOccurs: 0, maxOccurs: Infinity },
								{ name: tva.e_ParentalGuidance, minOccurs: 0, maxOccurs: Infinity },
								{ name: tva.e_RelatedMaterial, minOccurs: 0 },
								{ name: tva.e_ReleaseInformation, minOccurs: 0, maxOccurs: Infinity },
							],
							tvaEC.BasicDescription,
							false,
							errs,
							"BD030"
						)
						this.#ValidateTitle(BasicDescription, true, true, errs, "BD031", clause)
						this.#ValidateSynopsis(BasicDescription, [], [tva.SYNOPSIS_MEDIUM_LABEL], errs, "BD032", clause)
						this.#ValidateParentalGuidance(BasicDescription, errs, "BD033")
						this.#ValidateRelatedMaterial_PromotionalStillImage(BasicDescription, errs)
						this.#ValidateRelatedMaterial_Pagination(BasicDescription, "Box Set Contents", errs)
						this.#ValidateReleaseInformation(BasicDescription, errs, "BD034", clause)
						break
					case CG_REQUEST_MORE_EPISODES: // 6.10.5.5
						checkTopElementsAndCardinality(
							BasicDescription,
							[
								{ name: tva.e_Title, maxOccurs: Infinity },
								{ name: tva.e_RelatedMaterial, minOccurs: 0 },
							],
							tvaEC.BasicDescription,
							false,
							errs,
							"BD040"
						)
						this.#ValidateTitle(BasicDescription, true, true, errs, "BD041", clause)
						this.#ValidateRelatedMaterial_MoreEpisodes(BasicDescription, errs)
						break
					default:
						errs.addError({
							type: APPLICATION,
							code: "BD050a",
							message: `ValidateBasicDescription() called with invalid requestType/element (${requestType}/${parentElement.name})`,
						})
				}
				break

			case tva.e_GroupInformation:
				switch (requestType) {
					case CG_REQUEST_SCHEDULE_NOWNEXT: //6.10.17.3 - BasicDescription for NowNext should be empty
					case CG_REQUEST_SCHEDULE_WINDOW:
					case CG_REQUEST_SCHEDULE_TIME:
						checkTopElementsAndCardinality(BasicDescription, [], tvaEC.BasicDescription, false, errs, "BD050")
						break
					case CG_REQUEST_BS_CONTENTS: // clause 6.10.5.6 table 46a (47a in earlier revisions)
						checkTopElementsAndCardinality(
							BasicDescription,
							[
								{ name: tva.e_Title, minOccurs: 0, maxOccurs: Infinity },
								{ name: tva.e_Synopsis, minOccurs: 0, maxOccurs: Infinity },
								{ name: tva.e_Keyword, minOccurs: 0, maxOccurs: Infinity },
								{ name: tva.e_RelatedMaterial, minOccurs: 0, maxOccurs: Infinity },
							],
							tvaEC.BasicDescription,
							false,
							errs,
							"BD090"
						)
						this.#ValidateTitle(BasicDescription, false, false, errs, "BD091", clause)
						// the Synopsis is optional for Box Set Contents, where it is mandatory for Box Set Lists (table 46a, issue #157)
						this.#ValidateSynopsis(BasicDescription, [], [tva.SYNOPSIS_MEDIUM_LABEL], errs, "BD092", clause)
						this.#ValidateKeyword(BasicDescription, 0, 20, errs, "BD093", clause)
						this.#ValidateRelatedMaterial_BoxSetContents(BasicDescription, errs)
						break
					case CG_REQUEST_BS_LISTS: // clause 6.10.5.6 table 47
						if (isParentGroup) checkTopElementsAndCardinality(BasicDescription, [{ name: tva.e_Title, maxOccurs: Infinity }], tvaEC.BasicDescription, false, errs, "BD061")
						else
							checkTopElementsAndCardinality(
								BasicDescription,
								[
									{ name: tva.e_Title, maxOccurs: Infinity },
									{ name: tva.e_Synopsis, maxOccurs: Infinity },
									{ name: tva.e_Keyword, minOccurs: 0, maxOccurs: Infinity },
									{ name: tva.e_RelatedMaterial, minOccurs: 0, maxOccurs: Infinity },
								],
								tvaEC.BasicDescription,
								false,
								errs,
								"BD062"
							)

						this.#ValidateTitle(BasicDescription, false, false, errs, "BD063", clause)
						if (!isParentGroup) {
							this.#ValidateSynopsis(BasicDescription, [tva.SYNOPSIS_MEDIUM_LABEL], [], errs, "BD064", clause)
							this.#ValidateKeyword(BasicDescription, 0, 20, errs, "BD065", clause)
							this.#ValidateRelatedMaterial_BoxSetList(BasicDescription, errs)
						}
						break
					case CG_REQUEST_MORE_EPISODES: // clause 6.10.5.7
						checkTopElementsAndCardinality(BasicDescription, [{ name: tva.e_RelatedMaterial, minOccurs: 0, maxOccurs: 4 }], tvaEC.BasicDescription, false, errs, "BD070")
						this.#ValidateRelatedMaterial_MoreEpisodes(BasicDescription, errs)
						break
					case CG_REQUEST_BS_CATEGORIES: // clause 6.10.5.8
						if (isParentGroup)
							checkTopElementsAndCardinality(
								BasicDescription,
								[
									{ name: tva.e_Title, maxOccurs: Infinity },
									{ name: tva.e_RelatedMaterial, minOccurs: 0, maxOccurs: 4 },
								],
								tvaEC.BasicDescription,
								false,
								errs,
								"BD080"
							)
						else
							checkTopElementsAndCardinality(
								BasicDescription,
								[
									{ name: tva.e_Title, maxOccurs: Infinity },
									{ name: tva.e_Synopsis, maxOccurs: Infinity },
									{ name: tva.e_Genre, minOccurs: 0 },
									{ name: tva.e_RelatedMaterial, minOccurs: 0 },
								],
								tvaEC.BasicDescription,
								false,
								errs,
								"BD081"
							)
						this.#ValidateTitle(BasicDescription, false, false, errs, "BD082", clause)
						if (!isParentGroup) {
							this.#ValidateSynopsis(BasicDescription, [tva.SYNOPSIS_SHORT_LABEL], [], errs, "BD083", clause)
							this.#ValidateGenre(BasicDescription, errs, "BD084", clause)
							this.#ValidateRelatedMaterial_PromotionalStillImage(BasicDescription, errs)
							this.#ValidateRelatedMaterial_Pagination(BasicDescription, "Box Set Categories", errs)
						}
						break
					default:
						errs.addError({
							type: APPLICATION,
							code: "BD100",
							message: `ValidateBasicDescription() called with invalid requestType/element (${requestType}/${parentElement.name})`,
						})
				}
				break
			default:
				errs.addError({
					type: APPLICATION,
					code: "BD003",
					message: `ValidateBasicDescription() called with invalid element (${parentElement.name})`,
				})
		}
	}

	/*private*/ #NotCRIDFormat(errs: ErrorList, error: ReportedErrorType) {
		error.description = "format of a CRID is defined in clause 8 of ETSI TS 102 822"
		errs.addError(error)
	}

	/**
	 * validate the <ProgramInformation> element against the profile for the given request/response type
	 *
	 * @param {XmlElement} ProgramInformation  the element whose children should be checked
	 * @param {CaseInsensitiveSet}   programCRIDs        array to record CRIDs for later use
	 * @param {CaseInsensitiveSet}   groupCRIDs          array of CRIDs found in the GroupInformationTable (null if not used)
	 * @param {string}     requestType         the type of content guide request being checked
	 * @param {CaseInsensitiveSet}   indexes             array of @index values from other elements in the same table - for duplicate detection
	 * @param {ErrorList}  errs                errors found in validaton
	 * @param {CG_Validator_Options}    options
	 *                      log_prefix            the first part of the logging location (or null if no logging)
	 *                      report_schema_version report the state of the schema in the error/warning list
	 *                      traverse              validate referenced DVB-I documents
	 *                      progInfo_ep           URL to the detailed program information endpoint
	 *                      grpInfo_ep            URL to the group information endpoint
	 * @returns {string | null} 	CRID of the current program, if this is it
	 */
	/* private */ #ValidateProgramInformation(
		ProgramInformation: XmlElement,
		programCRIDs: CaseInsensitiveSet,
		groupCRIDs: CaseInsensitiveSet | null,
		requestType: string,
		indexes: CaseInsensitiveSet,
		errs: ErrorList,
		options: CG_Validator_Options | undefined
	): string | null {
		if (!parameterCheck("ValidateProgramInformation", ProgramInformation, tva.e_ProgramInformation, errs, "PI000")) return null

		checkTopElementsAndCardinality(
			ProgramInformation,
			[
				{ name: tva.e_BasicDescription },
				{ name: tva.e_OtherIdentifier, minOccurs: 0, maxOccurs: Infinity },
				{ name: tva.e_MemberOf, minOccurs: 0, maxOccurs: Infinity },
				{ name: tva.e_EpisodeOf, minOccurs: 0, maxOccurs: Infinity },
			],
			tvaEC.ProgramInformation,
			false,
			errs,
			"PI001"
		)
		checkAttributes(
			ProgramInformation,
			[tva.a_programId],
			[tva.a_lang],
			[tva.a_metadataOriginIDRef, tva.a_fragmentId, tva.a_fragmentVersion, tva.a_fragmentExpirationDate],
			errs,
			"PI002"
		)

		GetNodeLanguage(ProgramInformation, false, errs, "PI010")
		let isCurrentProgram = false
		const programCRID = ProgramInformation.attrAnyNsValueOr(tva.a_programId)
		if (programCRID) {
			if (!isCRIDURI(programCRID))
				this.#NotCRIDFormat(errs, {
					code: "PI011",
					message: `${tva.a_programId.attribute(ProgramInformation.name)} is not a valid CRID (${programCRID})`,
					line: ProgramInformation.line,
				})
			if (programCRIDs.isDuplicate(programCRID))
				errs.addError({
					code: "PI012",
					clause: "A177r8 clause 6.10.4, table 41",
					description: "ProgramInformation@programId is the CRID of the programme, which identifies one programme in the response.",
					message: `${tva.a_programId.attribute(ProgramInformation.name)}=${programCRID.quote()} is already used`,
					line: ProgramInformation.line,
				})

			if (currentRequest().traverse && options?.progInfo_ep) {
				const piURL = withImageVariant(`${options?.progInfo_ep}?pid=${programCRID}`)
				const piErrs = nestedTraversal(errs, piURL, CG_REQUEST_PROGRAM, "Program Information")
				// only the type of the endpoint: a programme information document does not traverse further
				if (piErrs) this.validateContentGuide(ProgramInformation, piURL, CG_REQUEST_PROGRAM, piErrs, { progInfo_type: options?.progInfo_type })
			}

			// traverse more episodes if provided. The episodes in a More Episodes response are not themselves traversed for
			// more episodes, as each would request the same series again under a different URL
			if (currentRequest().traverse && options?.mEpisodes_ep && requestType != CG_REQUEST_MORE_EPISODES) {
				const mepURL = withImageVariant(`${options?.mEpisodes_ep}?pid=${programCRID}`)
				const mepErrs = nestedTraversal(errs, mepURL, CG_REQUEST_MORE_EPISODES, `More Episodes for ${programCRID}`)
				if (mepErrs) this.validateContentGuide(ProgramInformation, mepURL, CG_REQUEST_MORE_EPISODES, mepErrs, options)
			}
		}

		// <ProgramInformation><BasicDescription>
		this.#ValidateBasicDescription(ProgramInformation, requestType, null, errs)
		let foundCRID = null

		ProgramInformation.forEachChildElement((child) => {
			switch (child.name) {
				case tva.e_OtherIdentifier: // <ProgramInformation><OtherIdentifier>
					// A177r8 table 41 does not constrain the attributes of this <OtherIdentifier>, so all those of the MPEG-7
					// UniqueIDType (@type, @organization, @authority, @encoding) may be used. Only the <OtherIdentifier> of an
					// <InstanceDescription> (ScheduleEvent, BroadcastEvent, OnDemandProgram) restricts them: see VID052 / ID050 (issue #117)
					checkAttributes(child, [], tvaEA.OtherIdentifier, tvaEA.OtherIdentifier, errs, "PI021")
					if (requestType == CG_REQUEST_MORE_EPISODES)
						errs.addError({
							code: "PI022",
							message: `${tva.e_OtherIdentifier.elementize()} is not permitted in this request type`,
							fragment: child,
							description: `The ${tva.e_OtherIdentifier.elementize()} element shall not be present in More Episodes responses.`,
							clause: "A177r8 clause 6.10.4, table 41",
						})
					break
				case tva.e_EpisodeOf: // <ProgramInformation><EpisodeOf>
					checkAttributes(child, [tva.a_crid], [tva.a_index], tvaEA.EpisodeOf, errs, "PI031")
					// <ProgramInformation><EpisodeOf>@crid
					foundCRID = child.attrAnyNsValueOr(tva.a_crid)
					if (foundCRID) {
						if (groupCRIDs && !groupCRIDs.has(foundCRID))
							errs.addError({
								code: "PI032",
								clause: "A177r8 clause 6.10.4, table 41",
								description: "EpisodeOf@crid identifies a group described in the GroupInformationTable of the response.",
								message: `${tva.a_crid.attribute(
									`${ProgramInformation.name}.${tva.e_EpisodeOf}`
								)}=${foundCRID.quote()} is not a defined Group CRID for ${tva.e_EpisodeOf.elementize()}`,
								fragment: child,
							})
						else if (!isCRIDURI(foundCRID))
							this.#NotCRIDFormat(errs, {
								code: "PI033",
								message: `${tva.a_crid.attribute(`${ProgramInformation.name}.${tva.e_EpisodeOf}`)}=${foundCRID.quote()} is not a valid CRID`,
								fragment: child,
							})
					}
					break
				case tva.e_MemberOf: // <ProgramInformation><MemberOf>
					// eslint-disable-next-line no-case-declarations
					const child_type = child.attrAnyNsValueOr(tva.a_type),
						child_crid = child.attrAnyNsValueOr(tva.a_crid)
					if ([CG_REQUEST_SCHEDULE_NOWNEXT, CG_REQUEST_SCHEDULE_WINDOW].includes(requestType)) {
						// xsi:type is optional for Now/Next
						checkAttributes(child, [tva.a_index, tva.a_crid], [tva.a_type], tvaEA.MemberOf, errs, "PI041")
						if (child_crid && child_crid == dvbi.CRID_NOW) isCurrentProgram = true
					} else checkAttributes(child, [tva.a_type, tva.a_index, tva.a_crid], [], tvaEA.MemberOf, errs, "PI042")
					// <ProgramInformation><MemberOf>@xsi:type
					if (child_type && child_type != tva.t_MemberOfType)
						errs.addError({
							code: "PI043",
							message: `${attribute(`xsi:${tva.a_type}`)} must be ${tva.t_MemberOfType.quote()} for ${ProgramInformation.name}.${tva.e_MemberOf}`,
							fragment: child,
							description: "The @xsi:type attribute shall always be set to MemberOfType.",
							clause: "A177r8 clause 6.10.4, table 41",
						})
					// <ProgramInformation><MemberOf>@crid
					foundCRID = child_crid
					if (foundCRID) {
						if (groupCRIDs && !groupCRIDs.has(foundCRID))
							errs.addError({
								code: "PI044",
								clause: "A177r8 clause 6.10.4, table 41",
								description: "MemberOf@crid identifies a group described in the GroupInformationTable of the response.",
								message: `${tva.a_crid.attribute(
									`${ProgramInformation.name}.${tva.e_MemberOf}`
								)}=${foundCRID.quote()} is not a defined Group CRID for ${tva.e_MemberOf.elementize()}`,
								fragment: child,
							})
						else if (!isCRIDURI(foundCRID))
							this.#NotCRIDFormat(errs, {
								code: "PI045",
								message: `${tva.a_crid.attribute(`${ProgramInformation.name}.${tva.e_MemberOf}`)}=${foundCRID.quote()} is not a valid CRID`,
								fragment: child,
							})
					}
					// <ProgramInformation><MemberOf>@index
					// eslint-disable-next-line no-case-declarations
					const MO_index = child.attrAnyNsValueOr(tva.a_index)
					if (MO_index) {
						const index = valUnsignedInt(MO_index)
						const indexInCRID = `${foundCRID ? foundCRID : "noCRID"}(${index})`
						if (indexes.isDuplicate(indexInCRID))
							errs.addError({
								code: "PI046",
								clause: "A177r8 clause 6.10.4, table 41",
								description: "MemberOf@index defines the programme's position within the list defined by @crid, so two programmes do not have the same index.",
								message: `${tva.a_index.attribute(tva.e_MemberOf)}=${index} is in use by another ${ProgramInformation.name} element`,
								fragment: child,
							})
					}
					break
			}
		})

		return isCurrentProgram ? programCRID : null
	}

	/**
	 * find and validate any <ProgramInformation> elements in the <ProgramInformationTable>
	 *
	 * @param {XmlElement} ProgramDescription  the element containing the <ProgramInformationTable>
	 * @param {CaseInsensitiveSet}   programCRIDs        array to record CRIDs for later use
	 * @param {string[]}   groupCRIDs          array of CRIDs found in the GroupInformationTable (null if not used)
	 * @param {string}     requestType         the type of content guide request being checked
	 * @param {ErrorList}  errs                errors found in validaton
	 * @param {CG_Validator_Options}    options
	 *                      log_prefix            the first part of the logging location (or null if no logging)
	 *                      report_schema_version report the state of the schema in the error/warning list
	 *                      traverse              validate referenced DVB-I documents
	 *                      progInfo_ep           URL to the detailed program information endpoint
	 *                      grpInfo_ep            URL to the group information endpoint
	 * @returns {string | null} the CRID of the currently airing program (that which is a member of the "now" structural crid)
	 */
	/* private */ #CheckProgramInformation(
		ProgramDescription: XmlElement,
		programCRIDs: CaseInsensitiveSet,
		groupCRIDs: CaseInsensitiveSet | null,
		requestType: string,
		errs: ErrorList,
		options: CG_Validator_Options | undefined
	): string | null {
		if (!parameterCheck("CheckProgramInformation", ProgramDescription, tva.e_ProgramDescription, errs, "CPI000")) return null

		const ProgramInformationTable = ProgramDescription.getAnyNs(tva.e_ProgramInformationTable)
		if (!ProgramInformationTable) {
			errs.addError({
				code: "PI101",
				message: `${tva.e_ProgramInformationTable.elementize()} not specified in ${ProgramDescription.name.elementize()}`,
				line: ProgramDescription.line,
				clause: responseClause(requestType),
				description: "A Content Guide Server shall return a well-formed XML document consisting of the tables given for the request.",
			})
			return null
		}
		checkAttributes(ProgramInformationTable, [], [tva.a_lang], tvaEA.ProgramInformationTable, errs, "PI102")
		GetNodeLanguage(ProgramInformationTable, false, errs, "PI103")

		let currentProgramCRID = null
		const indexes: CaseInsensitiveSet = new CaseInsensitiveSet()
		ProgramInformationTable.forEachNamedChildElement(tva.e_ProgramInformation, (ProgramInformation) => {
			const t = this.#ValidateProgramInformation(ProgramInformation, programCRIDs, groupCRIDs, requestType, indexes, errs, options)
			if (t) currentProgramCRID = t
		})
		return currentProgramCRID
	}

	/**
	 * validate the <GroupInformation> element for Box Set related requests
	 *
	 * @param {XmlElement}  GroupInformation   the element whose children should be checked
	 * @param {string}      requestType        the type of content guide request being checked
	 * @param {XmlElement | null}  categoryGroup      the GroupInformationElement that others must refer to through <MemberOf>
	 * @param {Set<number> | null} indexes            an accumulation of the @index values found
	 * @param {CaseInsensitiveSet | null}    groupsFound        groupId values found (null if not needed)
	 * @param {ErrorList}   errs               errors found in validaton
	 * @param {CG_Validator_Options}    options
	 *                      log_prefix            the first part of the logging location (or null if no logging)
	 *                      report_schema_version report the state of the schema in the error/warning list
	 *                      traverse              validate referenced DVB-I documents
	 *                      progInfo_ep           URL to the detailed program information endpoint
	 *                      grpInfo_ep            URL to the group information endpoint
	 */
	/* private */ #ValidateGroupInformationBoxSets(
		GroupInformation: XmlElement,
		requestType: string,
		categoryGroup: XmlElement | null,
		indexes: Set<number> | null,
		groupsFound: CaseInsensitiveSet | null,
		errs: ErrorList,
		options: CG_Validator_Options | undefined
	): void {
		if (!parameterCheck("ValidateGroupInformationBoxSets", GroupInformation, tva.e_GroupInformation, errs, "GIB000")) return

		const isParentGroup = GroupInformation.line == categoryGroup?.line
		switch (requestType) {
			case CG_REQUEST_BS_CATEGORIES:
				if (isParentGroup) {
					checkAttributes(GroupInformation, [tva.a_groupId], [tva.a_lang, tva.a_ordered, tva.a_numOfItems], tvaEA.GroupInformation, errs, "GIB011")
					checkTopElementsAndCardinality(
						GroupInformation,
						[{ name: tva.e_GroupType }, { name: tva.e_BasicDescription, minOccurs: 0 }],
						tvaEC.GroupInformation,
						false,
						errs,
						"GIB012"
					)
					const ordered = GroupInformation.attrAnyNsValueOr(tva.a_ordered)
					if (ordered && ordered != "true")
						errs.addError({
							code: "GIB013",
							message: `the value of ${tva.a_ordered.attribute()} must be "true" when specified`,
							line: GroupInformation.line,
							key: keys.k_InvalidValue,
							clause: "A177r8 clause 6.10.17.2, table 63",
							description: "This shall always be set to true.",
						})
					this.#traverseNextPage(GroupInformation, CG_REQUEST_BS_CATEGORIES, "Box Set Categories", errs, options)
				} else {
					checkAttributes(GroupInformation, [tva.a_groupId], [tva.a_lang], tvaEA.GroupInformation, errs, "GIB014")
					checkTopElementsAndCardinality(
						GroupInformation,
						[{ name: tva.e_GroupType }, { name: tva.e_BasicDescription, minOccurs: 0 }, { name: tva.e_MemberOf }],
						tvaEC.GroupInformation,
						false,
						errs,
						"GIB015"
					)
					//traverse:: validate the Box Set List
					const list_groupId = GroupInformation.attrAnyNsValueOr(tva.a_groupId)
					if (list_groupId && currentRequest().traverse && options?.grpInfo_ep) {
						const bslURL = withImageVariant(`${options.grpInfo_ep}?groupId=${list_groupId}`)
						const bslErrs = nestedTraversal(errs, bslURL, CG_REQUEST_BS_LISTS, "Box Set List")
						if (bslErrs) this.validateContentGuide(GroupInformation, bslURL, CG_REQUEST_BS_LISTS, bslErrs, options)
					}
				}
				break
			case CG_REQUEST_BS_LISTS:
				if (isParentGroup) {
					checkAttributes(GroupInformation, [tva.a_groupId], [tva.a_lang, tva.a_ordered, tva.a_numOfItems], tvaEA.GroupInformation, errs, "GIB021")
					checkTopElementsAndCardinality(
						GroupInformation,
						[{ name: tva.e_GroupType }, { name: tva.e_BasicDescription, minOccurs: 0 }],
						tvaEC.GroupInformation,
						false,
						errs,
						"GIB022"
					)
					const ordered = GroupInformation.attrAnyNsValueOr(tva.a_ordered)
					if (ordered && ordered != "true")
						errs.addError({
							code: "GIB023",
							message: `the value of ${tva.a_ordered.attribute()} must be "true" when specified`,
							line: GroupInformation.line,
							key: keys.k_InvalidValue,
							clause: "A177r8 clause 6.10.17.2, table 63",
							description: "This shall always be set to true.",
						})
					this.#traverseNextPage(GroupInformation, CG_REQUEST_BS_LISTS, "Box Set Lists", errs, options)
				} else {
					checkAttributes(GroupInformation, [tva.a_groupId], [tva.a_lang, tva.a_serviceIDRef], tvaEA.GroupInformation, errs, "GIB024")
					checkTopElementsAndCardinality(
						GroupInformation,
						[{ name: tva.e_GroupType }, { name: tva.e_BasicDescription, minOccurs: 0 }, { name: tva.e_MemberOf }],
						tvaEC.GroupInformation,
						false,
						errs,
						"GIB025"
					)
					//traverse:: validate the Box Set Contents
					const list_groupId = GroupInformation.attrAnyNsValueOr(tva.a_groupId)
					if (list_groupId && currentRequest().traverse && options?.grpInfo_ep) {
						// with the default format explicitly, so that the response to the default is checked as such (issue #162)
						const bscURL = withImageVariant(withBoxSetFormat(`${options.grpInfo_ep}contents?groupId=${list_groupId}`))
						const bscErrs = nestedTraversal(errs, bscURL, CG_REQUEST_BS_CONTENTS, "Box Set Contents")
						if (bscErrs) this.validateContentGuide(GroupInformation, bscURL, CG_REQUEST_BS_CONTENTS, bscErrs, options)
					}
				}
				break
			case CG_REQUEST_BS_CONTENTS:
				checkAttributes(GroupInformation, [tva.a_groupId], [tva.a_lang, tva.a_ordered, tva.a_numOfItems, tva.a_serviceIDRef], tvaEA.GroupInformation, errs, "GIB031")
				checkTopElementsAndCardinality(
					GroupInformation,
					[{ name: tva.e_GroupType }, { name: tva.e_BasicDescription, minOccurs: 0 }, { name: tva.e_MemberOf, minOccurs: 0 }],
					tvaEC.GroupInformation,
					false,
					errs,
					"GIB032"
				)
				break
		}

		const groupId = GroupInformation.attrAnyNsValueOr(tva.a_groupId)
		if (groupId && isCRIDURI(groupId) && groupsFound) groupsFound.add(groupId)

		const categoryCRID = categoryGroup ? categoryGroup.attrAnyNsValueOr(tva.a_groupId, "")! : ""

		if (!isParentGroup) {
			const MemberOf = GroupInformation.getAnyNs(tva.e_MemberOf)
			if (MemberOf) {
				checkAttributes(MemberOf, [tva.a_type, tva.a_index, tva.a_crid], [], tvaEA.MemberOf, errs, "GIB041")
				const member = MemberOf.attrAnyNsValueOr(tva.a_type)
				if (member && member != tva.t_MemberOfType)
					errs.addError({
						code: "GIB042",
						clause: "A177r8 clause 6.10.17.2, table 63",
						description: "The @xsi:type attribute of MemberOf shall always be set to MemberOfType.",
						message: `${GroupInformation.name}.${tva.e_MemberOf}@xsi:${tva.a_type} is invalid (${member.quote()})`,
						fragment: MemberOf,
						key: keys.k_InvalidValue,
					})
				const MemberOf_index = MemberOf.attrAnyNsValueOr(tva.a_index)
				if (MemberOf_index) {
					const index = valUnsignedInt(MemberOf_index)
					if (indexes && index >= 0 && DuplicatedValue(indexes, index))
						errs.addError({
							code: "GI043",
							clause: "A177r8 clause 6.10.17.2, table 63",
							description: "MemberOf@index defines the position of the member within the list of the group, so two members do not have the same index.",
							message: `duplicated ${tva.a_index.attribute(`${GroupInformation.name}.${tva.e_MemberOf}`)} values (${index})`,
							fragment: MemberOf,
							key: keys.k_DuplicateValue,
						})
				}
				const crid = MemberOf.attrAnyNsValueOr(tva.a_crid)
				if (crid && crid != categoryCRID)
					errs.addError({
						code: "GIB045",
						clause: "A177r8 clause 6.10.17.2, table 63",
						description: "For Box Set Lists responses, each Box Set is a member of the selected category, the parent group of the response.",
						message: `${tva.a_crid.attribute(`${GroupInformation.name}.${tva.e_MemberOf}`)} (${crid}) does not match the ${CATEGORY_GROUP_NAME} crid (${categoryCRID})`,
						fragment: MemberOf,
					})
			} else
				errs.addError({
					code: "GIB046",
					clause: "A177r8 clause 6.10.17.2, table 63",
					description: "For Box Set Lists responses, each Box Set is a member of the selected category, the parent group of the response.",
					message: `${GroupInformation.name} requires a ${tva.e_MemberOf.elementize()} element referring to the ${CATEGORY_GROUP_NAME} (${categoryCRID})`,
					line: GroupInformation.line,
					key: keys.k_MissingElement,
				})
		}

		this.#checkTAGUri(GroupInformation, errs, "GIB051")

		// <GroupInformation><BasicDescription>
		this.#ValidateBasicDescription(GroupInformation, requestType, categoryGroup, errs)
	}

	/**
	 * validate the <GroupInformation> element for Schedules related requests
	 *
	 * @param {XmlElement} GroupInformation   the element whose children should be checked
	 * @param {string}     requestType        the type of content guide request being checked
	 * @param {XmlElement | null} categoryGroup      the GroupInformationElement that others must refer to through <MemberOf>
	 * @param {ErrorList}  errs               errors found in validaton
	 */
	/* private */ #ValidateGroupInformationSchedules(GroupInformation: XmlElement, requestType: string, categoryGroup: XmlElement | null, errs: ErrorList): void {
		if (!parameterCheck("ValidateGroupInformationSchedules", GroupInformation, tva.e_GroupInformation, errs, "GIS000")) return

		checkAttributes(GroupInformation, [tva.a_groupId, tva.a_ordered, tva.a_numOfItems], [tva.a_lang], tvaEA.GroupInformation, errs, "GIS001")

		const groupId = GroupInformation.attrAnyNsValueOr(tva.a_groupId)
		if (groupId && [CG_REQUEST_SCHEDULE_NOWNEXT, CG_REQUEST_SCHEDULE_WINDOW].includes(requestType))
			if (![dvbi.CRID_NOW, dvbi.CRID_LATER, dvbi.CRID_EARLIER].includes(groupId))
				errs.addError({
					code: "GIS011",
					clause: "A177r8 clause 6.10.17.3, table 64",
					description:
						"The @groupId of a Now/Next group is the CRID identifying whether the group represents the current, future or previous events: one of crid://dvb.org/metadata/schedules/now-next/now, /later or /earlier.",
					message: `${tva.a_groupId.attribute(GroupInformation.name)} value ${groupId.quote()} is not valid for this request type`,
					line: GroupInformation.line,
				})

		if ([CG_REQUEST_SCHEDULE_NOWNEXT, CG_REQUEST_SCHEDULE_WINDOW].includes(requestType)) {
			TrueValue(GroupInformation, tva.a_ordered, errs, "GIS013", "A177r8 clause 6.10.17.3, table 64")
			if (!GroupInformation.attrAnyNs(tva.a_numOfItems))
				errs.addError({
					code: "GIS015",
					clause: "A177r8 clause 6.10.17.3, table 64",
					description: "@numOfItems is mandatory in the GroupInformation of a Now/Next Filtered Schedule, and defines the number of members within the group.",
					message: `${tva.a_numOfItems.attribute(GroupInformation.name)} is required for this request type`,
					line: GroupInformation.line,
				})
		}

		// <GroupInformation><BasicDescription>
		this.#ValidateBasicDescription(GroupInformation, requestType, categoryGroup, errs)
	}

	/**
	 * validate the <GroupInformation> element for More Episodes requests
	 *
	 * @param {XmlElement} GroupInformation    the element whose children should be checked
	 * @param {string}     requestType         the type of content guide request being checked
	 * @param {XmlElement | null} categoryGroup       the GroupInformationElement that others must refer to through <MemberOf>
	 * @param {CaseInsensitiveSet | null}   groupsFound         groupId values found (null if not needed)
	 * @param {ErrorList}  errs                errors found in validaton
	 */
	/* private */ #ValidateGroupInformationMoreEpisodes(
		GroupInformation: XmlElement,
		requestType: string,
		categoryGroup: XmlElement | null,
		groupsFound: CaseInsensitiveSet | null,
		errs: ErrorList
	): void {
		if (!parameterCheck("ValidateGroupInformationMoreEpisodes", GroupInformation, tva.e_GroupInformation, errs, "GIM000")) return

		if (categoryGroup)
			errs.addError({
				code: "GIM001",
				clause: "A177r8 clause 6.10.17.4, table 65",
				description: "Each More Episodes response shall contain a single structural Results Group GroupInformation fragment to which all results are a member.",
				message: `${CATEGORY_GROUP_NAME} should not be specified for this request type`,
				line: GroupInformation.line,
			})

		checkAttributes(GroupInformation, [tva.a_groupId, tva.a_ordered, tva.a_numOfItems], [tva.a_lang], tvaEA.GroupInformation, errs, "GIM002")

		const GroupInformation_groupId = GroupInformation.attrAnyNsValueOr(tva.a_groupId)
		if (GroupInformation_groupId) {
			if (!isCRIDURI(GroupInformation_groupId))
				this.#NotCRIDFormat(errs, {
					code: "GIM003",
					message: `${tva.a_groupId.attribute(GroupInformation.name)} value ${GroupInformation_groupId.quote()} is not a valid CRID`,
					line: GroupInformation.line,
				})
			else if (groupsFound) groupsFound.add(GroupInformation_groupId)
		}

		TrueValue(GroupInformation, tva.a_ordered, errs, "GIM004", "A177r8 clause 6.10.17.4, table 65", false)

		const GroupType = GroupInformation.getAnyNs(tva.e_GroupType)
		if (GroupType) {
			checkAttributes(GroupType, [tva.a_type, tva.a_value], [], tvaEA.GroupType, errs, "GIM011")

			const GroupType_type = GroupType.attrAnyNsValueOr(tva.a_type)
			if (GroupType_type && GroupType_type != tva.t_ProgramGroupTypeType)
				errs.addError({
					code: "GIM012",
					clause: "A177r8 clause 6.10.17.4, table 65",
					description: "The @xsi:type attribute of GroupType shall always be ProgramGroupTypeType.",
					message: `${tva.e_GroupType}@xsi:${tva.a_type} must be ${tva.t_ProgramGroupTypeType.quote()}`,
					fragment: GroupType,
				})
			const GroupTYpe_value = GroupType.attrAnyNsValueOr(tva.a_value)
			if (GroupTYpe_value && GroupTYpe_value != tva.v_otherCollection)
				errs.addError({
					code: "GIM013",
					clause: "A177r8 clause 6.10.17.4, table 65",
					description: "The @value attribute of GroupType shall always have the value otherCollection.",
					message: `${tva.a_value.attribute(tva.e_GroupType)} must be ${tva.v_otherCollection.quote()}`,
					fragment: GroupType,
				})
		} else
			errs.addError({
				code: "GIM014",
				clause: "A177r8 clause 6.10.17.4, table 65",
				description: "GroupType is mandatory in GroupInformation.",
				message: `${tva.e_GroupType.elementize()} is required in ${GroupInformation.name.elementize()}`,
				line: GroupInformation.line,
			})

		// <GroupInformation><BasicDescription>
		this.#ValidateBasicDescription(GroupInformation, requestType, categoryGroup, errs)
	}

	/**
	 * the @contentType of the endpoint that a request of a type is made to, from the service list that refers to the
	 * content guide (issue #172)
	 *
	 * @param {string}               requestType  the type of request
	 * @param {CG_Validator_Options} options      the endpoints of the document
	 * @returns {string | undefined} the @contentType, or undefined when it is not known
	 */
	/* private */ #endpointContentType(requestType: string, options: CG_Validator_Options): string | undefined {
		switch (requestType) {
			case CG_REQUEST_SCHEDULE_NOWNEXT:
			case CG_REQUEST_SCHEDULE_TIME:
			case CG_REQUEST_SCHEDULE_WINDOW:
				return options.scheduleInfo_type
			case CG_REQUEST_PROGRAM:
				return options.progInfo_type
			case CG_REQUEST_MORE_EPISODES:
				return options.mEpisodes_type
			case CG_REQUEST_BS_CATEGORIES:
			case CG_REQUEST_BS_LISTS:
			case CG_REQUEST_BS_CONTENTS:
				return options.grpInfo_type
			default:
				return undefined
		}
	}

	/**
	 * compare the request type given for a document with the URL it was requested with (REQ002, issue #163): a warning for a
	 * clear contradiction, as the type cannot be relied on from the URL (the paths of the endpoints are each server's own).
	 * Only the outermost document is checked: the validator builds the URLs of the documents it traverses into itself, and a
	 * next page is the server's own link
	 *
	 * - NowNext: now_next=true, and no start or end (A177r8 clause 6.5.3.1)
	 * - Window: now_next=window
	 * - Time: start and end, and no now_next (6.5.2.2)
	 * - ProgInfo, MoreEpisodes: pid (6.5.3, 6.5.4)
	 * - bsCategories: a path that ends with categories (6.8.2.2)
	 * - bsLists: groupId, and a path that does not end with categories or contents (6.8.3.2)
	 * - bsContents: groupId, and a path that ends with contents (6.8.4.2)
	 *
	 * @param {string}     requestType  the type of request given
	 * @param {string}     documentUrl  the URL the document was requested with
	 * @param {XmlElement} root         the root element of the document
	 * @param {ErrorList}  errs         where the finding is reported
	 */
	/* private */ #checkTypeAgainstURL(requestType: string, documentUrl: string, root: XmlElement, errs: ErrorList): void {
		if (!isOutermostDocument()) return
		let url: URL
		try {
			url = new URL(documentUrl)
		} catch {
			return
		}
		const has = (name: string) => url.searchParams.has(name) || url.searchParams.has(`${name}[]`)
		const nowNext = url.searchParams.get("now_next"),
			path = url.pathname.replace(/\/+$/, ""),
			last = path.slice(path.lastIndexOf("/") + 1)
		let problem: string | undefined
		switch (requestType) {
			case CG_REQUEST_SCHEDULE_NOWNEXT:
				if (nowNext == "window") problem = "it has now_next=window, which is a Window request"
				else if (nowNext != "true") problem = has("start") || has("end") ? "it has start and end, which is a timestamp (Time) request" : "it has no now_next=true"
				break
			case CG_REQUEST_SCHEDULE_WINDOW:
				if (nowNext != "window") problem = nowNext == "true" ? "it has now_next=true, which is a NowNext request" : "it has no now_next=window"
				break
			case CG_REQUEST_SCHEDULE_TIME:
				if (nowNext != null) problem = `it has now_next=${nowNext}, which is a ${nowNext == "window" ? "Window" : "NowNext"} request`
				else if (!has("start") || !has("end")) problem = "it does not have both start and end"
				break
			case CG_REQUEST_PROGRAM:
			case CG_REQUEST_MORE_EPISODES:
				if (!has("pid")) problem = "it has no pid"
				break
			case CG_REQUEST_BS_CATEGORIES:
				if (last != "categories") problem = "its path does not end with categories"
				break
			case CG_REQUEST_BS_LISTS:
				if (last == "categories" || last == "contents") problem = `its path ends with ${last}, which is a Box Set ${last == "categories" ? "Categories" : "Contents"} request`
				else if (!has("groupId")) problem = "it has no groupId"
				break
			case CG_REQUEST_BS_CONTENTS:
				if (last != "contents") problem = "its path does not end with contents"
				else if (!has("groupId")) problem = "it has no groupId"
				break
		}
		if (problem)
			errs.addError({
				type: WARNING,
				code: "REQ002",
				message: `the request type ${requestType.quote()} does not match the URL that the document was requested with (${documentUrl}): ${problem}`,
				line: root.line,
				clause: requestClause(requestType),
				key: "request",
				description:
					"The request type is given with the document, as it cannot be relied on from the URL. A type that contradicts the URL may be the wrong one, and the document is checked against the rules of the type given",
			})
	}

	/**
	 * the response against the parameters of its request (issue #173). Each is a "shall" of A177r8bis, so a response that
	 * contradicts its request is an error. These apply to a traversed document too, whose URL the validator built:
	 * - REQ003: the Schedule@serviceIDRef of a schedule (Time, NowNext, Window) is the sid (6.5.2.2, 6.5.3)
	 * - REQ004: the events of a timestamp filtered schedule are in the window of start and end, or with inclusive=true
	 *           (which the server need not support) overlap it (6.5.2.1)
	 * - REQ005 (warning, the outermost document only): the start and end of the request meet 6.5.2.1, which a server
	 *           answers with 400 when they do not
	 * - REQ006: the ProgramInformation@programId of a Programme Information response is the pid (6.6.2)
	 * - REQ007: the parent group of a Box Set Lists response (6.8.3.3) and the Results Group of a Box Set Contents response
	 *           (6.8.4.3) is the groupId
	 * - REQ008: the box sets of a Box Set Lists response with sid[] are for those services (6.8.3.2)
	 * - REQ009: the results of a Box Set Contents response with type=ondemand or linear are of that type (6.8.4.2)
	 * An unknown sid or pid is answered with empty tables, which none of these report
	 *
	 * @param {XmlElement} ProgramDescription  the <ProgramDescription> of the response
	 * @param {string}     requestType         the type of request
	 * @param {string}     documentUrl         the URL the document was requested with
	 * @param {ErrorList}  errs                where the findings are reported
	 */
	/* private */ #checkAgainstRequest(ProgramDescription: XmlElement, requestType: string, documentUrl: string, errs: ErrorList): void {
		let url: URL
		try {
			url = new URL(documentUrl)
		} catch {
			return
		}
		const params = url.searchParams
		const all = (name: string) => [...params.getAll(name), ...params.getAll(`${name}[]`)]
		const report = (code: string, message: string, line: number | undefined, clause: string, description: string, type?: string) =>
			errs.addError({ ...(type ? { type } : {}), code, message: `${message} (requested with ${documentUrl})`, line, key: REQUEST_KEY, clause, description })
		const children = (parent: XmlElement | null | undefined, name: string) => {
			const found: XmlElement[] = []
			parent?.forEachNamedChildElement(name, (child) => found.push(child))
			return found
		}
		const ProgramLocationTable = ProgramDescription.getAnyNs(tva.e_ProgramLocationTable)
		const schedules = children(ProgramLocationTable, tva.e_Schedule)

		switch (requestType) {
			case CG_REQUEST_SCHEDULE_TIME:
			case CG_REQUEST_SCHEDULE_NOWNEXT:
			case CG_REQUEST_SCHEDULE_WINDOW: {
				// "only a single occurrence of the sid parameter shall be passed"
				const sid = params.get("sid")
				if (sid)
					schedules.forEach((Schedule) => {
						const ref = Schedule.attrAnyNsValueOr(tva.a_serviceIDRef)
						if (ref && ref != sid)
							report(
								"REQ003",
								`${tva.a_serviceIDRef.attribute(tva.e_Schedule)} ${ref.quote()} is not the service requested (sid=${sid})`,
								Schedule.line,
								"A177r8 clause 6.5.2.2, 6.5.3",
								"The schedule of a request is for the single service of its sid parameter"
							)
					})
				if (requestType == CG_REQUEST_SCHEDULE_TIME) this.#checkScheduleWindow(schedules, params, report)
				break
			}
			case CG_REQUEST_PROGRAM: {
				const pid = params.get("pid")
				if (pid)
					children(ProgramDescription.getAnyNs(tva.e_ProgramInformationTable), tva.e_ProgramInformation).forEach((ProgramInformation) => {
						const programId = ProgramInformation.attrAnyNsValueOr(tva.a_programId)
						if (programId && programId.toLowerCase() != pid.toLowerCase())
							report(
								"REQ006",
								`${tva.a_programId.attribute(tva.e_ProgramInformation)} ${programId.quote()} is not the programme requested (pid=${pid})`,
								ProgramInformation.line,
								"A177r8 clause 6.6.2",
								"The ProgramInformation of a Programme Information response is the programme of its pid parameter"
							)
					})
				break
			}
			case CG_REQUEST_BS_LISTS:
			case CG_REQUEST_BS_CONTENTS: {
				const groups = children(ProgramDescription.getAnyNs(tva.e_GroupInformationTable), tva.e_GroupInformation)
				// the parent group (Box Set Lists) or Results Group of the whole box set (Box Set Contents): the group that is not
				// a member of another
				const parent = groups.find((GroupInformation) => !GroupInformation.hasChild(tva.e_MemberOf))
				const groupId = params.get("groupId"),
					parentId = parent?.attrAnyNsValueOr(tva.a_groupId)
				const lists = requestType == CG_REQUEST_BS_LISTS
				if (groupId && parent && parentId && parentId.toLowerCase() != groupId.toLowerCase())
					report(
						"REQ007",
						`the ${lists ? "parent group" : "Results Group"} ${tva.a_groupId.attribute(tva.e_GroupInformation)} ${parentId.quote()} is not the ${lists ? "Box Set category" : "Box Set"} requested (groupId=${groupId})`,
						parent.line,
						lists ? "A177r8 clause 6.8.3.2, 6.8.3.3" : "A177r8 clause 6.8.4.2, 6.8.4.3",
						lists
							? "The parent group of a Box Set Lists response represents the category of its groupId parameter"
							: "The Results Group of a Box Set Contents response represents the whole Box Set of its groupId parameter"
					)
				if (lists) {
					const sids = all("sid")
					if (sids.length > 0)
						groups
							.filter((GroupInformation) => GroupInformation !== parent)
							.forEach((GroupInformation) => {
								const ref = GroupInformation.attrAnyNsValueOr(tva.a_serviceIDRef)
								if (ref && !sids.includes(ref))
									report(
										"REQ008",
										`the Box Set ${(GroupInformation.attrAnyNsValueOr(tva.a_groupId) ?? "").quote()} is for the service ${ref.quote()}, which is not one of those requested (sid[]=${sids.join(", ")})`,
										GroupInformation.line,
										"A177r8 clause 6.8.3.2",
										"Box Sets shall be filtered by the Content Guide Server based on the service identifiers provided in the query"
									)
							})
				} else {
					// "results_type: (Optional) shall carry a value of ondemand or linear to filter the results to OnDemand or
					// BroadcastEvent respectively"
					const type = params.get("type")
					const excluded = type == "ondemand" ? tva.e_BroadcastEvent : type == "linear" ? tva.e_OnDemandProgram : undefined
					if (excluded)
						children(ProgramLocationTable, excluded).forEach((location) =>
							report(
								"REQ009",
								`${excluded.elementize()} is not a result of the request, which has type=${type}`,
								location.line,
								"A177r8 clause 6.8.4.2",
								"type=ondemand filters the results to OnDemandProgram, and type=linear to BroadcastEvent"
							)
						)
				}
				break
			}
		}
	}

	/**
	 * the checks of #checkAgainstRequest() that apply to a response, recorded as not made when its URL is not known: only those with
	 * something in the response to check
	 *
	 * @param {XmlElement} ProgramDescription  the <ProgramDescription> of the response
	 * @param {string}     requestType         the type of request
	 * @returns {string[]} the checks not made, each with its codes
	 */
	/* private */ #requestChecksNotMade(ProgramDescription: XmlElement, requestType: string): string[] {
		const has = (parent: XmlElement | null | undefined, name: string) => parent?.hasChild(name) ?? false
		const PLT = ProgramDescription.getAnyNs(tva.e_ProgramLocationTable),
			GIT = ProgramDescription.getAnyNs(tva.e_GroupInformationTable)
		let schedule = false,
			events = false
		PLT?.forEachNamedChildElement(tva.e_Schedule, (Schedule) => {
			schedule = true
			if (Schedule.hasChild(tva.e_ScheduleEvent)) events = true
		})
		switch (requestType) {
			case CG_REQUEST_SCHEDULE_TIME:
				return schedule ? [`the service${events ? " and the window" : ""} of the request (REQ003${events ? ", REQ004, REQ005" : ""})`] : []
			case CG_REQUEST_SCHEDULE_NOWNEXT:
			case CG_REQUEST_SCHEDULE_WINDOW:
				return schedule ? ["the service of the request (REQ003)"] : []
			case CG_REQUEST_PROGRAM:
				return has(ProgramDescription.getAnyNs(tva.e_ProgramInformationTable), tva.e_ProgramInformation) ? ["the programme of the request (REQ006)"] : []
			case CG_REQUEST_BS_LISTS:
				return has(GIT, tva.e_GroupInformation) ? ["the category and the services of the request (REQ007, REQ008)"] : []
			case CG_REQUEST_BS_CONTENTS:
				return has(GIT, tva.e_GroupInformation)
					? [
							`the box set${has(PLT, tva.e_BroadcastEvent) || has(PLT, tva.e_OnDemandProgram) ? " and the type" : ""} of the request (REQ007${has(PLT, tva.e_BroadcastEvent) || has(PLT, tva.e_OnDemandProgram) ? ", REQ009" : ""})`,
						]
					: []
		}
		return []
	}

	/**
	 * the events of a timestamp filtered schedule against the start and end of its request (REQ004), and for the outermost
	 * document, the start and end against the limits of A177r8 clause 6.5.2.1 (REQ005)
	 */
	/* private */ #checkScheduleWindow(
		schedules: XmlElement[],
		params: URLSearchParams,
		report: (code: string, message: string, line: number | undefined, clause: string, description: string, type?: string) => void
	): void {
		const CLAUSE = "A177r8 clause 6.5.2.1"
		const unixtime = (name: string) => {
			const value = params.get(name)
			return value != null && /^\d+$/.test(value) ? Number(value) : undefined
		}
		const start = unixtime("start"),
			end = unixtime("end")
		if (start == undefined || end == undefined) return

		// the request (the outermost document only: during traversal the validator builds it)
		if (isOutermostDocument()) {
			const DAY = 86400,
				LIMIT_DAYS = 28
			const today = Math.floor(Date.now() / 1000 / DAY) * DAY
			const problems: string[] = []
			if (start % 10800 != 0) problems.push("start is not a multiple of 10 800 (0:00, 3:00 ... 21:00)")
			if (end % 10800 != 0) problems.push("end is not a multiple of 10 800 (0:00, 3:00 ... 21:00)")
			if (![21600, 43200].includes(end - start)) problems.push("end is not 6 or 12 hours after start")
			if (start < today - LIMIT_DAYS * DAY) problems.push(`start is more than ${LIMIT_DAYS} days before the start of today`)
			if (end > today + DAY + LIMIT_DAYS * DAY) problems.push(`end is more than ${LIMIT_DAYS} days after the end of today`)
			if (problems.length > 0)
				report(
					"REQ005",
					`the request does not meet the limits on start and end: ${problems.join("; ")}, so a Content Guide Server should answer it with 400 (Bad Request)`,
					undefined,
					CLAUSE,
					"In the case that a request is received using a start or end Unix time that does not match the format and restrictions defined, a Content Guide Server shall return a 400 (Bad Request) HTTP response status",
					WARNING
				)
		}

		// "The returned document shall only contain ScheduleEvent elements with PublishedStartTime equal to or greater than
		// start_unixtime, and PublishedStartTime prior to end_unixtime". With inclusive=true, "if supported by the Content Guide
		// Server", the events end after start_unixtime instead, which every event of the window also does
		const inclusive = params.get("inclusive") == "true"
		const iso = (seconds: number) => Temporal.Instant.fromEpochMilliseconds(seconds * 1000).toString()
		const window = `[${iso(start)}, ${iso(end)})`
		schedules.forEach((Schedule) =>
			Schedule.forEachNamedChildElement(tva.e_ScheduleEvent, (ScheduleEvent) => {
				const startTime = ScheduleEvent.getAnyNs(tva.e_PublishedStartTime)?.content,
					duration = ScheduleEvent.getAnyNs(tva.e_PublishedDuration)?.content
				let eventStart: number, eventEnd: number | undefined
				try {
					eventStart = Temporal.Instant.from(startTime!).epochMilliseconds / 1000
					eventEnd = duration ? eventStart + Temporal.Duration.from(duration).total({ unit: "seconds" }) : undefined
				} catch {
					return // an invalid time or duration is reported by the rules of the event
				}
				const inWindow = eventStart >= start && eventStart < end
				const overlaps = eventStart < end && eventEnd != undefined && eventEnd > start
				if (inWindow || (inclusive && overlaps)) return
				report(
					"REQ004",
					`the event at ${startTime} is not in the window of the request ${window}${inclusive ? ", and does not overlap it (inclusive=true)" : ""}`,
					ScheduleEvent.line,
					CLAUSE,
					inclusive
						? "With inclusive=true, the returned document shall only contain ScheduleEvent elements with PublishedStartTime prior to end_unixtime and end time greater than start_unixtime"
						: "The returned document shall only contain ScheduleEvent elements with PublishedStartTime equal to or greater than start_unixtime and prior to end_unixtime"
				)
			})
		)
	}

	/**
	 * the results of a page of a paginated response (A177 clause 6.9): its programmes (More Episodes, Box Set Contents), or
	 * the groups that are members of the parent group (Box Set Categories: the categories; Box Set Lists: the box sets)
	 *
	 * @param {XmlElement} ProgramDescription  the <ProgramDescription> of the page
	 * @param {string}     requestType         the type of request of the page
	 * @returns {object | undefined} the number of results and what they are, or undefined for a request type that is not paginated
	 */
	/* private */ #pageResults(ProgramDescription: XmlElement, requestType: string): { results: number; kind: string } | undefined {
		let results = 0
		switch (requestType) {
			case CG_REQUEST_MORE_EPISODES:
			case CG_REQUEST_BS_CONTENTS:
				ProgramDescription.getAnyNs(tva.e_ProgramInformationTable)?.forEachNamedChildElement(tva.e_ProgramInformation, () => results++)
				return { results, kind: "programmes" }
			case CG_REQUEST_BS_CATEGORIES:
			case CG_REQUEST_BS_LISTS:
				ProgramDescription.getAnyNs(tva.e_GroupInformationTable)?.forEachNamedChildElement(tva.e_GroupInformation, (GroupInformation) => {
					if (GroupInformation.hasChild(tva.e_MemberOf)) results++
				})
				return { results, kind: requestType == CG_REQUEST_BS_CATEGORIES ? "categories" : "box sets" }
			default:
				return undefined
		}
	}

	/**
	 * check the number of results of a page of a paginated response (A177r8 clause 6.9, VP031): "The DVB-I client shall be
	 * capable of handling page sizes containing up to a maximum of 30 results". More are allowed when the request asked for
	 * them with page_size (a number above 30, or all), which the server "should attempt" to honour, and for a Box Set Contents
	 * response that is grouped (format=grouped, or with series groups when the format is not known), which is not paginated
	 * (clause 6.8.4.2: "either a response which supports grouping ... or a paginated response")
	 *
	 * @param {XmlElement}           ProgramDescription  the <ProgramDescription> of the page
	 * @param {string}               requestType         the type of request of the page
	 * @param {ErrorList}            errs                the results of the page
	 * @param {CG_Validator_Options} options             the options of the document (its boxSetFormat)
	 * @param {string}               documentUrl         the URL the document was requested with, for its page_size
	 */
	/* private */ #checkPageSize(ProgramDescription: XmlElement, requestType: string, errs: ErrorList, options: CG_Validator_Options, documentUrl: string | undefined): void {
		const page = this.#pageResults(ProgramDescription, requestType)
		if (!page || page.results <= dvbi.MAX_PAGE_RESULTS) return
		// the page_size of the request: all, or a number of results
		let pageSize: string | undefined
		try {
			pageSize = documentUrl ? (new URL(documentUrl).searchParams.get("page_size") ?? undefined) : undefined
		} catch {
			pageSize = undefined
		}
		if (pageSize == "all") return
		const asked = pageSize != undefined && /^[1-9][0-9]*$/.test(pageSize) ? Number(pageSize) : undefined
		if (asked != undefined && page.results <= asked) return
		if (requestType == CG_REQUEST_BS_CONTENTS) {
			let seriesGroups = false
			ProgramDescription.getAnyNs(tva.e_GroupInformationTable)?.forEachNamedChildElement(tva.e_GroupInformation, (GroupInformation) => {
				if (GroupInformation.hasChild(tva.e_MemberOf)) seriesGroups = true
			})
			if (options.boxSetFormat == FORMAT_GROUPED || (options.boxSetFormat == undefined && seriesGroups)) return
		}
		errs.addError({
			code: "VP031",
			message: `this page has ${page.results} ${page.kind}, more than the ${dvbi.MAX_PAGE_RESULTS} results of a page that a DVB-I client is required to handle${asked != undefined ? ` (the request has page_size=${asked})` : ""}`,
			line: ProgramDescription.line,
			key: "pagination",
			clause: "A177r8 clause 6.9",
			description: `The DVB-I client shall be capable of handling page sizes containing up to a maximum of ${dvbi.MAX_PAGE_RESULTS} results`,
		})
	}

	/**
	 * check that a page requested with the "next" pagination link of the page before it has results (A177 clause 6.9): the
	 * links "shall be used to determine whether there are further pages of results available", and the "Next" and "Last"
	 * links "shall be omitted from the last page". A next page without results means that the page before it was the last
	 * page, and should not have had those links (issue #156). The results of a page are its programmes (More Episodes, Box
	 * Set Contents), or the groups that are members of the parent group (Box Set Categories: the categories; Box Set Lists:
	 * the box sets)
	 *
	 * @param {XmlElement} ProgramDescription  the <ProgramDescription> of the page
	 * @param {string}     requestType         the type of request of the page
	 * @param {ErrorList}  errs                the results of the page
	 */
	/* private */ #checkNextPageResults(ProgramDescription: XmlElement, requestType: string, errs: ErrorList): void {
		const page = this.#pageResults(ProgramDescription, requestType)
		if (!page) return
		const { results, kind } = page
		if (results == 0)
			errs.addError({
				code: "VP030",
				message: `this page has no ${kind}, although the "next" pagination link of the page before it refers to it: that page is the last page, and should not have "next" and "last" links`,
				line: ProgramDescription.line,
				key: "pagination",
				clause: "A177r8 clause 6.9",
				description: `the "Next" and "Last" pagination links shall be omitted from the last page, and their presence is used to determine whether there are further pages of results`,
			})
	}

	/**
	 * traverse into the next page of a paginated More Episodes or Box Set response (A177 clause 6.9): the <RelatedMaterial>
	 * of the group's <BasicDescription> whose <HowRelated> is the "next" pagination link. Each page then refers to the one
	 * after it, so every page of the response is validated, including its programmes. The next page is traversed at the depth
	 * of this page, so the number of pages is not limited by the traversal depth (only by the number of documents)
	 *
	 * @param {XmlElement}           GroupInformation  the group that carries the pagination links
	 * @param {string}               requestType       the type of request of this page, which is that of the next page
	 * @param {string}               label             a printable name of the request type
	 * @param {ErrorList}            errs              the results of this page
	 * @param {CG_Validator_Options} options           the endpoints of this page, which are those of the next page
	 */
	/* private */ #traverseNextPage(GroupInformation: XmlElement, requestType: string, label: string, errs: ErrorList, options: CG_Validator_Options | undefined): void {
		if (!currentRequest().traverse) return
		GroupInformation.getAnyNs(tva.e_BasicDescription)?.forEachNamedChildElement(tva.e_RelatedMaterial, (rm) => {
			if (getHowRelated(rm) != dvbi.PAGINATION_NEXT_URI) return
			// with the image variant of the validation, which the server should have kept (issue #153)
			const pageURL = getMediaUri(rm),
				nextURL = pageURL ? paginationWithImageVariant(pageURL, rm, errs) : null
			if (!nextURL) return
			const pageErrs = nestedTraversal(errs, nextURL, requestType, `${label} (next page)`, true)
			if (pageErrs) this.validateContentGuide(rm, nextURL, requestType, pageErrs, { ...options, nextPage: true })
		})
	}

	/**
	 * validate the <GroupInformation> element against the profile for the given request/response type
	 *
	 * @param {XmlElement}  GroupInformation   the element whose children should be checked
	 * @param {string}      requestType        the type of content guide request being checked
	 * @param {XmlElement | null}  categoryGroup      the GroupInformationElement that others must refer to through <MemberOf>
	 * @param {Set<number> | null} indexes            an accumulation of the @index values found
	 * @param {CaseInsensitiveSet | null}    groupsFound        groupId values found (null if not needed)
	 * @param {ErrorList}   errs               errors found in validaton
	 * @param {CG_Validator_Options}    options
	 *                      log_prefix            the first part of the logging location (or null if no logging)
	 *                      report_schema_version report the state of the schema in the error/warning list
	 *                      traverse              validate referenced DVB-I documents
	 *                      progInfo_ep           URL to the detailed program information endpoint
	 *                      grpInfo_ep            URL to the group information endpoint
	 */
	/* private */ #ValidateGroupInformation(
		GroupInformation: XmlElement,
		requestType: string,
		categoryGroup: XmlElement | null,
		indexes: Set<number> | null,
		groupsFound: CaseInsensitiveSet | null,
		errs: ErrorList,
		options: CG_Validator_Options | undefined
	): void {
		if (!parameterCheck("ValidateGroupInformation", GroupInformation, tva.e_GroupInformation, errs, "GI000")) return

		GetNodeLanguage(GroupInformation, false, errs, "GI001")

		switch (requestType) {
			case CG_REQUEST_SCHEDULE_NOWNEXT:
			case CG_REQUEST_SCHEDULE_WINDOW:
				this.#ValidateGroupInformationSchedules(GroupInformation, requestType, categoryGroup, errs)
				break
			case CG_REQUEST_BS_CATEGORIES:
			case CG_REQUEST_BS_LISTS:
			case CG_REQUEST_BS_CONTENTS:
				this.#ValidateGroupInformationBoxSets(GroupInformation, requestType, categoryGroup, indexes, groupsFound, errs, options)
				break
			case CG_REQUEST_MORE_EPISODES:
				this.#ValidateGroupInformationMoreEpisodes(GroupInformation, requestType, categoryGroup, groupsFound, errs)
				this.#traverseNextPage(GroupInformation, CG_REQUEST_MORE_EPISODES, "More Episodes", errs, options)
				break
		}

		const GroupType = GroupInformation.getAnyNs(tva.e_GroupType)
		if (GroupType) {
			const GroupType_type = GroupType.attrAnyNsValueOr(tva.a_type)
			if (!GroupType_type || GroupType_type != tva.t_ProgramGroupTypeType)
				errs.addError({
					code: "GI011",
					clause: "A177r8 clause 6.10.17",
					description: "The @xsi:type attribute of GroupType shall always be ProgramGroupTypeType.",
					message: `${tva.e_GroupType}@xsi:${tva.a_type}=${tva.t_ProgramGroupTypeType.quote()} is required`,
					fragment: GroupType,
				})
			const GroupType_value = GroupType.attrAnyNsValueOr(tva.a_value)
			if (!GroupType_value || GroupType_value != tva.v_otherCollection)
				errs.addError({
					code: "GI022",
					clause: "A177r8 clause 6.10.17",
					description: "The @value attribute of GroupType shall always have the value otherCollection.",
					message: `${tva.a_value.attribute(tva.e_GroupType)}=${tva.v_otherCollection.quote()} is required`,
					fragment: GroupType,
				})
		} else
			errs.addError({
				code: "GI014",
				clause: "A177r8 clause 6.10.17",
				description: "GroupType is mandatory in GroupInformation.",
				message: `${tva.e_GroupType.elementize()} is required in ${GroupInformation.name.elementize()}`,
				line: GroupInformation.line,
			})
	}

	/**
	 * find and validate any <GroupInformation> elements in the <GroupInformationTable>
	 *
	 * @param {XmlElement} ProgramDescription  the element containing the <ProgramInformationTable>
	 * @param {string}     requestType         the type of content guide request being checked
	 * @param {CaseInsensitiveSet}   groupIds            buffer to recieve the group ids parsed (null if not needed)
	 * @param {ErrorList}  errs                errors found in validaton
	 * @param {CG_Validator_Options}    options
	 *                      log_prefix            the first part of the logging location (or null if no logging)
	 *                      report_schema_version report the state of the schema in the error/warning list
	 *                      traverse              validate referenced DVB-I documents
	 *                      progInfo_ep           URL to the detailed program information endpoint
	 *                      grpInfo_ep            URL to the group information endpoint
	 */
	/* private */ #CheckGroupInformation(
		ProgramDescription: XmlElement,
		requestType: string,
		groupIds: CaseInsensitiveSet | null,
		errs: ErrorList,
		options: CG_Validator_Options | undefined
	): void {
		if (!parameterCheck("CheckGroupInformation", ProgramDescription, tva.e_ProgramDescription, errs, "CGI000")) return
		if (requestType == CG_REQUEST_BS_CONTENTS) {
			this.#CheckGroupInformationBoxsetContents(ProgramDescription, requestType, groupIds, errs, options)
			return
		}

		const GroupInformationTable = ProgramDescription.getAnyNs(tva.e_GroupInformationTable)
		if (!GroupInformationTable) {
			//errs.addError({code:"GI101", message:`${tva.e_GroupInformationTable.elementize()} not specified in ${ProgramDescription.name.elementize()}`, line:ProgramDescription.line});
			return
		}

		GetNodeLanguage(GroupInformationTable, false, errs, "GI102")

		// find which GroupInformation element is the "category group"
		let categoryGroup: XmlElement | null = null
		if ([CG_REQUEST_BS_LISTS, CG_REQUEST_BS_CATEGORIES].includes(requestType)) {
			GroupInformationTable.forEachNamedChildElement(tva.e_GroupInformation, (GroupInformation) => {
				// this GroupInformation element is the "category group" if it does not contain a <MemberOf> element
				if (GroupInformation.countChildElements(tva.e_MemberOf) == 0) {
					// this GroupInformation element is not a member of another GroupInformation so it must be the "category group" (also referred to as the "Parent Group" in A177)
					if (categoryGroup)
						errs.addError({
							code: "GI111",
							clause: "A177r8 clause 6.8.2.3, 6.8.3.3",
							description: "The response shall include a 'parent' GroupInformation fragment, to group the categories or the Box Sets.",
							message: `only a single ${CATEGORY_GROUP_NAME} can be present in ${tva.e_GroupInformationTable.elementize()}`,
							line: GroupInformation.line,
						})
					else categoryGroup = GroupInformation
				}
			})
			if (!categoryGroup)
				errs.addError({
					code: "GI112",
					clause: "A177r8 clause 6.8.2.3, 6.8.3.3",
					description: "The response shall include a 'parent' GroupInformation fragment, to group the categories or the Box Sets.",
					message: `a ${CATEGORY_GROUP_NAME} must be specified in ${tva.e_GroupInformationTable.elementize()} for this request type`,
					line: GroupInformationTable.line,
				})
		}

		const indexes = new Set<number>()
		let giCount = 0
		GroupInformationTable.forEachNamedChildElement(tva.e_GroupInformation, (GroupInformation) => {
			this.#ValidateGroupInformation(GroupInformation, requestType, categoryGroup, indexes, groupIds, errs, options)
			if (categoryGroup && GroupInformation.line != categoryGroup.line) giCount++
		})
		if (categoryGroup != null) {
			const cg = categoryGroup as XmlElement
			const numOfItems = valUnsignedInt(cg.attrAnyNsValueOr(tva.a_numOfItems, "0")!)
			if (requestType != CG_REQUEST_BS_CONTENTS && numOfItems != giCount)
				errs.addError({
					code: "GI113",
					clause: "A177r8 clause 6.8.2.3, 6.8.3.3",
					description: "The parent GroupInformation fragment shall indicate the number of categories present in the response using the @numOfItems attribute.",
					message: `${tva.a_numOfItems.attribute(tva.e_GroupInformation)} specified in ${CATEGORY_GROUP_NAME} (${numOfItems}) does match the number of items (${giCount})`,
					line: cg.line,
					key: "mismatch count",
				})
		}

		if (requestType == CG_REQUEST_MORE_EPISODES && giCount > 1)
			errs.addError({
				code: "GI114",
				clause: "A177r8 clause 6.7.3",
				description: "Each More Episodes response shall contain a single structural Results Group GroupInformation fragment to which all results are a member.",
				message: `only one ${tva.e_GroupInformation.elementize()} element is premitted for this request type`,
				line: GroupInformationTable.line,
			})
	}

	/**
	 * find and validate any <GroupInformation> elements in the <GroupInformationTable> for a Boxset Contents response
	 * (A177 clause 6.8.4.3): the Contents group, which represents the whole box set (the one without a <MemberOf>), and any
	 * series groups, which are members of it. Each group is validated against table 63 and its <BasicDescription> against
	 * table 46a (issue #157)
	 *
	 * @param {XmlElement}           ProgramDescription  the element containing the <ProgramInformationTable>
	 * @param {string}               requestType         the type of content guide request being checked
	 * @param {CaseInsensitiveSet}   groupIds            buffer to recieve the group ids parsed (null if not needed)
	 * @param {ErrorList}            errs                errors found in validaton
	 * @param {CG_Validator_Options} options             the endpoints of the document
	 */
	/* private */ #CheckGroupInformationBoxsetContents(
		ProgramDescription: XmlElement,
		requestType: string,
		groupIds: CaseInsensitiveSet | null,
		errs: ErrorList,
		options: CG_Validator_Options | undefined
	): void {
		if (!parameterCheck("CheckGroupInformationBoxsetContents", ProgramDescription, tva.e_ProgramDescription, errs, "GIC000")) return

		if (requestType != CG_REQUEST_BS_CONTENTS) {
			errs.addError({
				type: APPLICATION,
				code: "GIC001",
				message: `CheckGroupInformationBoxsetContents() called invalid requestType (${requestType})`,
			})
			return
		}
		const GroupInformationTable = ProgramDescription.getAnyNs(tva.e_GroupInformationTable)
		if (!GroupInformationTable) {
			//errs.addError({code:"GIC101", message:`${tva.e_GroupInformationTable.elementize()} not specified in ${ProgramDescription.name.elementize()}`, line:ProgramDescription.line});
			return
		}
		const ERROR_KEY = "boxset contents"

		GetNodeLanguage(GroupInformationTable, false, errs, "GIC102")

		// find which GroupInformation element is the "contents group"
		let contentsGroup: XmlElement | null = null
		GroupInformationTable.forEachNamedChildElement(tva.e_GroupInformation, (GroupInformation) => {
			// this GroupInformation element is the "contents group" if it does not contain a <MemberOf> element
			if (GroupInformation.countChildElements(tva.e_MemberOf) == 0) {
				if (contentsGroup)
					errs.addError({
						code: "GIC112",
						clause: "A177r8 clause 6.8.4.3",
						description: "One Results Group GroupInformation fragment shall represent the whole Box Set to which all ProgramInformation elements will belong.",
						message: `only a single Contents group (a ${tva.e_GroupInformation} without a ${tva.e_MemberOf} child element) can be present in ${tva.e_GroupInformationTable.elementize()}`,
						line: GroupInformation.line,
						key: ERROR_KEY,
					})
				else contentsGroup = GroupInformation
			}
			if (groupIds && GroupInformation.attrAnyNs(tva.a_groupId)) groupIds.add(GroupInformation.attrAnyNs(tva.a_groupId)!.value)
		})
		if (!contentsGroup)
			errs.addError({
				code: "GIC115",
				clause: "A177r8 clause 6.8.4.3",
				description:
					"Each response shall contain at least one Results Group GroupInformation fragment: one shall represent the whole Box Set to which all ProgramInformation elements will belong.",
				message: `a Contents group (a ${tva.e_GroupInformation} element without a ${tva.e_MemberOf} child element) must be specified in ${tva.e_GroupInformationTable.elementize()} for this request type`,
				line: GroupInformationTable.line,
				key: ERROR_KEY,
			})

		// the Contents group carries the pagination links (A177 clause 6.9)
		if (contentsGroup) this.#traverseNextPage(contentsGroup, CG_REQUEST_BS_CONTENTS, "Box Set Contents", errs, options)

		// each group against table 63 (attributes GIB031, children GIB032, and the <MemberOf> of a series group, which refers
		// to the Contents group GIB041-GIB046), and its <BasicDescription> against table 46a (BD090-BD093)
		const indexes = new Set<number>()
		GroupInformationTable.forEachNamedChildElement(tva.e_GroupInformation, (GroupInformation) =>
			this.#ValidateGroupInformation(GroupInformation, requestType, contentsGroup, indexes, null, errs, options)
		)

		// the format of the request (issue #162): known from the URL the document was requested with, the default
		// (paginated) when it has no format, and unknown for a document without a URL
		const CLAUSE = "A177r8 clause 6.8.4.2, 6.8.4.3"
		const format = options?.boxSetFormat
		const groups: XmlElement[] = []
		GroupInformationTable.forEachNamedChildElement(tva.e_GroupInformation, (GroupInformation) => groups.push(GroupInformation))
		// "If a paginated response is selected then only a single GroupInformation element, of which all ProgramInformation
		// elements are members, is allowed"
		if (format == FORMAT_PAGINATED)
			groups.slice(1).forEach((GroupInformation) =>
				errs.addError({
					code: "GIC113",
					message: `only a single ${tva.e_GroupInformation.elementize()} is permitted in a paginated Box Set Contents response (the request has format=${FORMAT_PAGINATED}, or no format), but ${groups.length} are given`,
					line: GroupInformation.line,
					key: ERROR_KEY,
					clause: CLAUSE,
					description: "If a paginated response is selected then only a single GroupInformation element, of which all ProgramInformation elements are members, is allowed.",
				})
			)

		// every ProgramInformation belongs to the Contents group, and "Where the second level of grouping is used, all
		// ProgramInformation elements shall belong to both the parent and one of the second level groups". Series groups are
		// only allowed with format=grouped, so they are checked whenever they are given, unless the request is paginated
		// (which GIC113 reports)
		const contents = contentsGroup as XmlElement | null
		const contentsCRID = contents?.attrAnyNsValueOr(tva.a_groupId)?.toLowerCase()
		if (!contentsCRID) return
		const seriesCRIDs = new Set(
			groups
				.filter((GroupInformation) => GroupInformation !== contents && GroupInformation.hasChild(tva.e_MemberOf))
				.map((GroupInformation) => GroupInformation.attrAnyNsValueOr(tva.a_groupId)?.toLowerCase())
				.filter((crid): crid is string => crid != undefined)
		)
		ProgramDescription.getAnyNs(tva.e_ProgramInformationTable)?.forEachNamedChildElement(tva.e_ProgramInformation, (ProgramInformation) => {
			const memberOf: string[] = []
			ProgramInformation.forEachNamedChildElement(tva.e_MemberOf, (MemberOf) => {
				const crid = MemberOf.attrAnyNsValueOr(tva.a_crid)
				if (crid) memberOf.push(crid.toLowerCase())
			})
			const programme = (ProgramInformation.attrAnyNsValueOr(tva.a_programId) ?? "").quote()
			if (!memberOf.includes(contentsCRID))
				errs.addError({
					code: "GIC116",
					message: `${tva.e_ProgramInformation.elementize()} ${programme} is not a member of the Contents group ${contents!.attrAnyNsValueOr(tva.a_groupId)!.quote()}`,
					line: ProgramInformation.line,
					key: ERROR_KEY,
					clause: CLAUSE,
					description: "One Results Group GroupInformation fragment shall represent the whole Box Set to which all ProgramInformation elements will belong",
				})
			if (format == FORMAT_PAGINATED || seriesCRIDs.size == 0) return
			const series = memberOf.filter((crid) => seriesCRIDs.has(crid))
			if (series.length != 1)
				errs.addError({
					code: series.length == 0 ? "GIC117" : "GIC118",
					message:
						series.length == 0
							? `${tva.e_ProgramInformation.elementize()} ${programme} is not a member of any of the series groups of the grouped Box Set Contents response`
							: `${tva.e_ProgramInformation.elementize()} ${programme} is a member of ${series.length} series groups, but belongs to only one of them in a grouped Box Set Contents response`,
					line: ProgramInformation.line,
					key: ERROR_KEY,
					clause: CLAUSE,
					description: `With format=${FORMAT_GROUPED}, where the second level of grouping is used, all ProgramInformation elements shall belong to both the parent and one of the second level groups`,
				})
		})
	}

	/**
	 * validate the <GroupInformation> element against the profile for the given request/response type
	 *
	 * @param {XmlElement} GroupInformation    the element whose children should be checked
	 * @param {string}     requestType         the type of content guide request being checked
	 * @param {number}     numEarlier          maximum number of <GroupInformation> elements that are earlier
	 * @param {number}     numNow              maximum number of <GroupInformation> elements that are now
	 * @param {number}     numLater            maximum number of <GroupInformation> elements that are later
	 * @param {CaseInsensitiveSet}   groupCRIDsFound     list of structural crids already found in this response
	 * @param {ErrorList}  errs                errors found in validaton
	 */
	/* private */ #ValidateGroupInformationNowNext(
		GroupInformation: XmlElement,
		requestType: string,
		numEarlier: number,
		numNow: number,
		numLater: number,
		groupCRIDsFound: CaseInsensitiveSet,
		errs: ErrorList
	): void {
		if (!parameterCheck("ValidateGroupInformationNowNext", GroupInformation, tva.e_GroupInformation, errs, "VNN000")) return

		function validValues(errs: ErrorList, numOfItems: number, numAllowed: number, grp: string, element: XmlElement) {
			if (numOfItems <= 0)
				errs.addError({
					code: "VNN101",
					clause: "A177r8 clause 6.5.4.4",
					description:
						"For crid://dvb.org/metadata/schedules/now-next/now there shall only be one event; the later and earlier groups have up to ten events, depending on the now_next query parameter. A group that is given has at least one event.",
					message: `${tva.a_numOfItems.attribute(tva.e_GroupInformation)} must be > 0 for ${grp.quote()}`,
					line: element.line,
				})
			if (numOfItems > numAllowed)
				errs.addError({
					code: "VNN102",
					clause: "A177r8 clause 6.5.4.4",
					description:
						"For crid://dvb.org/metadata/schedules/now-next/now there shall only be one event. For now_next=true there shall be one event in the later group and none in the earlier group; for now_next=window there shall be up to ten events in each of the later and earlier groups.",
					message: `${tva.a_numOfItems.attribute(tva.e_GroupInformation)} must be <= ${numAllowed} for ${grp.quote()}`,
					line: element.line,
				})
		}

		// NOWNEXT and WINDOW GroupInformationElements contains the same syntax as other GroupInformationElements
		this.#ValidateGroupInformation(GroupInformation, requestType, null, null, null, errs, undefined)

		const GroupInformation_groupId = GroupInformation.attrAnyNsValueOr(tva.a_groupId)
		if (GroupInformation_groupId) {
			if (
				(GroupInformation_groupId == dvbi.CRID_EARLIER && numEarlier > 0) ||
				(GroupInformation_groupId == dvbi.CRID_NOW && numNow > 0) ||
				(GroupInformation_groupId == dvbi.CRID_LATER && numLater > 0)
			) {
				const numOfItems = GroupInformation.attrAnyNs(tva.a_numOfItems) ? valUnsignedInt(GroupInformation.attrAnyNs(tva.a_numOfItems)!.value) : -1
				switch (GroupInformation_groupId) {
					case dvbi.CRID_EARLIER:
						validValues(errs, numOfItems, numEarlier, GroupInformation_groupId, GroupInformation)
						break
					case dvbi.CRID_NOW:
						validValues(errs, numOfItems, numNow, GroupInformation_groupId, GroupInformation)
						break
					case dvbi.CRID_LATER:
						validValues(errs, numOfItems, numLater, GroupInformation_groupId, GroupInformation)
						break
				}
				if (groupCRIDsFound.isDuplicate(GroupInformation_groupId))
					errs.addError({
						code: "VNN001",
						clause: "A177r8 clause 6.5.4.4",
						description: "A Now/Next Filtered Schedule response has one structural group for each of the current, later and earlier events.",
						message: `only a single ${GroupInformation_groupId.quote()} structural CRID is premitted in this request`,
						line: GroupInformation.line,
					})
			} else
				errs.addError({
					code: "VNN002",
					clause: "A177r8 clause 6.5.4.4",
					description: "For now_next=true there shall be one event in the later group and none in the earlier group.",
					message: `${tva.e_GroupInformation.elementize()} for ${GroupInformation_groupId.quote()} is not permitted for this request type`,
					line: GroupInformation.line,
				})
		}
	}

	/**
	 * find and validate any <GroupInformation> elements used for now/next in the <GroupInformationTable>
	 *
	 * @param {XmlElement} ProgramDescription  the element containing the <ProgramInformationTable>
	 * @param {CaseInsensitiveSet}   groupIds            array of GroupInformation@CRID values found
	 * @param {string}     requestType         the type of content guide request being checked
	 * @param {ErrorList}  errs                errors found in validaton
	 */
	/* private */ #CheckGroupInformationNowNext(ProgramDescription: XmlElement, groupIds: CaseInsensitiveSet, requestType: string, errs: ErrorList): void {
		if (!parameterCheck("CheckGroupInformationNowNext", ProgramDescription, tva.e_ProgramDescription, errs, "NN000")) return

		const GroupInformationTable = ProgramDescription.getAnyNs(tva.e_GroupInformationTable)
		if (!GroupInformationTable) {
			errs.addError({
				code: "NN001",
				clause: "A177r8 clause 6.5.4.4",
				description: "The structural groups of a Now/Next Filtered Schedule response, which give the relative position of each event, are in its GroupInformationTable.",
				message: `${tva.e_GroupInformationTable.elementize()} not specified in ${ProgramDescription.name.elementize()}`,
				line: ProgramDescription.line,
			})
			return
		}
		GetNodeLanguage(GroupInformationTable, false, errs, "NM002")

		GroupInformationTable.forEachNamedChildElement(tva.e_GroupInformation, (GroupInformation) => {
			switch (requestType) {
				case CG_REQUEST_SCHEDULE_NOWNEXT:
					this.#ValidateGroupInformationNowNext(GroupInformation, requestType, 0, 1, 1, groupIds, errs)
					break
				case CG_REQUEST_SCHEDULE_WINDOW:
					this.#ValidateGroupInformationNowNext(GroupInformation, requestType, 10, 1, 10, groupIds, errs)
					break
				default:
					errs.addError({
						type: APPLICATION,
						code: "NN003",
						message: `${tva.e_GroupInformation.elementize()} not processed for this request type`,
						line: GroupInformation.line,
					})
			}
		})
	}

	/**
	 * validate any <AVAttributes> elements in <InstanceDescription> elements
	 *
	 * @param {XmlElement} AVAttributes            the <AVAttributes> node to be checked
	 * @param {ClassificationScheme} AudioCodecCS  loaded classification scheme terms
	 * @param {ErrorList}  errs                    errors found in validaton
	 */
	/* private */ #ValidateAVAttributes(AVAttributes: XmlElement, AudioCodecCS: ClassificationScheme, errs: ErrorList): void {
		if (!parameterCheck("ValidateAVAttributes", AVAttributes, tva.e_AVAttributes, errs, "AV000")) return

		const isValidAudioMixType = (mixType: string) => [mpeg7.AUDIO_MIX_MONO, mpeg7.AUDIO_MIX_STEREO, mpeg7.AUDIO_MIX_5_1].includes(mixType)

		// Since A177r6, only AudioLanguage@purpose=main is premitted in the Content Guide metadata. Language os accessibility services is signned
		// in explicitly in each service definition
		const profiledAudioPurposeCS = [dvbi.AUDIO_PURPOSE_MAIN]
		// where accessibility audio is also signalled here, at most 2 <AudioAttributes> are expected for a language (AV020)
		const accessibilityAudioInCG = CG_SchemaVersion(AVAttributes.documentNamespace()) < cgVersions.r2
		if (accessibilityAudioInCG) profiledAudioPurposeCS.push(dvbi.AUDIO_PURPOSE_VISUAL_IMPAIRED, dvbi.AUDIO_PURPOSE_HEARING_IMPAIRED, dvbi.AUDIO_PURPOSE_DIALOGUE_ENHANCEMENT)
		const isValidAudioLanguagePurpose = (purpose: string) => profiledAudioPurposeCS.includes(purpose)

		checkTopElementsAndCardinality(
			AVAttributes,
			CG_SchemaVersion(AVAttributes.documentNamespace()) >= cgVersions.r2
				? [
						{ name: tva.e_AudioAttributes, minOccurs: 0, maxOccurs: Infinity },
						{ name: tva.e_VideoAttributes, minOccurs: 0, maxOccurs: Infinity },
						{ name: tva.e_AccessibilityAttributes, minOccurs: 0 },
					]
				: [
						{ name: tva.e_AudioAttributes, minOccurs: 0, maxOccurs: Infinity },
						{ name: tva.e_VideoAttributes, minOccurs: 0, maxOccurs: Infinity },
						{ name: tva.e_CaptioningAttributes, minOccurs: 0, maxOccurs: Infinity },
					],
			tvaEC.AVAttributes,
			false,
			errs,
			"AV001"
		)

		// <AudioAttributes>
		const foundAttributes = new Set<string>(),
			audioCounts: Record<string, XmlElement[]> = {}
		AVAttributes.forEachNamedChildElement(tva.e_AudioAttributes, (AudioAttributes) => {
			checkTopElementsAndCardinality(
				AudioAttributes,
				[
					{ name: tva.e_Coding, minOccurs: 0 },
					{ name: tva.e_MixType, minOccurs: 0 },
					{ name: tva.e_AudioLanguage, minOccurs: 0 },
				],
				tvaEC.AudioAttributes,
				false,
				errs,
				"AV010"
			)

			const Coding = AudioAttributes.getAnyNs(tva.e_Coding)
			let Coding_val = undefined
			if (Coding) {
				checkAttributes(Coding, [tva.a_href], [], tvaEA.Coding, errs, "AV006")

				if (Coding.attrAnyNs(tva.a_href)) {
					Coding_val = Coding.attrAnyNs(tva.a_href)!.value
					if (AudioCodecCS.count() && !AudioCodecCS.isLeaf(Coding_val))
						errs.addError({
							type: WARNING,
							code: "AV007",
							clause: "A177r8 clause 6.10.10, table 56",
							description:
								"The coding format of the audio should be taken from the leaf terms of the AudioCodecCS classification schemes, or from the profile of values of urn:mpeg:mpeg7:cs:AudioCodingFormatCS:2001.",
							message: CStermUsage(Coding_val, `${tva.e_AudioAttributes}.${tva.e_Coding}`, true),
							fragment: Coding,
						})
				}
			}

			const MixType = AudioAttributes.getAnyNs(tva.e_MixType)
			let MixType_href = undefined
			if (MixType) {
				checkAttributes(MixType, [tva.a_href], [], tvaEA.MixType, errs, "AV011")
				MixType_href = MixType.attrAnyNsValueOr(tva.a_href)
				if (MixType_href) {
					if (!isValidAudioMixType(MixType_href))
						errs.addError({
							code: "AV012",
							clause: "A177r8 clause 6.10.10, table 56",
							description: "An item from the AudioPresentationCS vocabulary shall be assigned to the @href attribute of MixType, to indicate mono, stereo or 5.1 audio.",
							message: `${tva.e_AudioAttributes}.${tva.e_MixType} is not valid`,
							fragment: MixType,
						})
				}
			}

			const AudioLanguage = AudioAttributes.getAnyNs(tva.e_AudioLanguage)
			if (AudioLanguage) {
				checkAttributes(AudioLanguage, [tva.a_purpose], [], tvaEA.AudioLanguage, errs, "AV013")
				let validPurpose = false
				const audioLang = AudioLanguage.content
				const AudioLanguage_purpose = AudioLanguage.attrAnyNsValueOr(tva.a_purpose)
				if (AudioLanguage_purpose) {
					if (!(validPurpose = isValidAudioLanguagePurpose(AudioLanguage_purpose)))
						errs.addError({
							code: "AV014",
							message: `${tva.a_purpose.attribute(tva.e_AudioLanguage)} is not valid`,
							fragment: AudioLanguage,
							key: "audio purpose",
							clause: "A177r8 clause 6.11.3, table 67",
							description: `The allowed set of values for ${tva.a_purpose.attribute(tva.e_AudioLanguage)} was reduced wih the introduction of ${tva.e_AccessibilityAttributes.elementize()} in A177r${slVersions.r6}`,
						})
				}

				const validLanguage = checkLanguage(audioLang, AudioLanguage, errs, "AV015", `the ${AudioLanguage.name.elementize()} value`)
				if (validLanguage && validPurpose) {
					if (audioCounts[audioLang] === undefined) audioCounts[audioLang] = [AudioLanguage]
					else audioCounts[audioLang].push(AudioLanguage)

					// each <AudioAttributes> must differ in at least one of Coding, MixType, AudioLanguage and its @purpose
					const combo = `${Coding_val ? Coding_val : "dflt"}!--!${MixType_href ? MixType_href : "dflt"}!--!${audioLang}!--!${AudioLanguage_purpose}`
					if (DuplicatedValue(foundAttributes, combo)) {
						const unspecified = "not specified"
						errs.addError({
							code: "AV016",
							clause: "A177r8 clause 6.10.10, table 56",
							message: `${tva.e_AudioAttributes.elementize()} with ${tva.e_Coding} ${Coding_val ? Coding_val.quote() : unspecified}, ${tva.e_MixType} ${MixType_href ? MixType_href.quote() : unspecified} and ${tva.e_AudioLanguage} ${audioLang.quote()} (${tva.a_purpose.attribute()} ${AudioLanguage_purpose!.quote()}) is already specified`,
							fragment: AudioLanguage,
						})
					}
				}
			}
		})
		// since accessibility audio is signalled in <AccessibilityAttributes>, a language can have any number of <AudioAttributes>
		// (e.g. different codings or mixes of the main audio), as long as each is different (AV016)
		if (accessibilityAudioInCG)
			for (const audioLanguage in audioCounts) {
				if (audioCounts[audioLanguage].length > 2)
					errs.addError({
						code: "AV020",
						clause: "A177r8 clause 6.10.10, table 56",
						message: `more than 2 ${tva.e_AudioAttributes.elementize()} elements for language ${audioLanguage.quote()}`,
						multiElementError: audioCounts[audioLanguage],
					})
			}

		// <VideoAttributes>
		AVAttributes.forEachNamedChildElement(tva.e_VideoAttributes, (VideoAttributes) => {
			checkTopElementsAndCardinality(
				VideoAttributes,
				[
					{ name: tva.e_Coding, minOccurs: 0 },
					{ name: tva.e_HorizontalSize, minOccurs: 0 },
					{ name: tva.e_VerticalSize, minOccurs: 0 },
					{ name: tva.e_AspectRatio, minOccurs: 0 },
				],
				tvaEC.VideoAttributes,
				false,
				errs,
				"AV030"
			)
			// the coding format of the video, from the leaf terms of the VideoCodecCS and VisualCodingFormatCS (issue #273)
			const Coding = VideoAttributes.getAnyNs(tva.e_Coding)
			if (Coding) {
				checkAttributes(Coding, [tva.a_href], [], tvaEA.Coding, errs, "AV031")
				const Coding_val = Coding.attrAnyNsValueOr(tva.a_href)
				if (Coding_val && this.#allowedVideoSchemes.count() && !this.#allowedVideoSchemes.isLeaf(Coding_val))
					errs.addError({
						type: WARNING,
						code: "AV032",
						clause: "A177r8 clause 6.10.11, table 57",
						description:
							"The coding format of the video should be taken from the leaf terms of the classification schemes urn:dvb:metadata:cs:VideoCodecCS:2007, :2020, :2021 and :2022, and urn:mpeg:mpeg7:cs:VisualCodingFormatCS:2001.",
						message: CStermUsage(Coding_val, `${tva.e_VideoAttributes}.${tva.e_Coding}`, true),
						fragment: Coding,
					})
			}
		})

		// <CaptioningAttributes>
		const CaptioningAttributes = AVAttributes.getAnyNs(tva.e_CaptioningAttributes)
		if (CaptioningAttributes) {
			checkTopElementsAndCardinality(CaptioningAttributes, [{ name: tva.e_Coding, minOccurs: 0 }], tvaEC.CaptioningAttributes, false, errs, "AV040")

			const Coding = CaptioningAttributes.getAnyNs(tva.e_Coding)
			if (Coding) {
				checkAttributes(Coding, [tva.a_href], [], tvaEA.Coding, errs, "AV041")
				const codingHref = Coding.attrAnyNsValueOr(tva.a_href)
				if (codingHref && ![dvbi.DVB_BITMAP_SUBTITLES, dvbi.DVB_CHARACTER_SUBTITLES, dvbi.EBU_TT_D].includes(codingHref))
					errs.addError({
						code: "AV042",
						clause: "A177r8 clause 6.10.9, table 55",
						description:
							"CaptioningAttributes is a legacy field defined in a former version of the present document and should not be used. Its Coding is one of the DVB subtitle formats (bitmap or character) or EBU-TT-D.",
						message: `${tva.a_href.attribute(`${tva.e_CaptioningAttributes}.${tva.e_Coding}`)} is not valid - should be DVB (bitmap or character) or EBU TT-D`,
						fragment: Coding,
					})
			}
		}

		// <AccessibilityAttributes>
		const AccessibilityAttributes = AVAttributes.getAnyNs(tva.e_AccessibilityAttributes)
		if (AccessibilityAttributes) {
			CheckAccessibilityAttributes(
				AccessibilityAttributes,
				{
					AccessibilityPurposeCS: this.#accessibilityPurposes,
					VideoCodecCS: this.#allowedVideoSchemes,
					AudioCodecCS: this.#allowedAudioSchemes,
					SubtitleCarriageCS: this.#subtitleCarriages,
					SubtitleCodingFormatCS: this.#subtitleCodings,
					SubtitlePurposeTypeCS: this.#subtitlePurposes,
					AudioPresentationCS: this.#audioPresentations,
					KnownLanguages: this.#knownLanguages,
				},
				errs,
				"AV051"
			)
		}
	}

	/**
	 * validate a <RelatedMaterial> element conforms to the Restart Application Linking rules (A177r1 clause 6.5.5)
	 *
	 * @param {XmlElement} RelatedMaterial  the <RelatedMaterial> node to be checked
	 * @param {ErrorList}  errs             errors found in validaton
	 * @returns {boolean}	true if this RelatedMaterial element contains a restart link (proper HowRelated@href and MediaLocator.MediaUri and MediaLocator.AuxiliaryURI)
	 */
	/**
	 * validate an XML AIT that the document refers to, when the request asks for it (aits) and the server offers XML AIT
	 * validation (issue #134)
	 *
	 * @param {XmlElement}    element    the element whose content is the URL of the AIT
	 * @param {string}        role       how the AIT is used (linked, deeplink or template)
	 * @param {ErrorList}     errs       the results of this document
	 * @param {AIT_Reference} reference  what this document says about the AIT
	 */
	/*private*/ #validateReferencedAit(element: XmlElement, role: string, errs: ErrorList, reference: AIT_Reference = {}): void {
		const url = element.content.trim()
		if (this.#aitCheck && currentRequest().aits && isHTTPURL(url)) this.#aitCheck.validateReferencedAit(element, url, role, errs, reference)
	}

	/* private */ #ValidateRestartRelatedMaterial(RelatedMaterial: XmlElement, errs: ErrorList): boolean {
		if (!parameterCheck("ValidateRestartRelatedMaterial", RelatedMaterial, tva.e_RelatedMaterial, errs, "RR000")) return false

		let isRestart = checkTopElementsAndCardinality(RelatedMaterial, [{ name: tva.e_HowRelated }, { name: tva.e_MediaLocator }], tvaEC.RelatedMaterial, false, errs, "RR001")

		const HowRelated = RelatedMaterial.getAnyNs(tva.e_HowRelated)
		if (HowRelated) {
			checkAttributes(HowRelated, [tva.a_href], [], tvaEA.HowRelated, errs, "RR002")
			const HowRelated_href = HowRelated.attrAnyNsValueOr(tva.a_href)
			if (HowRelated_href) {
				if (!isRestartLink(HowRelated_href)) {
					errs.addError({
						code: "RR003",
						clause: "A177r8 clause 6.5.5.3",
						description: "A Restart link is a RelatedMaterial whose HowRelated@href is the Restart Application Link.",
						message: `invalid ${tva.a_href.attribute(tva.e_HowRelated)} (${HowRelated_href}) for Restart Application Link`,
						fragment: HowRelated,
					})
					isRestart = false
				}
			}
		}

		const MediaLocator = RelatedMaterial.getAnyNs(tva.e_MediaLocator)
		if (MediaLocator)
			if (!checkTopElementsAndCardinality(MediaLocator, [{ name: tva.e_MediaUri }, { name: tva.e_AuxiliaryURI }], tvaEC.MediaLocator, true, errs, "RR006")) isRestart = false

		// the restart XML AIT is a content deep link, and the AuxiliaryURI is its Template XML AIT (A177r8 clause 6.5.5.3). Both
		// are XML AITs, so a @contentType that is omitted (as in A177r8 figure 11) is taken to be application/vnd.dvb.ait+xml
		if (isRestart && MediaLocator) {
			const restartAIT = (element: XmlElement | null, role: string) => {
				if (!element) return
				const contentType = element.attrAnyNsValueOr(tva.a_contentType)
				if (!contentType)
					errs.addError({
						type: WARNING,
						code: "RR004",
						message: `${tva.a_contentType.attribute()} is omitted from ${element.name.elementize()}, ${dvbi.XML_AIT_CONTENT_TYPE} is assumed`,
						fragment: element,
						key: `missing ${tva.a_contentType.attribute()}`,
						clause: "A177r8 clause 6.5.5.3",
						description: "The contentType for the MediaUri and AuxiliaryURI elements should be set to application/vnd.dvb.ait+xml.",
					})
				else if (contentType != dvbi.XML_AIT_CONTENT_TYPE) {
					errs.addError({
						code: "RR005",
						message: `${tva.a_contentType.attribute(element.name)}=${contentType.quote()} is not valid for a restart link, which refers to an XML AIT (${dvbi.XML_AIT_CONTENT_TYPE.quote()})`,
						fragment: element,
						key: keys.k_InvalidValue,
						clause: "A177r8 clause 5.2.4.3, 6.5.5.3",
						description:
							"The MediaUri of a Restart link is the content deep-linked XML AIT of the Restart stream, and its AuxiliaryURI the Restart Template XML AIT. The contentType for the MediaUri and AuxiliaryURI elements should be set to application/vnd.dvb.ait+xml.",
					})
					return
				}
				this.#validateReferencedAit(element, role, errs)
			}
			restartAIT(MediaLocator.getAnyNs(tva.e_MediaUri), AIT_ROLE_DEEPLINK)
			restartAIT(MediaLocator.getAnyNs(tva.e_AuxiliaryURI), AIT_ROLE_TEMPLATE)
		}

		return isRestart
	}

	/**
	 * validate any <InstanceDescription> elements in the <ScheduleEvent>, <BroadcastEvent> and <OnDemandProgram> elements
	 *
	 * @param {string}     VerifyType            the type of verification to perform (OnDemandProgram | ScheduleEvent | BroadcastEvent). A
	 *                                           BroadcastEvent has the same children as a ScheduleEvent (A177r8 table 62, issues #123
	 *                                           and #186), and may signal restart whether or not it is the current program (#224)
	 * @param {XmlElement} InstanceDescription   the <InstanceDescription> node to be checked
	 * @param {EventTiming} timing               when the event of this <InstanceDescription> element is: the current program, a future
	 *                                           ScheduleEvent or another (#224)
	 * @param {ErrorList}  errs                  errors found in validaton
	 */
	/* private */ #ValidateInstanceDescription(VerifyType: string, InstanceDescription: XmlElement, timing: EventTiming, errs: ErrorList): void {
		if (!parameterCheck("ValidateInstanceDescription", InstanceDescription, tva.e_InstanceDescription, errs, "ID000")) return

		function checkGenre(genre: XmlElement | null, errs: ErrorList, errCode: string) {
			if (!genre) return null
			checkAttributes(genre, [tva.a_href], [tva.a_type], tvaEA.Genre, errs, `${errCode}-1`)
			const GenreType = genre.attrAnyNsValueOr(tva.a_type, tva.DEFAULT_GENRE_TYPE)!
			if (GenreType != tva.GENRE_TYPE_OTHER)
				errs.addError({
					code: `${errCode}-2`,
					clause: "A177r8 clause 6.10.16, table 62",
					description: "The @type attribute of an availability Genre shall carry the value other.",
					message: `${tva.a_type.attribute(`${genre.parent!.name}.${genre.name}`)} must contain ${tva.GENRE_TYPE_OTHER.quote()}`,
					fragment: genre,
				})
			return genre.attrAnyNsValueOr(tva.a_href)
		}

		const isMediaAvailability = (href: string) => [dvbi.MEDIA_AVAILABLE, dvbi.MEDIA_UNAVAILABLE].includes(href)
		const isEPGAvailability = (href: string) => [dvbi.FORWARD_EPG_AVAILABLE, dvbi.FORWARD_EPG_UNAVAILABLE].includes(href)
		const isAvailability = (href: string) => isMediaAvailability(href) || isEPGAvailability(href)

		switch (VerifyType) {
			case tva.e_OnDemandProgram:
				// eslint-disable-next-line no-case-declarations
				const allowedODChildren =
					CG_SchemaVersion(InstanceDescription.documentNamespace()) < cgVersions.r2
						? [
								{ name: tva.e_Genre, minOccurs: 2, maxOccurs: 2 },
								{ name: tva.e_CaptionLanguage, minOccurs: 0 },
								{ name: tva.e_SignLanguage, minOccurs: 0 },
								{ name: tva.e_AVAttributes, minOccurs: 0 },
								{ name: tva.e_OtherIdentifier, minOccurs: 0, maxOccurs: Infinity },
							]
						: [
								{ name: tva.e_Genre, minOccurs: 2, maxOccurs: 2 },
								{ name: tva.e_AVAttributes, minOccurs: 0 },
								{ name: tva.e_OtherIdentifier, minOccurs: 0, maxOccurs: Infinity },
							]
				checkTopElementsAndCardinality(InstanceDescription, allowedODChildren, tvaEC.InstanceDescription, false, errs, "ID001")
				break
			case tva.e_ScheduleEvent:
			case tva.e_BroadcastEvent:
				// eslint-disable-next-line no-case-declarations
				const allowedSEChildren =
					CG_SchemaVersion(InstanceDescription.documentNamespace()) < cgVersions.r2
						? [
								{ name: tva.e_Genre, minOccurs: 0 },
								{ name: tva.e_CaptionLanguage, minOccurs: 0 },
								{ name: tva.e_SignLanguage, minOccurs: 0 },
								{ name: tva.e_AVAttributes, minOccurs: 0 },
								{ name: tva.e_OtherIdentifier, minOccurs: 0, maxOccurs: Infinity },
								{ name: tva.e_RelatedMaterial, minOccurs: 0 },
							]
						: [
								{ name: tva.e_Genre, minOccurs: 0 },
								{ name: tva.e_AVAttributes, minOccurs: 0 },
								{ name: tva.e_OtherIdentifier, minOccurs: 0, maxOccurs: Infinity },
								{ name: tva.e_RelatedMaterial, minOccurs: 0 },
							]
				checkTopElementsAndCardinality(InstanceDescription, allowedSEChildren, tvaEC.InstanceDescription, false, errs, "ID002")
				break
			default:
				errs.addError({
					type: APPLICATION,
					code: "ID003",
					message: `message:ValidateInstanceDescription() called with VerifyType=${VerifyType}`,
				})
		}

		// @serviceInstanceId
		const InstanceDescription_serviceInstanceID = InstanceDescription.attrAnyNs(tva.a_serviceInstanceID)
		if (InstanceDescription_serviceInstanceID && InstanceDescription_serviceInstanceID.value.trim().length == 0)
			errs.addError({
				code: "ID009",
				clause: "A177r8 clause 6.10.16, table 62",
				description:
					"InstanceDescription@serviceInstanceID is the identifier of the service instance that this instance description is associated with. When omitted, the instance description should be applied to all service instances that do not have a corresponding InstanceDescription.",
				message: `${tva.a_serviceInstanceID.attribute()} should not be empty if specified`,
				line: InstanceDescription.line,
				key: "empty ID",
			})

		let restartGenre = null,
			restartRelatedMaterial = null
		// <Genre>
		switch (VerifyType) {
			case tva.e_OnDemandProgram:
				// A177r1 Table 54 - must be 2 elements

				/* eslint-disable no-case-declarations */
				const Genre1 = InstanceDescription.getAnyNs(tva.e_Genre, 1),
					Genre2 = InstanceDescription.getAnyNs(tva.e_Genre, 2)
				const g1href = checkGenre(Genre1, errs, "ID011")
				/* eslint-enable */
				if (g1href && !isAvailability(g1href))
					errs.addError({
						code: "ID012",
						clause: "A177r8 clause 6.10.16, table 62",
						description:
							"The two Genre elements of the InstanceDescription of an OnDemandProgram indicate the availability of the media asset and of the programme in a forwards EPG, from the MediaAvailabilityCS and the FEPGAvailabilityCS.",
						message: `first ${elementize(`${InstanceDescription.name}.${tva.e_Genre}`)} must contain a media or fepg availability indicator`,
						fragment: Genre1!,
					})

				// eslint-disable-next-line no-case-declarations
				const g2href = checkGenre(Genre2, errs, "ID013")
				if (g2href && !isAvailability(g2href))
					errs.addError({
						code: "ID014",
						clause: "A177r8 clause 6.10.16, table 62",
						description:
							"The two Genre elements of the InstanceDescription of an OnDemandProgram indicate the availability of the media asset and of the programme in a forwards EPG, from the MediaAvailabilityCS and the FEPGAvailabilityCS.",
						message: `second ${elementize(`${InstanceDescription.name}.${tva.e_Genre}`)} must contain a media or fepg availability indicator`,
						fragment: Genre2!,
					})

				if (Genre1 && Genre2) {
					if ((isMediaAvailability(g1href!) && isMediaAvailability(g2href!)) || (isEPGAvailability(g1href!) && isEPGAvailability(g2href!))) {
						errs.addError({
							code: "ID015-1",
							clause: "A177r8 clause 6.10.16, table 62",
							description:
								"The two Genre elements of the InstanceDescription of an OnDemandProgram indicate the availability of the media asset and of the programme in a forwards EPG: one from the MediaAvailabilityCS, and one from the FEPGAvailabilityCS.",
							message: `${elementize(`${InstanceDescription.name}.${tva.e_Genre}`)} elements must indicate different availabilities`,
							fragments: [Genre1, Genre2],
						})
					}
				}
				break
			case tva.e_ScheduleEvent:
			case tva.e_BroadcastEvent:
				// eslint-disable-next-line no-case-declarations
				const Genre = InstanceDescription.getAnyNs(tva.e_Genre)
				if (Genre) {
					checkAttributes(Genre, [tva.a_href], [tva.a_type], tvaEA.Genre, errs, "ID016")
					const Genre_href = Genre.attrAnyNsValueOr(tva.a_href),
						Genre_type = Genre.attrAnyNsValueOr(tva.a_type)
					if (Genre_href) {
						if (isRestartAvailability(Genre_href)) {
							restartGenre = Genre
							if (Genre_type && Genre_type != tva.GENRE_TYPE_OTHER)
								errs.addError({
									code: "ID018",
									clause: "A177r8 clause 6.10.16, table 62",
									description: "The @type attribute of an availability Genre shall carry the value other.",
									message: `${tva.a_type.attribute(Genre.name)} must be ${tva.GENRE_TYPE_OTHER.quote()}`,
									fragment: Genre,
								})
						} else
							errs.addError({
								code: "ID017",
								clause: "A177r8 clause 6.10.16, table 62",
								description: "The @href attribute of the Genre element of a ScheduleEvent's InstanceDescription shall indicate the availability of Restart.",
								message: `${elementize(`${InstanceDescription.name}.${tva.e_Genre}`)} must contain a restart link indicator`,
								line: InstanceDescription.line,
							})
					}
				}
				break
		}

		// <CaptionLanguage> and <SignLanguage> are legacy fields of A177r1 (table 62), no longer in A177r8 (table 18, note 3). From
		// TV-Anytime 2024 (A177r6) they are reported as not included in DVB-I (ID001-10), and their values are not checked (#242)
		if (CG_SchemaVersion(InstanceDescription.documentNamespace()) < cgVersions.r2) {
			const LEGACY_LANGUAGE_CLAUSE = "A177r1 clause 6.10.16, table 62"
			// <CaptionLanguage>
			const CaptionLanguage = InstanceDescription.getAnyNs(tva.e_CaptionLanguage)
			if (CaptionLanguage) {
				checkLanguage(CaptionLanguage.content, CaptionLanguage, errs, "ID021", `the ${CaptionLanguage.name.elementize()} value`)
				BooleanValue(CaptionLanguage, tva.a_closed, errs, "ID022", LEGACY_LANGUAGE_CLAUSE)
			}

			// <SignLanguage>
			const SignLanguage = InstanceDescription.getAnyNs(tva.e_SignLanguage)
			if (SignLanguage) {
				checkLanguage(SignLanguage.content, SignLanguage, errs, "ID031", `the ${SignLanguage.name.elementize()} value`)
				FalseValue(SignLanguage, tva.a_closed, errs, "ID032", LEGACY_LANGUAGE_CLAUSE)
				// check value is "sgn" according to ISO 639-2 or a sign language listed in ISO 639-3
				if (SignLanguage.content != "sgn" && !this.#knownLanguages.isKnownSignLanguage(SignLanguage.content))
					errs.addError({
						code: "ID033",
						clause: LEGACY_LANGUAGE_CLAUSE,
						description: "The value of SignLanguage shall be set to sgn as defined in ISO 639-2 or the language of the sign language as defined in ISO 639-3.",
						message: `invalid ${tva.e_SignLanguage.elementize()} ${SignLanguage.content.quote()} in ${InstanceDescription.name.elementize()}`,
						fragment: SignLanguage,
					})
			}
		}

		// <AVAttributes>
		const AVAttributes = InstanceDescription.getAnyNs(tva.e_AVAttributes)
		if (AVAttributes) this.#ValidateAVAttributes(AVAttributes, this.#allowedAudioSchemes, errs)

		// <OtherIdentifier>
		// A177r8 clause 6.10.16 - @type is the only attribute used (@organization, @authority and @encoding are profiled out),
		// and its value is restricted according to the element containing the <InstanceDescription>
		// however we should not check the value of @type if @organisation or @authority are present as these would denote that they are defined
		// elsewhere and their exclusion is handled elsewhere
		InstanceDescription.forEachNamedChildElement(tva.e_OtherIdentifier, (OtherIdentifier) => {
			checkAttributes(OtherIdentifier, [tva.a_type], [], tvaEA.OtherIdentifier, errs, "VID052")
			const OtherIdentifier_type = OtherIdentifier.attrAnyNsValueOr(tva.a_type)
			if (OtherIdentifier_type && !(OtherIdentifier.attrAnyNs(mpeg7.a_organization) || OtherIdentifier.attrAnyNs(mpeg7.a_authority))) {
				const allowedTypes: string[] =
					VerifyType == tva.e_ScheduleEvent || VerifyType == tva.e_BroadcastEvent
						? [dvbi.EIT_PROGRAMME_CRID_TYPE, dvbi.EIT_SERIES_CRID_TYPE, "CPSIndex"]
						: VerifyType == tva.e_OnDemandProgram
							? ["CPSIndex"]
							: []
				if (!allowedTypes.includes(OtherIdentifier_type))
					errs.addError({
						code: "ID050",
						message: `${tva.a_type.attribute(tva.e_OtherIdentifier)}=${OtherIdentifier_type.quote()} is not valid for ${VerifyType}.${InstanceDescription.name}${
							allowedTypes.length ? `, permitted values are ${allowedTypes.map((t) => t.quote()).join(", ")}` : ""
						}`,
						fragment: OtherIdentifier,
						clause: "A177r8 clause 6.10.16",
						description: "OtherIdentifier@type gives the kind of identifier: the CRIDs of the programme and of the series carried in the EIT, or the CPS index.",
					})
				if ([dvbi.EIT_PROGRAMME_CRID_TYPE, dvbi.EIT_SERIES_CRID_TYPE].includes(OtherIdentifier_type))
					if (!isCRIDURI(OtherIdentifier.content))
						errs.addError({
							code: "ID051",
							clause: "A177r8 clause 6.10.16, table 62",
							description: "The programme and series identifiers carried in the EIT are CRIDs.",
							message: `${tva.e_OtherIdentifier} must be a CRID for ${tva.a_type.attribute()}=${OtherIdentifier_type.quote()}`,
							fragment: OtherIdentifier,
						})
			}
		})

		// <RelatedMaterial>
		const RelatedMaterial = InstanceDescription.getAnyNs(tva.e_RelatedMaterial)
		if (RelatedMaterial) {
			if (this.#ValidateRestartRelatedMaterial(RelatedMaterial, errs)) restartRelatedMaterial = RelatedMaterial //THIS
		}

		// Genre and RelatedMaterial for restart capability should only be specified for the "current" (ie. 'now') program of a
		// schedule. Table 62 of A177r8 permits them in a BroadcastEvent, which is never the current program (issue #224). For a
		// future ScheduleEvent, clause 6.5.5.3 has the DVB-I client keep the information until the event is current, so it is
		// only a warning there (#224)
		const restartPermitted = timing == "current" || VerifyType == tva.e_BroadcastEvent
		const futureEvent = timing == "future"
		const restartFinding = (code: string, element: string, fragment: XmlElement): ReportedErrorType =>
			futureEvent
				? {
						type: WARNING,
						code,
						message: `restart ${element.elementize()} for a future event is only used once the event is the current ("now") program`,
						fragment,
						clause: "A177r8 clause 6.5.5.3",
						description:
							"For future events, the DVB-I client shall not display the option to restart to the user, but the client should cache the information, ready for when the event becomes current.",
					}
				: {
						code,
						message: `restart ${element.elementize()} is only permitted for the current ("now") program`,
						fragment,
						clause: "A177r8 clause 6.5.5.3",
						description:
							"Restart is offered for a current on-air event. For past events, the DVB-I client shall ignore the restart availability and shall not display the option to restart to the user.",
					}
		if (!restartPermitted && restartGenre) errs.addError(restartFinding("ID061", tva.e_Genre, restartGenre))
		if (!restartPermitted && restartRelatedMaterial) errs.addError(restartFinding("ID062", tva.e_RelatedMaterial, restartRelatedMaterial))

		if ((restartGenre && !restartRelatedMaterial) || (restartRelatedMaterial && !restartGenre))
			errs.addError({
				code: "ID063",
				clause: "A177r8 clause 6.5.5.3",
				description:
					"The Genre of the InstanceDescription indicates the availability of Restart, and the RelatedMaterial gives the Restart link: one is not given without the other.",
				message: `both ${tva.e_Genre.elementize()} and ${tva.e_RelatedMaterial.elementize()} are required together for ${VerifyType}`,
				multiElementError: [restartGenre, restartRelatedMaterial],
			})
	}

	/**
	 * validate a <ProgramURL> or <AuxiliaryURL> element to see if it signals a Template XML AIT
	 *
	 * @param {XmlElement} node                 the element node containing the an XML AIT reference
	 * @param {string[]}   allowedContentTypes  the contentTypes that can be signalled in the node@contentType attribute
	 * @param {ErrorList}  errs                 errors found in validaton
	 * @param {string}     errCode              error code to be used with any errors found
	 * @param {string}     clause               the clause and table of the OnDemandProgram of this response (issue #273)
	 */
	/* private */ #CheckPlayerApplication(node: XmlElement, allowedContentTypes: string[], errs: ErrorList, errCode: string, clause: string = "A177r8 clause 6.10.8"): void {
		if (!parameterCheck("CheckPlayerApplication", node, [tva.e_ProgramURL, tva.e_AuxiliaryURL], errs, `${errCode}000`)) return

		const allowedTypes = Array.isArray(allowedContentTypes) ? allowedContentTypes : [].concat(allowedContentTypes)
		if (!node.attrAnyNs(tva.a_contentType)) {
			errs.addError({
				code: `${errCode}-1`,
				clause,
				description:
					"The @contentType attribute of ProgramURL and AuxiliaryURL shall carry the value application/vnd.dvb.ait+xml, as they locate an XML AIT that launches the player.",
				message: `${tva.a_contentType.attribute()} attribute is required when signalling a player in ${node.name.elementize()}`,
				key: `missing ${tva.a_contentType.attribute()}`,
				fragment: node,
			})
			return
		}

		const node_contentType = node.attrAnyNsValueOr(tva.a_contentType)!
		if (allowedTypes.includes(node_contentType)) {
			switch (node_contentType) {
				case dvbi.XML_AIT_CONTENT_TYPE:
					if (!isHTTPURL(node.content))
						errs.addError({
							code: `${errCode}-2`,
							clause,
							description: "ProgramURL is a URL location of a content deep-linked XML AIT for the on-demand programme.",
							message: `${node.name.elementize()}=${node.content.quote()} is not a valid HTTP or HTTP URL`,
							key: keys.k_InvalidURL,
							fragment: node,
						})
					break
			}
		} else
			errs.addError({
				code: `${errCode}-4`,
				clause,
				description:
					"The @contentType attribute of ProgramURL and AuxiliaryURL shall carry the value application/vnd.dvb.ait+xml, as they locate an XML AIT that launches the player.",
				message: `${tva.a_contentType.attribute(node.name)}=${node_contentType.quote()} is not valid for a player`,
				fragment: node,
				key: `invalid ${tva.a_contentType}`,
			})
	}

	/**
	 * validate an <OnDemandProgram> elements in the <ProgramLocationTable>
	 *
	 * @param {XmlElement} OnDemandProgram    the node containing the <OnDemandProgram> being checked
	 * @param {CaseInsensitiveSet}   programCRIDs       array of program crids defined in <ProgramInformationTable>
	 * @param {CaseInsensitiveSet}    plCRIDs            array of program crids defined in <ProgramLocationTable>
	 * @param {string}     requestType        the type of content guide request being checked
	 * @param {ErrorList}  errs               errors found in validaton
	 */
	/* private */ #ValidateOnDemandProgram(OnDemandProgram: XmlElement, programCRIDs: CaseInsensitiveSet, plCRIDs: CaseInsensitiveSet, requestType: string, errs: ErrorList): void {
		if (!parameterCheck("ValidateOnDemandProgram", OnDemandProgram, tva.e_OnDemandProgram, errs, "OD000")) return
		const clause = onDemandProgramClause(requestType)

		let validRequest = true
		switch (requestType) {
			case CG_REQUEST_BS_CONTENTS:
				checkTopElementsAndCardinality(
					OnDemandProgram,
					[
						{ name: tva.e_Program },
						{ name: tva.e_ProgramURL },
						{ name: tva.e_AuxiliaryURL, minOccurs: 0 },
						{ name: tva.e_InstanceDescription, minOccurs: 0 },
						{ name: tva.e_PublishedDuration },
						{ name: tva.e_StartOfAvailability },
						{ name: tva.e_EndOfAvailability },
						{ name: tva.e_Free },
					],
					tvaEC.OnDemandProgram,
					false,
					errs,
					"OD001"
				)
				break
			case CG_REQUEST_MORE_EPISODES:
				checkTopElementsAndCardinality(
					OnDemandProgram,
					[
						{ name: tva.e_Program },
						{ name: tva.e_ProgramURL },
						{ name: tva.e_AuxiliaryURL, minOccurs: 0 },
						{ name: tva.e_PublishedDuration },
						{ name: tva.e_StartOfAvailability },
						{ name: tva.e_EndOfAvailability },
						{ name: tva.e_Free },
					],
					tvaEC.OnDemandProgram,
					false,
					errs,
					"OD002"
				)
				break
			case CG_REQUEST_SCHEDULE_NOWNEXT:
			case CG_REQUEST_SCHEDULE_TIME:
			case CG_REQUEST_SCHEDULE_WINDOW:
			case CG_REQUEST_PROGRAM:
				checkTopElementsAndCardinality(
					OnDemandProgram,
					[
						{ name: tva.e_Program },
						{ name: tva.e_ProgramURL },
						{ name: tva.e_AuxiliaryURL, minOccurs: 0 },
						{ name: tva.e_InstanceDescription },
						{ name: tva.e_PublishedDuration },
						{ name: tva.e_StartOfAvailability },
						{ name: tva.e_EndOfAvailability },
						{ name: tva.e_DeliveryMode },
						{ name: tva.e_Free },
					],
					tvaEC.OnDemandProgram,
					false,
					errs,
					"OD003"
				)
				break
			default:
				errs.addError({
					type: APPLICATION,
					code: "OD004",
					message: `requestType=${requestType} is not valid for ${OnDemandProgram.name}`,
				})
				validRequest = false
		}

		checkAttributes(OnDemandProgram, [tva.a_serviceIDRef], [tva.a_lang], tvaEA.OnDemandProgram, errs, "OD005")
		GetNodeLanguage(OnDemandProgram, false, errs, "OD006")
		this.#checkTAGUri(OnDemandProgram, errs, "OD007")

		// <Program>
		const Program = OnDemandProgram.getAnyNs(tva.e_Program)
		if (Program) {
			checkAttributes(Program, [tva.a_crid], [], tvaEA.Program, errs, "OD012")
			const programCRID = Program.attrAnyNsValueOr(tva.a_crid)
			if (programCRID) {
				if (!isCRIDURI(programCRID))
					errs.addError({
						code: "OD010",
						clause,
						description: "Program@crid specifies the CRID of the matching ProgramInformation@programId attribute.",
						message: `${tva.a_crid.attribute(`${OnDemandProgram.name}.${tva.e_Program}`)} is not a CRID URI`,
						line: Program.line,
					})
				else {
					if (!programCRIDs.has(programCRID))
						errs.addError({
							code: "OD011",
							clause,
							description: "Program@crid specifies the CRID of the matching ProgramInformation@programId attribute.",
							message: `${tva.a_crid.attribute(
								`${OnDemandProgram.name}.${tva.e_Program}`
							)}=${programCRID.quote()} does not refer to a program in the ${tva.e_ProgramInformationTable.elementize()}`,
							line: Program.line,
						})
				}
				plCRIDs.add(programCRID)
			}
		}

		// <ProgramURL>
		const ProgramURL = OnDemandProgram.getAnyNs(tva.e_ProgramURL)
		if (ProgramURL) {
			this.#CheckPlayerApplication(ProgramURL, [dvbi.XML_AIT_CONTENT_TYPE], errs, "OD020", clause)
			checkReferencedResource(ProgramURL, new FoundDocumentItems(false), errs, {
				digest: "OD021",
				policy: CG_SchemaVersion(ProgramURL.documentNamespace()) >= cgVersions.r3 ? "OD022" : undefined,
			})
			if (ProgramURL.attrAnyNsValueOr(tva.a_contentType) == dvbi.XML_AIT_CONTENT_TYPE) this.#validateReferencedAit(ProgramURL, AIT_ROLE_DEEPLINK, errs)
		}

		// <AuxiliaryURL>
		const AuxiliaryURL = OnDemandProgram.getAnyNs(tva.e_AuxiliaryURL)
		if (AuxiliaryURL) {
			this.#CheckPlayerApplication(AuxiliaryURL, [dvbi.XML_AIT_CONTENT_TYPE /*, dvbi.HTML5_APP, dvbi.XHTML_APP, dvbi.iOS_APP, dvbi.ANDROID_APP*/], errs, "OD030", clause)
			checkReferencedResource(AuxiliaryURL, new FoundDocumentItems(false), errs, {
				digest: "OD031",
				policy: CG_SchemaVersion(AuxiliaryURL.documentNamespace()) >= cgVersions.r3 ? "OD032" : undefined,
			})
			if (AuxiliaryURL.attrAnyNsValueOr(tva.a_contentType) == dvbi.XML_AIT_CONTENT_TYPE) this.#validateReferencedAit(AuxiliaryURL, AIT_ROLE_TEMPLATE, errs)
		}

		// <InstanceDescription>
		if (validRequest && [CG_REQUEST_BS_CONTENTS, CG_REQUEST_SCHEDULE_NOWNEXT, CG_REQUEST_SCHEDULE_TIME, CG_REQUEST_SCHEDULE_WINDOW, CG_REQUEST_PROGRAM].includes(requestType)) {
			const InstanceDescription = OnDemandProgram.getAnyNs(tva.e_InstanceDescription)
			if (InstanceDescription) this.#ValidateInstanceDescription(OnDemandProgram.name, InstanceDescription, "other", errs)
		}

		// <PublishedDuration>

		// <StartOfAvailability> and <EndOfAvailability>
		const soa = OnDemandProgram.getAnyNs(tva.e_StartOfAvailability),
			eoa = OnDemandProgram.getAnyNs(tva.e_EndOfAvailability)

		if (soa && eoa) {
			try {
				const fr = Temporal.Instant.from(soa.content),
					to = Temporal.Instant.from(eoa.content)
				if (Temporal.Instant.compare(fr, to) == 1)
					errs.addError({
						code: "OD062",
						clause,
						description:
							"StartOfAvailability is the time and date that this programme will first be available for on-demand viewing, and EndOfAvailability the time and date that it will no longer be available.",
						message: `${tva.e_StartOfAvailability.elementize()} must be earlier than ${tva.e_EndOfAvailability.elementize()}`,
						multiElementError: [soa, eoa],
						key: "bad timing",
					})
			} catch (err) {
				const err_message = err instanceof TypeError || err instanceof RangeError ? err.message : "no message"
				errs.addError({
					type: APPLICATION,
					code: "OD063",
					message: `exception parsing ${tva.e_StartOfAvailability.elementize()} and/or ${tva.e_EndOfAvailability.elementize()}, message="${err_message}"`,
					multiElementError: [soa, eoa],
				})
			}
		}

		// <DeliveryMode>
		if ([CG_REQUEST_SCHEDULE_NOWNEXT, CG_REQUEST_SCHEDULE_TIME, CG_REQUEST_SCHEDULE_WINDOW, CG_REQUEST_PROGRAM].includes(requestType)) {
			const DeliveryMode = OnDemandProgram.getAnyNs(tva.e_DeliveryMode)
			if (DeliveryMode && DeliveryMode.content != tva.DELIVERY_MODE_STREAMING)
				errs.addError({
					code: "OD070",
					clause: "A177r8 clause 6.10.8.2, table 52",
					description: "An On Demand programme is delivered by streaming, so its DeliveryMode is streaming.",
					message: `${OnDemandProgram.name}.${tva.e_DeliveryMode} must be ${tva.DELIVERY_MODE_STREAMING.quote()}`,
					fragment: DeliveryMode,
				})
		}

		// <Free>
		const Free = OnDemandProgram.getAnyNs(tva.e_Free)
		// <Free>@value "shall be true or false" (A177r8 tables 52 to 54, as in every revision before)
		if (Free) BooleanValue(Free, tva.a_value, errs, "OD080", clause)
	}

	/**
	 * validate any <ScheduleEvent> or <BroadcastEvent> elements
	 *
	 * @param {XmlElement} Event               the <BroadcastEvent> or <ScheduleEvent> element to be checked
	 * @param {CaseInsensitiveSet}   programCRIDs        array of program crids defined in <ProgramInformationTable>
	 * @param {CaseInsensitiveSet}   plCRIDs             array of program crids defined in <ProgramLocationTable>
	 * @param {string}     currentProgramCRID  CRID of the currently airing program
	 * @param {XmlElement | null} Schedule            the parent node of a <ScheduleEvent>
	 * @param {ErrorList}  errs                errors found in validaton
	 */
	/* private */ #ValidateEvent(
		Event: XmlElement,
		programCRIDs: CaseInsensitiveSet,
		plCRIDs: CaseInsensitiveSet,
		currentProgramCRID: string | null,
		Schedule: XmlElement | null,
		errs: ErrorList
	): void {
		if (!parameterCheck("ValidateEvent", Event, [tva.e_BroadcastEvent, tva.e_ScheduleEvent], errs, "VE000")) return

		const prefix = Event.name == tva.e_BroadcastEvent ? "BE" : "SE"
		const eventClause = prefix == "BE" ? "A177r8 clause 6.10.18, table 65a" : "A177r8 clause 6.10.7, table 51"
		const startSchedule = Schedule ? Schedule.attrAnyNs(tva.a_start) : null,
			endSchedule = Schedule ? Schedule.attrAnyNs(tva.a_end) : null

		let start_schedule_period = null,
			end_schedule_period = null
		try {
			if (startSchedule) start_schedule_period = Temporal.Instant.from(startSchedule.value)
		} catch (err) {
			const err_message = err instanceof TypeError || err instanceof RangeError ? err.message : "no message"
			errs.addError({
				type: APPLICATION,
				code: "VE000a",
				message: `exception parsing ${tva.a_start.attribute()}, message="${err_message}"`,
				fragment: Schedule!,
			})
		}
		try {
			if (endSchedule) end_schedule_period = Temporal.Instant.from(endSchedule.value)
		} catch (err) {
			const err_message = err instanceof TypeError || err instanceof RangeError ? err.message : "no message"
			errs.addError({
				type: APPLICATION,
				code: "VE000b",
				message: `exception parsing ${tva.a_end.attribute()}, message="${err_message}"`,
				fragment: Schedule!,
			})
		}

		try {
			if (start_schedule_period && end_schedule_period && Temporal.Instant.compare(start_schedule_period, end_schedule_period) == 1)
				errs.addError({
					code: `${prefix}005`,
					clause: eventClause,
					description: "A ScheduleEvent ends after it starts.",
					message: `${tva.a_end.attribute(tva.e_Schedule)} is earlier than ${tva.a_start.attribute(tva.e_Schedule)}`,
					fragment: Schedule!,
				})
		} catch (err) {
			const err_message = err instanceof TypeError || err instanceof RangeError ? err.message : "no message"
			errs.addError({
				code: `${prefix}006`,
				clause: eventClause,
				message: `could not compare ${tva.a_start.attribute(tva.e_Schedule)} and ${tva.a_end.attribute(tva.e_Schedule)} values, mesage="${err_message}"`,
				fragment: Schedule!,
			})
		}
		try {
			if (start_schedule_period && end_schedule_period && Temporal.Instant.compare(start_schedule_period, end_schedule_period) == 1)
				errs.addError({
					code: `${prefix}005`,
					clause: eventClause,
					description: "A ScheduleEvent ends after it starts.",
					message: `${tva.a_end.attribute(tva.e_Schedule)} is earlier than ${tva.a_start.attribute(tva.e_Schedule)}`,
					fragment: Schedule!,
				})
		} catch (err) {
			errs.addError({
				code: `${prefix}006`,
				clause: eventClause,
				message: `could not compare ${tva.a_start.attribute(tva.e_Schedule)} and ${tva.a_end.attribute(tva.e_Schedule)} values, error="${err}"`,
				fragment: Schedule!,
			})
		}
		let isCurrentProgram = false
		GetNodeLanguage(Event, false, errs, `${prefix}001`)
		checkAttributes(Event, prefix == "BE" ? [tva.a_serviceIDRef] : [], [], tvaEA.ScheduleEvent, errs, `${prefix}002`)
		checkTopElementsAndCardinality(
			Event,
			prefix == "BE"
				? [
						{ name: tva.e_Program },
						{ name: tva.e_ProgramURL, minOccurs: 0 },
						{ name: tva.e_InstanceDescription, minOccurs: 0, maxOccurs: Infinity },
						{ name: tva.e_PublishedStartTime, minOccurs: 0 },
						{ name: tva.e_PublishedDuration, minOccurs: 0 },
						{ name: tva.e_ActualStartTime, minOccurs: 0 },
						{ name: tva.e_ActualDuration, minOccurs: 0 },
						{ name: tva.e_FirstShowing, minOccurs: 0 },
						{ name: tva.e_Free, minOccurs: 0 },
					]
				: [
						{ name: tva.e_Program },
						{ name: tva.e_ProgramURL, minOccurs: 0 },
						{ name: tva.e_InstanceDescription, minOccurs: 0, maxOccurs: Infinity },
						{ name: tva.e_PublishedStartTime },
						{ name: tva.e_PublishedDuration },
						{ name: tva.e_ActualStartTime, minOccurs: 0 },
						{ name: tva.e_ActualDuration, minOccurs: 0 },
						{ name: tva.e_FirstShowing, minOccurs: 0 },
						{ name: tva.e_Free, minOccurs: 0 },
					],
			prefix == "BE" ? tvaEC.BroadcastEvent : tvaEC.ScheduleEvent,
			false,
			errs,
			`${prefix}003`
		)

		// <Program>
		const Program = Event.getAnyNs(tva.e_Program)
		if (Program) {
			checkAttributes(Program, [tva.a_crid], [], tvaEA.Program, errs, `${prefix}010`)

			const ProgramCRID = Program.attrAnyNsValueOr(tva.a_crid)
			if (ProgramCRID) {
				if (!isCRIDURI(ProgramCRID)) {
					this.#NotCRIDFormat(errs, {
						code: `${prefix}011`,
						message: `${tva.a_crid.attribute(tva.e_Program)} is not a valid CRID (${ProgramCRID})`,
						fragment: Program,
					})
				}
				if (!programCRIDs.has(ProgramCRID))
					errs.addError({
						code: `${prefix}012`,
						clause: eventClause,
						description: "Program specifies the CRID of the matching ProgramInformation@programId attribute.",
						message: `${tva.a_crid.attribute(tva.e_Program)}=${ProgramCRID.quote()} does not refer to a program in the ${tva.e_ProgramInformationTable.elementize()}`,
						fragment: Program,
					})
				plCRIDs.add(ProgramCRID)
				isCurrentProgram = ProgramCRID == currentProgramCRID
			}
		}

		// <ProgramURL>
		const ProgramURL = Event.getAnyNs(tva.e_ProgramURL)
		if (ProgramURL)
			if (!isDVBLocator(ProgramURL.content))
				errs.addError({
					code: `${prefix}021`,
					clause: eventClause,
					description: "ProgramURL is a DVB locator of ETSI TS 102 851 containing only a DVB service URL and event_id, but no time duration.",
					message: `${Event.name}.${tva.e_ProgramURL} (${ProgramURL.content}) is not a valid DVB locator`,
					fragment: ProgramURL,
				})

		// <InstanceDescription>
		const start = prefix == "BE" ? undefined : eventStart(Event)
		const timing: EventTiming = isCurrentProgram ? "current" : start && Temporal.Instant.compare(start, Temporal.Now.instant()) == 1 ? "future" : "other"
		const serviceIDs = new Set<string>()
		Event.forEachNamedChildElement(tva.e_InstanceDescription, (thisInstanceDescription) => {
			this.#ValidateInstanceDescription(Event.name, thisInstanceDescription, timing, errs)
			const instanceServiceID = thisInstanceDescription.attrAnyNsValueOr(tva.a_serviceInstanceID, "dflt")!
			if (DuplicatedValue(serviceIDs, instanceServiceID))
				errs.addError({
					code: instanceServiceID == "dflt" ? `${prefix}031` : `${prefix}032`,
					clause: eventClause,
					description: "Only one InstanceDescription without @serviceInstanceID is permitted in the containing element, and one for each service instance.",
					line: thisInstanceDescription.line,
					message: instanceServiceID == "dflt" ? "Default instance description is already specified" : `Instance description for ${instanceServiceID} is already specified`,
					key: "duplicate instance",
				})
		})

		// <PublishedStartTime> and <PublishedDuration>
		const pstElem = Event.getAnyNs(tva.e_PublishedStartTime)
		if (pstElem) {
			if (isUTCDateTime(pstElem.content)) {
				let PublishedStartTime = null
				try {
					PublishedStartTime = Temporal.Instant.from(pstElem.content)
				} catch (err) {
					const err_message = err instanceof TypeError || err instanceof RangeError ? err.message : "no message"
					errs.addError({
						type: APPLICATION,
						code: "VE000c",
						message: `exception parsing ${tva.e_PublishedStartTime.elementize()}, message="${err_message}"`,
						fragment: pstElem,
					})
				}
				if (start_schedule_period && PublishedStartTime && Temporal.Instant.compare(PublishedStartTime, start_schedule_period) == -1)
					errs.addError({
						code: `${prefix}041`,
						clause: eventClause,
						description: "Schedule@start specifies the start time of the earliest ScheduleEvent within the provided schedule, so no event starts before it.",
						message: `${tva.e_PublishedStartTime.elementize()} (${PublishedStartTime.toString()}) is earlier than ${tva.a_start.attribute(tva.e_Schedule)}`,
						multiElementError: [Schedule, pstElem],
					})
				if (end_schedule_period && PublishedStartTime && Temporal.Instant.compare(PublishedStartTime, end_schedule_period) == 1)
					errs.addError({
						code: `${prefix}042`,
						clause: eventClause,
						description: "Schedule@end specifies the end time of the latest ScheduleEvent within the provided schedule, so no event starts after it.",
						message: `${tva.e_PublishedStartTime.elementize()} (${PublishedStartTime.toString()}) is after ${tva.a_end.attribute(tva.e_Schedule)}`,
						multiElementError: [Schedule, pstElem],
					})

				const pdElem = Event.getAnyNs(tva.e_PublishedDuration)
				if (endSchedule && pdElem) {
					let parsedPublishedDuration = null
					try {
						parsedPublishedDuration = Temporal.Duration.from(pdElem.content)
					} catch (err) {
						const err_message = err instanceof TypeError || err instanceof RangeError ? err.message : "no message"
						errs.addError({
							type: APPLICATION,
							code: "VE000d",
							message: `exception parsing ${tva.e_PublishedDuration.elementize()}, code="${err_message}"`,
							fragment: pdElem,
						})
					}
					try {
						if (
							parsedPublishedDuration &&
							PublishedStartTime &&
							end_schedule_period &&
							Temporal.Instant.compare(PublishedStartTime.add(parsedPublishedDuration), end_schedule_period) == 1
						)
							errs.addError({
								code: `${prefix}043`,
								clause: eventClause,
								description: "Schedule@end specifies the end time of the latest ScheduleEvent within the provided schedule, so no event ends after it.",
								message: `${tva.e_PublishedStartTime}+${tva.e_PublishedDuration} of event is after ${tva.a_end.attribute(tva.e_Schedule)}`,
								multiElementError: [Schedule, pdElem],
							})
					} catch (err) {
						const err_message = err instanceof TypeError || err instanceof RangeError ? err.message : "no message"
						errs.addError({
							type: APPLICATION,
							code: "VE000e",
							message: `exception comparing endtime, code="${err_message}"`,
							fragment: pdElem,
						})
					}
				}
			} else
				errs.addError({
					code: `${prefix}049`,
					clause: eventClause,
					description:
						"PublishedStartTime is a time in UTC, which the DVB-I client adjusts to local time, using broadcast mechanisms such as the Time Offset Table (TOT) where relevant.",
					message: `${tva.e_PublishedStartTime.elementize()} is not expressed in UTC format (${pstElem.content})`,
					fragment: pstElem,
				})
		}

		// <ActualStartTime>
		const astElem = Event.getAnyNs(tva.e_ActualStartTime)
		if (astElem && !isUTCDateTime(astElem.content))
			errs.addError({
				code: `${prefix}051`,
				clause: eventClause,
				description:
					"ActualStartTime is a time in UTC, which the DVB-I client adjusts to local time, using broadcast mechanisms such as the Time Offset Table (TOT) where relevant.",
				message: `${tva.e_ActualStartTime.elementize()} is not expressed in UTC format (${astElem.content})`,
				fragment: astElem,
			})

		// <FirstShowing>
		const FirstShowing = Event.getAnyNs(tva.e_FirstShowing)
		if (FirstShowing) BooleanValue(FirstShowing, tva.a_value, errs, `${prefix}061`, eventClause)

		// <Free>
		const Free = Event.getAnyNs(tva.e_Free)
		if (Free) BooleanValue(Free, tva.a_value, errs, `${prefix}071`, eventClause)
	}

	/**
	 * validate a <BroadcastEvent> elements in the <ProgramLocationTable>
	 *
	 * @param {XmlElement} BroadcastEvent       the node containing the <BroadcastEvent> being checked
	 * @param {CaseInsensitiveSet}   programCRIDs         array of program crids defined in <ProgramInformationTable>
	 * @param {CaseInsensitiveSet}   plCRIDs              array of program crids defined in <ProgramLocationTable>
	 * @param {string}     currentProgramCRID   CRID of the currently airing program
	 * @param {string}     requestType          the type of content guide request being checked
	 * @param {ErrorList}  errs                 errors found in validaton
	 */
	/* private */ #ValidateBroadcastEvent(
		BroadcastEvent: XmlElement,
		programCRIDs: CaseInsensitiveSet,
		plCRIDs: CaseInsensitiveSet,
		currentProgramCRID: string | null,
		requestType: string,
		errs: ErrorList
	): void {
		if (!parameterCheck("ValidateBroadcastEvent", BroadcastEvent, tva.e_BroadcastEvent, errs, "BE000")) return
		this.#checkTAGUri(BroadcastEvent, errs, "BE999")
		this.#ValidateEvent(BroadcastEvent, programCRIDs, plCRIDs, currentProgramCRID, null, errs)
	}

	/**
	 * validate any <ScheduleEvent> elements in the <ProgramLocationTable.Schedule>
	 *
	 * @param {XmlElement} Schedule            the <Schedule> node containing the <ScheduleEvent> element to be checked
	 * @param {CaseInsensitiveSet}   programCRIDs        array of program crids defined in <ProgramInformationTable>
	 * @param {CaseInsensitiveSet}   plCRIDs             array of program crids defined in <ProgramLocationTable>
	 * @param {string}     currentProgramCRID  CRID of the currently airing program
	 * @param {ErrorList}  errs                errors found in validaton
	 */
	/* private */ #ValidateScheduleEvents(
		Schedule: XmlElement,
		programCRIDs: CaseInsensitiveSet,
		plCRIDs: CaseInsensitiveSet,
		currentProgramCRID: string | null,
		errs: ErrorList
	): void {
		if (!parameterCheck("ValidateScheduleEvents", Schedule, tva.e_Schedule, errs, "SE000")) return

		Schedule.forEachNamedChildElement(tva.e_ScheduleEvent, (ScheduleEvent) => this.#ValidateEvent(ScheduleEvent, programCRIDs, plCRIDs, currentProgramCRID, Schedule, errs))
	}

	/**
	 * validate a <Schedule> elements in the <ProgramLocationTable>
	 *
	 * @param {XmlElement} Schedule             the node containing the <Schedule> being checked
	 * @param {CaseInsensitiveSet}   programCRIDs         array of program crids defined in <ProgramInformationTable>
	 * @param {CaseInsensitiveSet}   plCRIDs              array of program crids defined in <ProgramLocationTable>
	 * @param {string}     currentProgramCRID   CRID of the currently airing program
	 * @param {string}     requestType          the type of content guide request being checked
	 * @param {ErrorList}  errs                 errors found in validaton
	 * @returns {string | null}	the serviceIdRef for this <Schedule> element
	 */
	/* private */ #ValidateSchedule(
		Schedule: XmlElement,
		programCRIDS: CaseInsensitiveSet,
		plCRIDs: CaseInsensitiveSet,
		currentProgramCRID: string | null,
		requestType: string,
		errs: ErrorList
	): string | null {
		if (!parameterCheck("ValidateSchedule", Schedule, tva.e_Schedule, errs, "VS000")) return null

		checkTopElementsAndCardinality(Schedule, [{ name: tva.e_ScheduleEvent, minOccurs: 0, maxOccurs: Infinity }], tvaEC.Schedule, false, errs, "VS001")
		checkAttributes(Schedule, [tva.a_serviceIDRef, tva.a_start, tva.a_end], [], tvaEA.Schedule, errs, "VS002")

		GetNodeLanguage(Schedule, false, errs, "VS003")
		const serviceIdRef = this.#checkTAGUri(Schedule, errs, "VS004")
		const startSchedule = Schedule.attrAnyNs(tva.a_start),
			endSchedule = Schedule.attrAnyNs(tva.a_end)
		let fr = null,
			to = null
		try {
			if (startSchedule) fr = Temporal.Instant.from(startSchedule.value)
			if (endSchedule) to = Temporal.Instant.from(endSchedule.value)
		} catch (err) {
			const err_message = err instanceof TypeError || err instanceof RangeError ? err.message : "no message"
			errs.addError({
				type: APPLICATION,
				code: "VS011",
				message: `exception parsing ${tva.a_start.attribute()} and/or ${tva.a_end.attribute()}, code="${err_message}"`,
				fragment: Schedule,
			})
		}
		if (fr && to)
			if (Temporal.Instant.compare(fr, to) == 1)
				errs.addError({
					code: "VS012",
					clause: "A177r8 clause 6.10.6, table 50",
					description: "Schedule@start specifies the start time of the earliest ScheduleEvent within the provided schedule, and Schedule@end the end time of the latest.",
					message: `${tva.a_start.attribute(Schedule.name)} must be earlier than ${tva.a_end.attribute()}`,
					fragment: Schedule,
				})

		this.#ValidateScheduleEvents(Schedule, programCRIDS, plCRIDs, currentProgramCRID, errs)

		return serviceIdRef
	}

	/**
	 * find and validate any <ProgramLocation> elements in the <ProgramLocationTable>
	 *
	 * @param {XmlElement} ProgramDescription  the element containing the <ProgramInformationTable>
	 * @param {CaseInsensitiveSet}   programCRIDs        array to record CRIDs for later use
	 * @param {string}     currentProgramCRID  CRID of the currently airing program
	 * @param {string}     requestType         the type of content guide request being checked
	 * @param {ErrorList}  errs                errors found in validaton
	 */
	/* private */ #CheckProgramLocation(
		ProgramDescription: XmlElement,
		programCRIDs: CaseInsensitiveSet,
		currentProgramCRID: string | null,
		requestType: string,
		errs: ErrorList
	): void {
		if (!parameterCheck("CheckProgramLocation", ProgramDescription, tva.e_ProgramDescription, errs, "PLT000")) return

		const ProgramLocationTable = ProgramDescription.getAnyNs(tva.e_ProgramLocationTable)
		if (!ProgramLocationTable) {
			//errs.addError({code:"PL001", message:`${tva.e_ProgramLocationTable.elementize()} is not specified`, line:ProgramDescription.line});
			return
		}

		const allowedElements: ElementCardinalityType[] = [{ name: tva.e_OnDemandProgram, minOccurs: 0, maxOccurs: Infinity }]
		switch (requestType) {
			case CG_REQUEST_SCHEDULE_NOWNEXT:
			case CG_REQUEST_SCHEDULE_TIME:
			case CG_REQUEST_SCHEDULE_WINDOW:
				allowedElements.push({ name: tva.e_Schedule, minOccurs: 0, maxOccurs: Infinity })
				break
			case CG_REQUEST_PROGRAM:
				allowedElements.push({
					name: CG_SchemaVersion(ProgramDescription.documentNamespace()) >= cgVersions.r3 ? tva.e_BroadcastEvent : tva.e_Schedule,
					minOccurs: 0,
					maxOccurs: Infinity,
				})
				break
			case CG_REQUEST_BS_CONTENTS:
				if (CG_SchemaVersion(ProgramDescription.documentNamespace()) >= cgVersions.r3) allowedElements.push({ name: tva.e_BroadcastEvent, minOccurs: 0, maxOccurs: Infinity })
				break
			case CG_REQUEST_BS_LISTS:
			case CG_REQUEST_BS_CATEGORIES:
				// ProgramLocationTable is not included in these response types
				break
			case CG_REQUEST_MORE_EPISODES:
				// the response may contain the future broadcasts of the episodes (A177 clause 6.7.3), which can be on several
				// services, each with its own Schedule. A response with no results has an empty ProgramLocationTable
				allowedElements.push(
					CG_SchemaVersion(ProgramDescription.documentNamespace()) >= cgVersions.r3
						? { name: tva.e_BroadcastEvent, minOccurs: 0, maxOccurs: Infinity }
						: { name: tva.e_Schedule, minOccurs: 0, maxOccurs: Infinity }
				)
				break
		}

		checkTopElementsAndCardinality(ProgramLocationTable, allowedElements, tvaEC.ProgramLocationTable, false, errs, "PLT010")
		checkAttributes(ProgramLocationTable, [], [tva.a_lang], tvaEA.ProgramLocationTable, errs, "PLT011")

		if (requestType == CG_REQUEST_PROGRAM) {
			if (ProgramLocationTable.hasChild(tva.e_Schedule) && ProgramLocationTable.hasChild(tva.e_BroadcastEvent))
				errs.addError({
					code: "PT015",
					clause: "A177r8 clause 6.6.2",
					description:
						"The ProgramLocationTable of a Program Information response may contain a single OnDemandProgram element representing the current On Demand availability of this programme.",
					message: `The ${tva.e_ProgramLocationTable.elementize()} may not contain both ${tva.e_Schedule.elementize()} and ${tva.e_BroadcastEvent.elementize()} elements`,
					line: ProgramLocationTable.line,
					key: "mixed schedule and broadcast events",
				})
		}

		GetNodeLanguage(ProgramLocationTable, false, errs, "PLT018")

		let cntODP = 0,
			cntSE = 0
		const foundServiceIds = new Set<string>(),
			plCRIDs: CaseInsensitiveSet = new CaseInsensitiveSet()

		ProgramLocationTable?.forEachChildElement((child) => {
			switch (child.name) {
				case tva.e_OnDemandProgram:
					this.#ValidateOnDemandProgram(child, programCRIDs, plCRIDs, requestType, errs)
					cntODP++
					break
				case tva.e_BroadcastEvent:
					this.#ValidateBroadcastEvent(child, programCRIDs, plCRIDs, currentProgramCRID, requestType, errs)
					break
				case tva.e_Schedule:
					// eslint-disable-next-line no-case-declarations
					const thisServiceIdRef = this.#ValidateSchedule(child, programCRIDs, plCRIDs, currentProgramCRID, requestType, errs)
					if (thisServiceIdRef?.length)
						if (DuplicatedValue(foundServiceIds, thisServiceIdRef))
							errs.addError({
								code: "PLT020",
								message: `A ${tva.e_Schedule.elementize()} element with ${tva.a_serviceIDRef.attribute()}=${thisServiceIdRef.quote()} is already specified`,
								line: child.line,
								clause: "A177r8 clauses 6.10.6 and 6.10.7",
								description:
									"The Schedule element provides an envelope for the ScheduleEvent elements associated with a single service, with a Schedule element per service in Schedule endpoint responses.",
							})
					cntSE++
					break
			}
		})

		if (requestType == CG_REQUEST_PROGRAM) {
			if (cntODP > 1 || cntSE != 0)
				errs.addError({
					code: "PLT023",
					clause: "A177r8 clause 6.6.2",
					description:
						"The ProgramLocationTable of a Program Information response may contain a single OnDemandProgram element representing the current On Demand availability of this programme.",
					message: `The ${tva.e_ProgramLocationTable.elementize()} may only contain a single OnDemandProgram element representing the current On Demand availability of this programme`,
				})
		}

		if ((requestType == CG_REQUEST_PROGRAM && cntODP != 0) || requestType != CG_REQUEST_PROGRAM)
			programCRIDs.forEach((programCRID: string) => {
				if (!plCRIDs.has(programCRID))
					errs.addError({
						code: "PLT022",
						message: `CRID ${programCRID.quote()} specified in ${tva.e_ProgramInformationTable.elementize()} is not specified in ${tva.e_ProgramLocationTable.elementize()}`,
						clause: responseClause(requestType),
						description:
							"ProgramInformation@programId associates a ProgramInformation element with the ScheduleEvent, BroadcastEvent and OnDemandProgram elements of the ProgramLocationTable, whose Program@crid it matches.",
					})
			})
	}

	/**
	 * validate the content guide and record any errors
	 *
	 * @param {string}    CGtext          the service list text to be validated
	 * @param {string}    requestType     the type of CG request/response (specified in the form/query as not possible to deduce from metadata)
	 * @param {ErrorList} errs            errors found in validaton
	 * @param {CG_Validator_Options}    options
	 *                      log_prefix            the first part of the logging location (or null if no logging)
	 *                      report_schema_version report the state of the schema in the error/warning list
	 *                      traverse              validate referenced DVB-I documents
	 *                      progInfo_ep           URL to the detailed program information endpoint
	 *                      grpInfo_ep            URL to the group information endpoint
	 *                      nextPage              the document is the next page of a paginated response (A177 clause 6.9)
	 */
	async doValidateContentGuide(CGtext: string | Uint8Array, requestType: string, errs: ErrorList, options: CG_Validator_Options = {}): Promise<void> {
		this.#numRequests++
		// a next page is traversed at the depth of the page that refers to it. That applies to this document only, not to
		// the documents it refers to
		const { nextPage, documentUrl, ...documentOptions } = options
		// the format of a Box Set Contents request, from the URL it was requested with: unknown without a URL (issue #162)
		delete documentOptions.boxSetFormat
		const format = requestType == CG_REQUEST_BS_CONTENTS && documentUrl ? boxSetFormat(documentUrl) : undefined
		if (format) documentOptions.boxSetFormat = format
		options = documentOptions
		// collects the network work (traversal, referenced resources) that is performed once the rules below have been checked
		using scope = ValidationScope.open(options, nextPage)
		// the choices of the whole validation: for a traversed document, those of the validation that traversed into it
		const request = currentRequest()

		if (!CGtext) {
			errs.addError({ type: APPLICATION, code: "CG000", message: "doValidateContentGuide() called with CGtext==null" })
			return
		}

		// 'using' disposes the document (WASM memory) on every exit from this method, including early returns and exceptions
		using CG = SchemaLoad(CGtext, errs, "CG001")
		if (!CG) return

		document_logger(errs, scope.depth == 0 ? request.log_prefix : undefined, false)

		if (CG.root.name != tva.e_TVAMain) {
			errs.addError({
				code: "CG002",
				message: `Root element is not ${tva.e_TVAMain.elementize()}`,
				clause: "A177r8 clause 6.10.1",
				description: "A content guide response is a TV-Anytime document (ETSI TS 102 822-3-1), whose top level element is TVAMain.",
				key: keys.k_XSDValidation,
			})
			return
		}

		// the market settings that apply to the findings of the document (issue #119, decision 7): those of the service list
		// that refers to it, or for a document validated on its own, those of the latest A177 revision that uses its TV-Anytime
		// revision and that the market permits. A document that no permitted revision uses is not validated (decision 29)
		if (documentRevision() == undefined) {
			const revision = contentGuideRevision(CG_SchemaVersion((CG.root as XmlElement).documentNamespace()), CG.root as XmlElement, errs)
			// an image variant that the revision does not define (issue #153)
			if (revision) checkImageVariantRevision(revision, CG.root as XmlElement, errs)
			if (!revision) return
			setDocumentRevision(revision)
		}
		if (!this.#doSchemaVerification(CG, errs, "CG003", request.report_schema_version)) {
			errs.addError({
				code: "CG004",
				message: `unrecognised namespace ${(CG.root as XmlElement).documentNamespace()} for ${tva.e_TVAMain.elementize()}`,
				clause: "A177r8 clause 4.6.1.1, table 1c, and clause 6.10.1.1",
				description:
					"The XML namespaces used in a Service List and all metadata endpoints signalled within shall be consistent with the DVB-I standard version signalled for that Service List.",
				key: keys.k_XSDValidation,
			})
			return
		}

		const TVAMain = CG.root as XmlElement
		// the events of a schedule window requested during traversal count towards the coverage of its service (issue #122)
		if (requestType == CG_REQUEST_SCHEDULE_TIME && options.scheduleWindow) collectScheduleEvents(TVAMain, options.scheduleWindow)
		GetNodeLanguage(TVAMain, true, errs, "CG005")
		const ProgramDescription = TVAMain.getAnyNs(tva.e_ProgramDescription)
		if (!ProgramDescription) {
			errs.addError({
				code: "CG006",
				message: `No ${tva.e_ProgramDescription.elementize()} element specified.`,
				clause: "A177r8 clause 6.10.1.1, figure 18",
				description: "The tables of a content guide response are in the ProgramDescription element of TVAMain.",
				key: keys.k_XSDValidation,
			})
			return
		}

		const programCRIDs: CaseInsensitiveSet = new CaseInsensitiveSet(),
			groupIds: CaseInsensitiveSet = new CaseInsensitiveSet()

		switch (requestType) {
			case CG_REQUEST_SCHEDULE_TIME:
				// schedule response (6.5.4.1) has <ProgramLocationTable> and <ProgramInformationTable> elements
				checkTopElementsAndCardinality(
					ProgramDescription,
					[{ name: tva.e_ProgramLocationTable }, { name: tva.e_ProgramInformationTable }],
					tvaEC.ProgramDescription,
					false,
					errs,
					"CG011"
				)
				this.#CheckProgramInformation(ProgramDescription, programCRIDs, null, requestType, errs, options)
				this.#CheckProgramLocation(ProgramDescription, programCRIDs, null, requestType, errs)
				break
			case CG_REQUEST_SCHEDULE_NOWNEXT:
				// schedule response (6.5.4.1) has <ProgramLocationTable> and <ProgramInformationTable> elements
				checkTopElementsAndCardinality(
					ProgramDescription,
					[{ name: tva.e_ProgramLocationTable }, { name: tva.e_ProgramInformationTable }, { name: tva.e_GroupInformationTable, minOccurs: 0 }],
					tvaEC.ProgramDescription,
					false,
					errs,
					"CG021"
				)
				// the structural groups are in the <GroupInformationTable>: a missing one is reported by #CheckGroupInformationNowNext()
				// (NN001, A177r8 clause 6.5.4.4), not here as well
				this.#CheckGroupInformationNowNext(ProgramDescription, groupIds, requestType, errs)
				// eslint-disable-next-line no-case-declarations
				const currentProgramCRIDnn = this.#CheckProgramInformation(ProgramDescription, programCRIDs, groupIds, requestType, errs, options)
				this.#CheckProgramLocation(ProgramDescription, programCRIDs, currentProgramCRIDnn, requestType, errs)
				break
			case CG_REQUEST_SCHEDULE_WINDOW:
				checkTopElementsAndCardinality(
					ProgramDescription,
					[{ name: tva.e_ProgramLocationTable }, { name: tva.e_ProgramInformationTable }, { name: tva.e_GroupInformationTable, minOccurs: 0 }],
					tvaEC.ProgramDescription,
					false,
					errs,
					"CG031"
				)
				// the structural groups are in the <GroupInformationTable>: a missing one is reported by #CheckGroupInformationNowNext()
				// (NN001, A177r8 clause 6.5.4.4), not here as well
				this.#CheckGroupInformationNowNext(ProgramDescription, groupIds, requestType, errs)
				// eslint-disable-next-line no-case-declarations
				const currentProgramCRIDsw = this.#CheckProgramInformation(ProgramDescription, programCRIDs, groupIds, requestType, errs, options)
				this.#CheckProgramLocation(ProgramDescription, programCRIDs, currentProgramCRIDsw, requestType, errs)
				break
			case CG_REQUEST_PROGRAM:
				// program information response (6.6.2) has <ProgramLocationTable> and <ProgramInformationTable> elements
				checkTopElementsAndCardinality(
					ProgramDescription,
					[{ name: tva.e_ProgramLocationTable }, { name: tva.e_ProgramInformationTable }],
					tvaEC.ProgramDescription,
					false,
					errs,
					"CG041"
				)
				this.#CheckProgramInformation(ProgramDescription, programCRIDs, null, requestType, errs, options)
				this.#CheckProgramLocation(ProgramDescription, programCRIDs, null, requestType, errs)
				break
			case CG_REQUEST_MORE_EPISODES:
				// more episodes response (6.7.3) has <ProgramInformationTable>, <GroupInformationTable> and <ProgramLocationTable> elements
				checkTopElementsAndCardinality(
					ProgramDescription,
					[{ name: tva.e_ProgramLocationTable }, { name: tva.e_ProgramInformationTable }, { name: tva.e_GroupInformationTable }],
					tvaEC.ProgramDescription,
					false,
					errs,
					"CG051"
				)
				// with the endpoints, which the next page (A177 clause 6.9) is validated with
				this.#CheckGroupInformation(ProgramDescription, requestType, groupIds, errs, options)
				this.#CheckProgramInformation(ProgramDescription, programCRIDs, groupIds, requestType, errs, options)
				this.#CheckProgramLocation(ProgramDescription, programCRIDs, null, requestType, errs)
				break
			case CG_REQUEST_BS_CATEGORIES:
				// box set categories response (6.8.2.3) has <GroupInformationTable> element
				checkTopElementsAndCardinality(ProgramDescription, [{ name: tva.e_GroupInformationTable }], tvaEC.ProgramDescription, false, errs, "CG061")
				this.#CheckGroupInformation(ProgramDescription, requestType, null, errs, options)
				break
			case CG_REQUEST_BS_LISTS:
				// box set lists response (6.8.3.3) has <GroupInformationTable> element
				checkTopElementsAndCardinality(ProgramDescription, [{ name: tva.e_GroupInformationTable }], tvaEC.ProgramDescription, false, errs, "CG071")
				this.#CheckGroupInformation(ProgramDescription, requestType, null, errs, options)
				break
			case CG_REQUEST_BS_CONTENTS:
				// box set contents response (6.8.4.3) has <ProgramInformationTable>, <GroupInformationTable> and <ProgramLocationTable> elements
				if (
					!checkTopElementsAndCardinality(
						ProgramDescription,
						[{ name: tva.e_ProgramLocationTable }, { name: tva.e_ProgramInformationTable }, { name: tva.e_GroupInformationTable }],
						tvaEC.ProgramDescription,
						false,
						errs,
						"CG081"
					)
				)
					errs.errorDescription({
						code: "CG081",
						clause: "A177r8 clause 6.8.4.3",
						description: `the required child elements of ${tva.e_ProgramDescription.elementize()} for Box Set Contents need to be provied`,
					})
				this.#CheckGroupInformation(ProgramDescription, requestType, groupIds, errs, options)
				this.#CheckProgramInformation(ProgramDescription, programCRIDs, groupIds, requestType, errs, options)
				this.#CheckProgramLocation(ProgramDescription, programCRIDs, null, requestType, errs)
				break
		}
		if (nextPage) this.#checkNextPageResults(ProgramDescription, requestType, errs)
		// the number of results of a page (A177 clause 6.9)
		this.#checkPageSize(ProgramDescription, requestType, errs, options, documentUrl)
		// the request of the document (issue #163): without its URL, the checks that depend on it and apply to this document
		// are recorded as not made (ErrorList.checksNotMade, #271); with it, the request type is compared with the URL (REQ002)
		if (!documentUrl) {
			const notChecked: string[] = []
			let groups = 0
			ProgramDescription.getAnyNs(tva.e_GroupInformationTable)?.forEachNamedChildElement(tva.e_GroupInformation, () => groups++)
			if (requestType == CG_REQUEST_BS_CONTENTS && groups > 1)
				notChecked.push(`the format of the Box Set Contents request, of which a paginated response has only one ${tva.e_GroupInformation.elementize()} (GIC113)`)
			const page = this.#pageResults(ProgramDescription, requestType)
			if (page && page.results > dvbi.MAX_PAGE_RESULTS) notChecked.push(`the page_size of the request: the limit of ${dvbi.MAX_PAGE_RESULTS} results is applied (VP031)`)
			notChecked.push(...this.#requestChecksNotMade(ProgramDescription, requestType))
			reportNoRequest(notChecked, errs)
		} else {
			// the length of the URL of the document given (issue #237)
			checkOutermostUrlLength(documentUrl, CG.root as XmlElement, errs)
			this.#checkTypeAgainstURL(requestType, documentUrl, CG.root as XmlElement, errs)
			// the response against the parameters of its request (issue #173)
			this.#checkAgainstRequest(ProgramDescription, requestType, documentUrl, errs)
		}

		// perform the deferred network work before the document is disposed (at the end of this method)
		await scope.finish()
		// the outermost validation reports how long it took, including the documents it traversed
		if (scope.depth == 0) {
			errs.timing = scope.timing()
			errs.images = scope.imageDetails()
			errs.market = marketSummary(scope.budget.request.market)
			errs.imageVariant = scope.budget.request.imageVariant
		}
	}

	/**
	 * validate the content guide and record any errors
	 *
	 * @param {XmlElement} Location  the element containing the url to the content guide text to be validated
	 * @param {string} requestUrl    the URL to the content guide text to be validated
	 * @param {string} requestType   the type of CG request/response (specified in the form/query as not possible to deduce from metadata)
	 * @param {ErrorList} errs       errors found in validaton
	 * @param {CG_Validator_Options}    options
	 *                      traverse              validate referenced DVB-I documents
	 *                      progInfo_ep           URL to the detailed program information endpoint
	 *                      grpInfo_ep            URL to the group information endpoint
	 */
	/* public */
	validateContentGuide(Location: XmlElement, requestUrl: string, requestType: string, errs: ErrorList, options: CG_Validator_Options): void {
		// a schedule window that is not requested because a traversal limit is reached leaves the coverage of its day
		// indeterminate (issue #122)
		const window = options.scheduleWindow
		const limitReached = (code: string) => {
			if (window && TRAVERSAL_LIMITS.includes(code)) window.coverage.skipped(window)
		}
		const limited = allowTraversal(requestUrl, options.nextPage)
		if (limited) {
			limitReached(limited.code)
			errs.addError({
				code: limited.code,
				type: WARNING,
				message: limited.message,
				fragment: Location,
				key: keys.k_Traversal,
			})
			traversalSkipped(errs)
			return
		}
		// the referenced content guide is retrieved and validated after the current document's rules have been checked
		// (it may be retrieved concurrently with other referenced documents, but is validated in the order of reference).
		// When the reference refers to a signature policy, the response's signature and connection are checked against it
		const policy = signaturePolicyOf(Location),
			validation = currentValidation()
		deferRetrieval(
			() => retrieveTraversal(requestUrl),
			async ({ refused, response: resp, error }) => {
				if (refused) {
					limitReached(refused.code)
					errs.addError({
						code: refused.code,
						type: WARNING,
						message: refused.message,
						fragment: Location,
						key: keys.k_Traversal,
					})
					traversalSkipped(errs)
					return
				}
				traversalStarted(errs)
				if (error)
					errs.addError({
						code: `VCG001`,
						message: `cannot traverse into ${Location.content}, error=${error}`,
						fragment: Location,
						key: keys.k_Traversal,
					})
				if (resp) {
					if (policy) await checkSignedResponse(Location, requestUrl, resp, policy, errs, validation)
					// the Content-Type of the response, against the @contentType of its endpoint in the service list (issue #172)
					const expected = this.#endpointContentType(requestType, options)
					if (resp.ok && expected) checkContentGuideResponse(resp.contentType, expected, requestUrl, Location, errs)
					if (resp.ok) await this.doValidateContentGuide(resp.buffer(), requestType, errs, { ...options, documentUrl: requestUrl })
					// a 400 for a valid image variant is a finding of its own (issue #153)
					else
						errs.addError(
							(await refusedImageVariant(resp.status, requestUrl, Location)) ?? {
								code: `VCG002`,
								message: `error with "${Location.content}" - ${resp.status} ${resp.statusText}`,
								fragment: Location,
								key: keys.k_Traversal,
							}
						)
				}
				traversalFinished(errs)
			}
		)
	}
}
