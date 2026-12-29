/**
 * request_checks.ts
 *
 *  DVB-I-tools
 *  Copyright (c) 2026, Paul Higgs
 *  BSD-2-Clause license, see LICENSE.txt file
 *
 * A DVB-I document is the response to a request, and some of its rules depend on that request: the image variants a market
 * requires, the format of a Box Set Contents request, the page_size of a paginated request (issue #163). The request is the
 * URL the document was requested with: the url= of a GET or a POST, the URL or the Requested from field of the /check form,
 * or the URL the validator built when it traversed. A document without it (POSTed without url=, or uploaded without
 * Requested from) is validated without those rules, and its results say which were not made (ErrorList.checksNotMade, issue
 * #271). A content guide response is checked against its request type and the parameters of its request (REQ002-REQ009,
 * issues #163, #173, moved here from cg_check.ts by issue #328). The response a document came in, when it has one, is checked
 * too (RSP001, issue #172)
 */

import type { XmlElement } from "libxml2-wasm"

import { tva } from "dvb-i-common/internal/TVA_definitions.ts"
import type { CG_Validator_Options } from "./cg_check.ts"

import ErrorList, { WARNING } from "./error_list.ts"
import { isOutermostDocument } from "./safe_fetch.ts"

// initialise string formatting extensions
import "dvb-i-common/internal/string_extensions.ts"

export const REQUEST_KEY = "request"

// the types of content guide request (A177r8 clause 6)
export const CG_REQUEST_SCHEDULE_TIME = "Time"
export const CG_REQUEST_SCHEDULE_NOWNEXT = "NowNext"
export const CG_REQUEST_SCHEDULE_WINDOW = "Window"
export const CG_REQUEST_PROGRAM = "ProgInfo"
export const CG_REQUEST_MORE_EPISODES = "MoreEpisodes"
export const CG_REQUEST_BS_CATEGORIES = "bsCategories"
export const CG_REQUEST_BS_LISTS = "bsLists"
export const CG_REQUEST_BS_CONTENTS = "bsContents"
/** the types of content guide request, one of which doValidateContentGuide() is given (A177r8 clause 6) */
export const CG_REQUEST_TYPES: readonly string[] = Object.freeze([
	CG_REQUEST_SCHEDULE_TIME,
	CG_REQUEST_SCHEDULE_NOWNEXT,
	CG_REQUEST_SCHEDULE_WINDOW,
	CG_REQUEST_PROGRAM,
	CG_REQUEST_MORE_EPISODES,
	CG_REQUEST_BS_CATEGORIES,
	CG_REQUEST_BS_LISTS,
	CG_REQUEST_BS_CONTENTS,
])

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
const requestClause = (requestType: string): string => REQUEST_CLAUSES[requestType] ?? "A177r8 clause 6.1"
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
export const responseClause = (requestType: string): string => RESPONSE_CLAUSES[requestType] ?? "A177r8 clause 6.10.1"

/**
 * record the checks that depend on the request and were not made, as the URL the document was requested with is not known.
 * They describe the validation, not the document, so they are kept with the results (ErrorList.checksNotMade) and are not a
 * finding (issue #271, which replaced REQ001). They are recorded for the outermost document only (a traversed document
 * always has the URL the validator requested it with), and only when at least one such check applies to the document
 *
 * @param {string[]}  checks  the checks not made, each described with the codes it would have given
 * @param {ErrorList} errs    the results of the validation
 */
export function reportNoRequest(checks: string[], errs: ErrorList): void {
	if (checks.length == 0 || !isOutermostDocument()) return
	errs.checksNotMade = [...(errs.checksNotMade ?? []), ...checks]
}

// the response a document came in (issue #172): its headers, which some rules apply to. A value of the document, given by
// the routes for a document given by URL, and by the traversal for a traversed document. A POSTed document has none
export type DocumentResponse = Readonly<{
	contentType: string | null // the Content-Type header
	expires: string | null // the Expires header
	cacheControl: string | null // the Cache-Control header
}>

