/**
 * cg_pagination_checks.ts
 *
 *  DVB-I-tools
 *  Copyright (c) 2021-2026, Paul Higgs
 *  BSD-2-Clause license, see LICENSE.txt file
 *
 * The rules of a paginated content guide response (A177r8 clause 6.9, issue #328, from cg_check.ts): the number of results of
 * a page against the page_size of its request and the numOfItems of its response, and the next page that a page refers to,
 * which is followed with traversal (CG_Pagination)
 */

import type { XmlElement } from "libxml2-wasm"

import { tva } from "dvb-i-common/internal/TVA_definitions.ts"
import { dvbi } from "dvb-i-common/internal/DVB-I_definitions.ts"
import ErrorList from "./error_list.ts"
import { currentRequest } from "./safe_fetch.ts"
import { nestedTraversal } from "./traversal.ts"
import { paginationWithImageVariant } from "./image_variants.ts"
import { FORMAT_GROUPED } from "./box_set_format.ts"
import { CG_REQUEST_MORE_EPISODES, CG_REQUEST_BS_CATEGORIES, CG_REQUEST_BS_LISTS, CG_REQUEST_BS_CONTENTS } from "./request_checks.ts"
import type { CG_Validator_Options } from "./cg_check.ts"
import type { ContentGuideReferences } from "./cg_common.ts"

// initialise string formatting extensions
import {} from "dvb-i-common/internal/string_extensions.ts"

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

/**
 * the results of a page of a paginated response (A177 clause 6.9): its programmes (More Episodes, Box Set Contents), or
 * the groups that are members of the parent group (Box Set Categories: the categories; Box Set Lists: the box sets)
 *
 * @param {XmlElement} ProgramDescription  the <ProgramDescription> of the page
 * @param {string}     requestType         the type of request of the page
 * @returns {object | undefined} the number of results and what they are, or undefined for a request type that is not paginated
 */
export function pageResults(ProgramDescription: XmlElement, requestType: string): { results: number; kind: string } | undefined {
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
export function checkPageSize(ProgramDescription: XmlElement, requestType: string, errs: ErrorList, options: CG_Validator_Options, documentUrl: string | undefined): void {
	const page = pageResults(ProgramDescription, requestType)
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
export function checkNextPageResults(ProgramDescription: XmlElement, requestType: string, errs: ErrorList): void {
	const page = pageResults(ProgramDescription, requestType)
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
 * @param {ContentGuideReferences} refs  what the checker loads, and its rules that are not moved
 * @param {XmlElement}           GroupInformation  the group that carries the pagination links
 * @param {string}               requestType       the type of request of this page, which is that of the next page
 * @param {string}               label             a printable name of the request type
 * @param {ErrorList}            errs              the results of this page
 * @param {CG_Validator_Options} options           the endpoints of this page, which are those of the next page
 */
export function traverseNextPage(
	refs: ContentGuideReferences,
	GroupInformation: XmlElement,
	requestType: string,
	label: string,
	errs: ErrorList,
	options: CG_Validator_Options | undefined
): void {
	if (!currentRequest().traverse) return
	GroupInformation.getAnyNs(tva.e_BasicDescription)?.forEachNamedChildElement(tva.e_RelatedMaterial, (rm) => {
		if (getHowRelated(rm) != dvbi.PAGINATION_NEXT_URI) return
		// with the image variant of the validation, which the server should have kept (issue #153)
		const pageURL = getMediaUri(rm),
			nextURL = pageURL ? paginationWithImageVariant(pageURL, rm, errs) : null
		if (!nextURL) return
		const pageErrs = nestedTraversal(errs, nextURL, requestType, `${label} (next page)`, true)
		if (pageErrs) refs.validateContentGuide(rm, nextURL, requestType, pageErrs, { ...options, nextPage: true })
	})
}
