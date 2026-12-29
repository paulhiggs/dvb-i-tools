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
import { XmlDocument, type XmlElement } from "libxml2-wasm"

import { DefaultProperty } from "dvb-i-common/internal/utils.ts"

import { tva, tvaEC } from "dvb-i-common/internal/TVA_definitions.ts"
import { cgVersions, dvbi } from "dvb-i-common/internal/DVB-I_definitions.ts"

import { TVAschema, schemaURL } from "./validator_data_locations.ts"

import ErrorList, { WARNING, APPLICATION } from "./error_list.ts"
import { TRAVERSAL_LIMITS, traversalFinished, traversalSkipped, traversalStarted } from "./traversal.ts"
import { collectScheduleEvents } from "./schedule_coverage.ts"
import type { ScheduleWindow } from "./schedule_coverage.ts"
import { isHTTPURL } from "dvb-i-common/internal/pattern_checks.ts"
import { checkSignedResponse, signaturePolicyOf } from "./resource_checks.ts"
import type { ValidationOptions } from "./safe_fetch.ts"
import { keys } from "./common_errors.ts"
import { checkTopElementsAndCardinality, SchemaCheck, SchemaLoad, SchemaVersionCheck } from "./schema_checks.ts"
import { checkImageVariantRevision, refusedImageVariant } from "./image_variants.ts"
import { boxSetFormat } from "./box_set_format.ts"
import type { BoxSetFormat } from "./box_set_format.ts"
import { checkOutermostUrlLength } from "./URL_length.ts"
import { GetNodeLanguage } from "./multilingual_element.ts"
import archiveDocument from "./document_archive.ts"
import { StandardStatus } from "dvb-i-common/internal/globals.ts"
import {
	LoadRatings,
	LoadVideoCodecCS,
	LoadAudioCodecCS,
	LoadAudioPresentationCS,
	LoadAccessibilityPurpose,
	LoadAudioPurpose,
	LoadSubtitleCarriages,
	LoadSubtitleCodings,
	LoadSubtitlePurposes,
	LoadCredits,
} from "./classification_scheme_loaders.ts"
import { LoadGenres, LoadLanguages, LoadCountries } from "dvb-i-common/internal/reference_data_loaders.ts"
import { CaseInsensitiveSet } from "./case_insensitive_set.ts"
import type { ValidatorOptions } from "./sl_check.ts"
import type XmlAitCheck from "./ait_check.ts"
import type { AIT_Reference } from "./ait_check.ts"
import type { StatsType, LoadOptions } from "dvb-i-common/internal/globals.ts"

import {
	allowTraversal,
	currentRequest,
	currentValidation,
	deferRetrieval,
	documentRevision,
	retrieveTraversal,
	setDocumentRevision,
	setLanguageRegistry,
	ValidationScope,
} from "./safe_fetch.ts"
import {
	checkAgainstRequest,
	checkContentGuideResponse,
	checkTypeAgainstURL,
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
import { CheckProgramInformation } from "./cg_program_information_checks.ts"
import { CheckProgramLocation } from "./cg_program_location_checks.ts"
import { CheckGroupInformation, CheckGroupInformationNowNext } from "./cg_group_information_checks.ts"
import { checkNextPageResults, checkPageSize, pageResults } from "./cg_pagination_checks.ts"
import type { ContentGuideReferences } from "./cg_common.ts"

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
import type { TVARevision } from "dvb-i-common/internal/revisions.ts"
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
			knownLanguages: this.#knownLanguages,
			accessibilityPurposes: this.#accessibilityPurposes,
			allowedAudioSchemes: this.#allowedAudioSchemes,
			allowedVideoSchemes: this.#allowedVideoSchemes,
			audioPresentations: this.#audioPresentations,
			subtitleCarriages: this.#subtitleCarriages,
			subtitleCodings: this.#subtitleCodings,
			subtitlePurposes: this.#subtitlePurposes,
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

	/**
	 * validate a content guide response (A177 clause 6), and add the findings to errs. Its rules are those of the TV-Anytime
	 * revision of its namespace, and of the request it answers
	 *
	 * @param {string | Uint8Array} CGtext  the response: its bytes, which are decoded in the encoding that XML gives them
	 * @param {string} requestType          the request it answers, which the document does not say: one of CG_REQUEST_TYPES, such
	 *                                      as "Time" (a schedule for a time window), "NowNext", "ProgInfo" or "MoreEpisodes"
	 * @param {ErrorList} errs              where the findings are added. Use a new list for each document
	 * @param {CG_Validator_Options} options  the choices of the validation (ValidationOptions), and what is known about this
	 *                                      document: documentUrl, the URL of the request, which its parameters are checked
	 *                                      against, and the endpoints of the service list that refers to it
	 * @returns {Promise<void>} once the document, and any it traverses into, are validated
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
		setLanguageRegistry(this.#knownLanguages)
		// the choices of the whole validation: for a traversed document, those of the validation that traversed into it
		const request = currentRequest()

		if (!CGtext) {
			errs.addError({ type: APPLICATION, code: "CG000", message: "doValidateContentGuide() called with CGtext==null" })
			return
		}

		// 'using' disposes the document (WASM memory) on every exit from this method, including early returns and exceptions
		using CG = SchemaLoad(CGtext, errs, "CG001")
		if (!CG) return

		archiveDocument(errs, scope.depth == 0 ? request.log_prefix : undefined, false)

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
				CheckProgramLocation(this.#references, ProgramDescription, programCRIDs, null, requestType, errs)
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
				CheckProgramLocation(this.#references, ProgramDescription, programCRIDs, currentProgramCRIDnn, requestType, errs)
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
				CheckProgramLocation(this.#references, ProgramDescription, programCRIDs, currentProgramCRIDsw, requestType, errs)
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
				CheckProgramLocation(this.#references, ProgramDescription, programCRIDs, null, requestType, errs)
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
				CheckProgramLocation(this.#references, ProgramDescription, programCRIDs, null, requestType, errs)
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
				CheckProgramLocation(this.#references, ProgramDescription, programCRIDs, null, requestType, errs)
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
