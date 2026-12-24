/**
 * cg_check.ts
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

import { elementize, DefaultProperty } from "./utils.ts"

import { mpeg7 } from "./MPEG7_definitions.ts"
import { tva, tvaEA, tvaEC } from "./TVA_definitions.ts"
import { cgVersions, slVersions, dvbi } from "./DVB-I_definitions.ts"

import { TVAschema, schemaURL } from "./data_locations.ts"

import ErrorList, { WARNING, APPLICATION } from "./error_list.ts"
import { TRAVERSAL_LIMITS, traversalFinished, traversalSkipped, traversalStarted } from "./traversal.ts"
import { collectScheduleEvents } from "./schedule_coverage.ts"
import type { ScheduleWindow } from "./schedule_coverage.ts"
import type { ReportedErrorType } from "./error_list.ts"
import { DuplicatedValue, parameterCheck } from "./utils.ts"
import { isHTTPURL, isCRIDURI } from "./pattern_checks.ts"
import { checkReferencedResource, checkSignedResponse, signaturePolicyOf } from "./resource_checks.ts"
import type { ValidationOptions } from "./safe_fetch.ts"
import { keys, CStermUsage } from "./common_errors.ts"
import { checkAttributes, checkTopElementsAndCardinality, SchemaCheck, SchemaLoad, SchemaVersionCheck } from "./schema_checks.ts"
import { checkImageVariantRevision, refusedImageVariant } from "./image_variants.ts"
import { boxSetFormat } from "./box_set_format.ts"
import type { BoxSetFormat } from "./box_set_format.ts"
import type { ElementCardinalityType } from "./schema_checks.ts"
import { checkOutermostUrlLength } from "./URL_length.ts"
import { checkLanguage, GetNodeLanguage } from "./multilingual_element.ts"
import document_logger from "./logger.ts"
import { StandardStatus } from "./globals.ts"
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
} from "./classification_scheme_loaders.ts"
import CheckAccessibilityAttributes from "./accessibility_attributes_checks.ts"
import { CaseInsensitiveSet } from "./case_insensitive_set.ts"
import type { ValidatorOptions } from "./sl_check.ts"
import type XmlAitCheck from "./ait_check.ts"
import type { AIT_Reference } from "./ait_check.ts"
import { AIT_ROLE_DEEPLINK, AIT_ROLE_TEMPLATE } from "./MHP_definitions.ts"
import { FoundDocumentItems } from "./sl_check.ts"
import ClassificationScheme from "./classification_scheme.ts"
import type { StatsType, LoadOptions } from "./globals.ts"

import { allowTraversal, currentRequest, currentValidation, deferRetrieval, documentRevision, retrieveTraversal, setDocumentRevision, ValidationScope } from "./safe_fetch.ts"
import {
	checkAgainstRequest,
	checkContentGuideResponse,
	checkTypeAgainstURL,
	responseClause,
	endpointContentType,
	reportNoRequest,
	requestChecksNotMade,
	CG_REQUEST_SCHEDULE_TIME,
	CG_REQUEST_SCHEDULE_NOWNEXT,
	CG_REQUEST_SCHEDULE_WINDOW,
	CG_REQUEST_PROGRAM,
	CG_REQUEST_MORE_EPISODES,
	CG_REQUEST_BS_CATEGORIES,
	CG_REQUEST_BS_LISTS,
	CG_REQUEST_BS_CONTENTS,
} from "./request_checks.ts"
import { contentGuideRevision, marketSummary, newestPermitted } from "./market_checks.ts"
import { LoadMarkets } from "./markets.ts"
import { BooleanValue, checkTAGUri, FalseValue } from "./cg_common.ts"
import { ValidateBroadcastEvent, ValidateSchedule } from "./cg_schedule_checks.ts"
import { CheckProgramInformation } from "./cg_program_information_checks.ts"
import { CheckGroupInformation, CheckGroupInformationNowNext } from "./cg_group_information_checks.ts"
import { checkNextPageResults, checkPageSize, pageResults } from "./cg_pagination_checks.ts"
import type { ContentGuideReferences } from "./cg_common.ts"
import type { EventTiming, InstanceDescriptionRule } from "./cg_schedule_checks.ts"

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

import type { LoadedVersionInfo } from "./slr_data_versions.ts"
import type { TVARevision } from "./revisions.ts"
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
	// the rules of an <InstanceDescription>, for the rules of the events in cg_schedule_checks.ts
	#instanceDescriptionRule: InstanceDescriptionRule = (VerifyType, InstanceDescription, timing, errs) =>
		this.#ValidateInstanceDescription(VerifyType, InstanceDescription, timing, errs)
	// what the rules in other modules get from the checker (issue #328)
	#references: ContentGuideReferences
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
		this.#references = Object.freeze({
			allowedGenres: this.#allowedGenres,
			allowedRatings: this.#allowedRatings,
			allowedCreditItemRoles: this.#allowedCreditItemRoles,
			knownCountries: this.#knownCountries,
			validateReferencedAit: (element: XmlElement, role: string, errs: ErrorList, reference?: AIT_Reference) => this.#validateReferencedAit(element, role, errs, reference),
			validateContentGuide: (Location: XmlElement, requestUrl: string, requestType: string, errs: ErrorList, options: CG_Validator_Options) =>
				this.validateContentGuide(Location, requestUrl, requestType, errs, options),
		})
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
		checkTAGUri(OnDemandProgram, errs, "OD007")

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
					ValidateBroadcastEvent(child, programCRIDs, plCRIDs, currentProgramCRID, requestType, errs, this.#instanceDescriptionRule)
					break
				case tva.e_Schedule:
					// eslint-disable-next-line no-case-declarations
					const thisServiceIdRef = ValidateSchedule(child, programCRIDs, plCRIDs, currentProgramCRID, requestType, errs, this.#instanceDescriptionRule)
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
				CheckProgramInformation(this.#references, ProgramDescription, programCRIDs, null, requestType, errs, options)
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
				// the structural groups are in the <GroupInformationTable>: a missing one is reported by CheckGroupInformationNowNext()
				// (NN001, A177r8 clause 6.5.4.4), not here as well
				CheckGroupInformationNowNext(this.#references, ProgramDescription, groupIds, requestType, errs)
				// eslint-disable-next-line no-case-declarations
				const currentProgramCRIDnn = CheckProgramInformation(this.#references, ProgramDescription, programCRIDs, groupIds, requestType, errs, options)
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
				// the structural groups are in the <GroupInformationTable>: a missing one is reported by CheckGroupInformationNowNext()
				// (NN001, A177r8 clause 6.5.4.4), not here as well
				CheckGroupInformationNowNext(this.#references, ProgramDescription, groupIds, requestType, errs)
				// eslint-disable-next-line no-case-declarations
				const currentProgramCRIDsw = CheckProgramInformation(this.#references, ProgramDescription, programCRIDs, groupIds, requestType, errs, options)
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
				CheckProgramInformation(this.#references, ProgramDescription, programCRIDs, null, requestType, errs, options)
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
				CheckGroupInformation(this.#references, ProgramDescription, requestType, groupIds, errs, options)
				CheckProgramInformation(this.#references, ProgramDescription, programCRIDs, groupIds, requestType, errs, options)
				this.#CheckProgramLocation(ProgramDescription, programCRIDs, null, requestType, errs)
				break
			case CG_REQUEST_BS_CATEGORIES:
				// box set categories response (6.8.2.3) has <GroupInformationTable> element
				checkTopElementsAndCardinality(ProgramDescription, [{ name: tva.e_GroupInformationTable }], tvaEC.ProgramDescription, false, errs, "CG061")
				CheckGroupInformation(this.#references, ProgramDescription, requestType, null, errs, options)
				break
			case CG_REQUEST_BS_LISTS:
				// box set lists response (6.8.3.3) has <GroupInformationTable> element
				checkTopElementsAndCardinality(ProgramDescription, [{ name: tva.e_GroupInformationTable }], tvaEC.ProgramDescription, false, errs, "CG071")
				CheckGroupInformation(this.#references, ProgramDescription, requestType, null, errs, options)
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
				CheckGroupInformation(this.#references, ProgramDescription, requestType, groupIds, errs, options)
				CheckProgramInformation(this.#references, ProgramDescription, programCRIDs, groupIds, requestType, errs, options)
				this.#CheckProgramLocation(ProgramDescription, programCRIDs, null, requestType, errs)
				break
		}
		if (nextPage) checkNextPageResults(ProgramDescription, requestType, errs)
		// the number of results of a page (A177 clause 6.9)
		checkPageSize(ProgramDescription, requestType, errs, options, documentUrl)
		// the request of the document (issue #163): without its URL, the checks that depend on it and apply to this document
		// are recorded as not made (ErrorList.checksNotMade, #271); with it, the request type is compared with the URL (REQ002)
		if (!documentUrl) {
			const notChecked: string[] = []
			let groups = 0
			ProgramDescription.getAnyNs(tva.e_GroupInformationTable)?.forEachNamedChildElement(tva.e_GroupInformation, () => groups++)
			if (requestType == CG_REQUEST_BS_CONTENTS && groups > 1)
				notChecked.push(`the format of the Box Set Contents request, of which a paginated response has only one ${tva.e_GroupInformation.elementize()} (GIC113)`)
			const page = pageResults(ProgramDescription, requestType)
			if (page && page.results > dvbi.MAX_PAGE_RESULTS) notChecked.push(`the page_size of the request: the limit of ${dvbi.MAX_PAGE_RESULTS} results is applied (VP031)`)
			notChecked.push(...requestChecksNotMade(ProgramDescription, requestType))
			reportNoRequest(notChecked, errs)
		} else {
			// the length of the URL of the document given (issue #237)
			checkOutermostUrlLength(documentUrl, CG.root as XmlElement, errs)
			checkTypeAgainstURL(requestType, documentUrl, CG.root as XmlElement, errs)
			// the response against the parameters of its request (issue #173)
			checkAgainstRequest(ProgramDescription, requestType, documentUrl, errs)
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
					const expected = endpointContentType(requestType, options)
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