// the response of a retrieval, as a DocumentResponse
export const documentResponseOf = (response: { contentType: string | null; expires: string | null; cacheControl: string | null }): DocumentResponse =>
	Object.freeze({ contentType: response.contentType, expires: response.expires, cacheControl: response.cacheControl })

// the media type of a Content-Type, without its parameters (e.g. "; charset=utf-8"), in lower case
export const mediaTypeOf = (contentType: string | null | undefined): string => (contentType ?? "").split(";")[0].trim().toLowerCase()

// the media types of a service list (A177r8 clause 5.1.2): application/xml, or application/vnd.dvb.dvbisl+xml "in
// certain situations such as" a device that is not identified as a DVB-I client. That is only an example, so both are accepted
// whatever User-Agent the validator sent (issue #208)
const SERVICE_LIST_MEDIA_TYPES = ["application/xml", "application/vnd.dvb.dvbisl+xml"]

/**
 * the Content-Type of a service list (RSP001, issue #172): "A Service List shall be made available using HTTP ... using
 * the Media Type application/xml, however in certain situations such as the Service List being provided to a device that is
 * not identified as a DVB-I client according to clause 4.6.2, the Media Type may be application/vnd.dvb.dvbisl+xml"
 *
 * @param {DocumentResponse} response  the response the service list came in
 * @param {string}           url       the URL it was retrieved from, for the message
 * @param {XmlElement}       root      the root element of the service list
 * @param {ErrorList}        errs      where the finding is reported
 */
export function checkServiceListResponse(response: DocumentResponse, url: string | undefined, root: XmlElement, errs: ErrorList): void {
	if (SERVICE_LIST_MEDIA_TYPES.includes(mediaTypeOf(response.contentType))) return
	errs.addError({
		code: "RSP001",
		message: `the service list${url ? ` ${url.quote()}` : ""} is delivered with Content-Type ${(response.contentType ?? "(none)").quote()}, not ${SERVICE_LIST_MEDIA_TYPES.map((t) => t.quote()).join(" or ")}`,
		line: root.line,
		key: "Content-Type",
		clause: "A177r8 clause 5.1.2",
		description:
			"A Service List shall be made available using HTTP using the Media Type application/xml, or application/vnd.dvb.dvbisl+xml for a device that is not identified as a DVB-I client",
	})
}

// an XML media type: application/xml, text/xml, or a type with the +xml suffix (RFC 7303)
const isXMLMediaType = (mediaType: string): boolean => ["application/xml", "text/xml"].includes(mediaType) || mediaType.endsWith("+xml")

/**
 * the Content-Type of a service list registry response (RSP003, issue #172). A177r8 clause 5.1.3.2 does not give a media
 * type, but the "Query response shall be in the form of an XML document", so one that is not delivered as XML is a warning
 *
 * @param {DocumentResponse} response  the response
 * @param {string}           url       the URL of the query, for the message
 * @param {XmlElement}       root      the root element of the response
 * @param {ErrorList}        errs      where the finding is reported
 */
export function checkRegistryResponse(response: DocumentResponse, url: string | undefined, root: XmlElement, errs: ErrorList): void {
	if (isXMLMediaType(mediaTypeOf(response.contentType))) return
	errs.addError({
		type: WARNING,
		code: "RSP003",
		message: `the service list registry response${url ? ` to ${url.quote()}` : ""} is delivered with Content-Type ${(response.contentType ?? "(none)").quote()}, which is not an XML media type (such as "application/xml")`,
		line: root.line,
		key: "Content-Type",
		clause: "A177r8 clause 5.1.3.2",
		description: "The query response shall be in the form of an XML document",
	})
}

