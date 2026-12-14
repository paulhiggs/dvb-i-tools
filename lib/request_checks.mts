/**
 * request_checks.mts
 *
 *  DVB-I-tools
 *  Copyright (c) 2026, Paul Higgs
 *  BSD-2-Clause license, see LICENSE.txt file
 *
 * A DVB-I document is the response to a request, and some of its rules depend on that request: the image variants a market
 * requires, the format of a Box Set Contents request, the page_size of a paginated request (issue #163). The request is the
 * URL the document was requested with: the url= of a GET or a POST, the URL or the Requested from field of the /check form,
 * or the URL the validator built when it traversed. A document without it (POSTed without url=, or uploaded without
 * Requested from) is validated without those rules, and its results say so (REQ001). The response a document came in, when
 * it has one, is checked too (RSP001, issue #172)
 */

import type { XmlElement } from "libxml2-wasm"

import ErrorList, { INFORMATION, WARNING } from "./error_list.mts"
import { isOutermostDocument } from "./safe_fetch.mts"

// initialise string formatting extensions
import {} from "./string-extensions.mts"

export const REQUEST_KEY = "request"

/**
 * report the checks that depend on the request and were not made, as the URL the document was requested with is not known
 * (REQ001). It is reported once, for the outermost document (a traversed document always has the URL the validator
 * requested it with), and only when at least one such check applies to the document
 *
 * @param {string[]}   checks  the checks not made, each described with the codes it would have given
 * @param {XmlElement} root    the root element of the document
 * @param {ErrorList}  errs    where the finding is reported
 */
export function reportNoRequest(checks: string[], root: XmlElement, errs: ErrorList): void {
	if (checks.length == 0 || !isOutermostDocument()) return
	errs.addError({
		type: INFORMATION,
		code: "REQ001",
		message: `the URL that this document was requested with is not known (it was sent without url=, or uploaded without Requested from), so these checks, which depend on the request, were not made: ${checks.join("; ")}`,
		line: root.line,
		key: REQUEST_KEY,
		description:
			"Give the URL the document was requested with as url= (for a POST to a /validate_* endpoint) or as Requested from (for a file on the /check form). It is not retrieved",
	})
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