/**
 * the Content-Type of a content guide response, against the @contentType of the endpoint it was requested from (RSP002,
 * issue #172). A177 gives no media type for content guide responses, but the service list declares the type of each
 * endpoint (the required @contentType of ScheduleInfoEndpoint, ProgramInfoEndpoint, GroupInfoEndpoint and
 * MoreEpisodesEndpoint)
 *
 * @param {string | null} contentType  the Content-Type of the response
 * @param {string}        expected     the @contentType of the endpoint
 * @param {string}        url          the URL of the request, for the message
 * @param {XmlElement}    Location     the element of the referring document, for the report
 * @param {ErrorList}     errs         where the finding is reported
 */
export function checkContentGuideResponse(contentType: string | null, expected: string, url: string, Location: XmlElement, errs: ErrorList): void {
	if (mediaTypeOf(contentType) == mediaTypeOf(expected)) return
	errs.addError({
		type: WARNING,
		code: "RSP002",
		clause: "A177r8 clause 5.5.7, table 20",
		message: `the response to ${url.quote()} is delivered with Content-Type ${(contentType ?? "(none)").quote()}, not the ${expected.quote()} that the service list gives for its endpoint`,
		fragment: Location,
		key: "Content-Type",
		description: "The @contentType of a content guide endpoint in the service list gives the media type of its responses",
	})
}

/**
 * the Content-Type of a playlist (RSP004, issue #174): the @contentType of the UriBasedLocation that refers to it, for a
 * traversed playlist, or the media type of a playlist (A177r8bis clause 5.2.7.2: application/vnd.dvb.dash-playlist+xml, and
 * application/xml before A177r8), for one given by URL
 *
 * @param {DocumentResponse} response  the response the playlist came in
 * @param {string}           expected  the media type it should have
 * @param {boolean}          signalled true if the media type is the @contentType of the reference
 * @param {string}           url       the URL it was retrieved from, for the message
 * @param {XmlElement}       root      the root element of the playlist
 * @param {ErrorList}        errs      where the finding is reported
 */
export function checkPlaylistResponse(response: DocumentResponse, expected: string, signalled: boolean, url: string | undefined, root: XmlElement, errs: ErrorList): void {
	if (mediaTypeOf(response.contentType) == mediaTypeOf(expected)) return
	errs.addError({
		type: WARNING,
		code: "RSP004",
		message: `the playlist${url ? ` ${url.quote()}` : ""} is delivered with Content-Type ${(response.contentType ?? "(none)").quote()}, not ${expected.quote()}${signalled ? ", the @contentType of the UriBasedLocation that refers to it" : ""}`,
		line: root.line,
		key: "Content-Type",
		clause: "A177r8 clause 5.2.7.2",
		description: "The @contentType of the UriBasedLocation gives the media type of a playlist: application/vnd.dvb.dash-playlist+xml (application/xml before A177r8)",
	})
}

/**
 * the @contentType of the endpoint that a request of a type is made to, from the service list that refers to the
 * content guide (issue #172)
 *
 * @param {string}               requestType  the type of request
 * @param {CG_Validator_Options} options      the endpoints of the document
 * @returns {string | undefined} the @contentType, or undefined when it is not known
 */
export function endpointContentType(requestType: string, options: CG_Validator_Options): string | undefined {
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
export function checkTypeAgainstURL(requestType: string, documentUrl: string, root: XmlElement, errs: ErrorList): void {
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
export function checkAgainstRequest(ProgramDescription: XmlElement, requestType: string, documentUrl: string, errs: ErrorList): void {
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
			if (requestType == CG_REQUEST_SCHEDULE_TIME) checkScheduleWindow(schedules, params, report)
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
 * the checks of checkAgainstRequest() that apply to a response, recorded as not made when its URL is not known: only those with
 * something in the response to check
 *
 * @param {XmlElement} ProgramDescription  the <ProgramDescription> of the response
 * @param {string}     requestType         the type of request
 * @returns {string[]} the checks not made, each with its codes
 */
export function requestChecksNotMade(ProgramDescription: XmlElement, requestType: string): string[] {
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
function checkScheduleWindow(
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
