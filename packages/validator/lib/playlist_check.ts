/**
 * playlist_check.ts
 *
 *  DVB-I-tools
 *  Copyright (c) 2021-2026, Paul Higgs
 *  BSD-2-Clause license, see LICENSE.txt file
 *
 * Check a play list (A177r8bis clause 5.7.1). A playlist is given to /validate_pl or /check, or reached from the
 * UriBasedLocation of a DASH service instance of a service list validated with traversal (issue #174)
 */

import type { XmlDocument, XmlElement } from "libxml2-wasm"

import ErrorList, { APPLICATION, WARNING } from "./error_list.ts"
import { dvbi, slVersions } from "dvb-i-common/internal/DVB-I_definitions.ts"
import { InvalidURL, keys } from "./common_errors.ts"
import { SchemaCheck, SchemaVersionCheck, SchemaLoad } from "./schema_checks.ts"
import { LoadSLschemas, SL_GetSchema, SL_SchemaVersion } from "./sl_data_versions.ts"
import archiveDocument from "./document_archive.ts"
import { isHTTPURL } from "dvb-i-common/internal/pattern_checks.ts"
import { allowTraversal, currentRequest, deferRetrieval, retrieveTraversal, setDocumentRevision, ValidationScope } from "./safe_fetch.ts"
import { checkReferencedResource } from "./resource_checks.ts"
import { checkPlaylistResponse, documentResponseOf } from "./request_checks.ts"
import type { DocumentResponse } from "./request_checks.ts"
import { traversalFinished, traversalSkipped, traversalStarted } from "./traversal.ts"
import { FoundDocumentItems } from "./sl_check.ts"
import { marketSummary, newestPermitted, refusedRevision } from "./market_checks.ts"
import { LoadMarkets } from "./markets.ts"
import type { ValidationOptions } from "./safe_fetch.ts"

import type { StatsType, LoadOptions } from "dvb-i-common/internal/globals.ts"

// the choices of a playlist validation (see ValidationRequest), and the values of this playlist: the URL and the response it
// was retrieved from, and for a traversed playlist the @contentType of the UriBasedLocation that refers to it (issue #174)
export type PL_Validator_Options = ValidationOptions & { documentUrl?: string; documentResponse?: DocumentResponse; contentType?: string }

export default class PlaylistCheck {
	#numRequests

	constructor(opts: LoadOptions) {
		LoadSLschemas(opts)
		LoadMarkets(opts)
		this.#numRequests = 0
	}

	stats(): StatsType {
		return { numRequests: this.#numRequests }
	}

	/*private*/ #doSchemaVerification(Playlist: XmlDocument, errs: ErrorList, errCode: string, report_schema_version: boolean = true): boolean {
		const x = SL_GetSchema(Playlist.root.namespaceUri)
		if (x && x.schema) {
			SchemaCheck(Playlist, x.schema, x.filename, errs, `${errCode}:${SL_SchemaVersion(Playlist.root.namespaceUri)}`)
			if (report_schema_version) SchemaVersionCheck(Playlist, x.status, errs, `${errCode}:`, newestPermitted(SL_SchemaVersion(Playlist.root.namespaceUri)))
			return true
		}
		return false
	}

	/**
	 * validate a playlist, and add the findings to errs
	 *
	 * @param {string | Uint8Array} PLtext  the playlist: its bytes, which are decoded in the encoding that XML gives them
	 * @param {ErrorList} errs              where the findings are added. Use a new list for each document
	 * @param {PL_Validator_Options} options  the choices of the validation (ValidationOptions), and what is known about this
	 *                                      document: documentUrl and documentResponse, and contentType, the content type that the
	 *                                      service instance gives it
	 * @returns {Promise<void>} once the document is validated
	 */
	/*public*/ async doValidatePlaylist(PLtext: string | Uint8Array, errs: ErrorList, options: PL_Validator_Options = {}): Promise<void> {
		this.#numRequests++
		// collects any network work, performed once the rules below have been checked
		using scope = ValidationScope.open(options)
		const request = currentRequest()
		if (!PLtext) {
			errs.addError({
				type: APPLICATION,
				code: "PL000",
				message: "doValidatePlaylist() called with PLtext==null",
			})
			return
		}

		// 'using' disposes the document (WASM memory) on every exit from this method, including early returns and exceptions
		using PL = SchemaLoad(PLtext, errs, "PL001")
		if (!PL) return
		archiveDocument(errs, scope.depth == 0 ? request.log_prefix : undefined, false)

		if (PL.root.name !== dvbi.e_Playlist) {
			errs.addError({
				code: "PL004",
				message: `Root element is not ${dvbi.e_Playlist.elementize()}`,
				line: PL.root.line,
				key: keys.k_XSDValidation,
				clause: "A177r8 clause 5.7.1",
				description: `the root element of the play list XML instance document must be ${dvbi.e_Playlist.elementize()}`,
			})
			return
		}

		if (!PL.root.namespaceUri) {
			errs.addError({
				code: "PL003",
				message: `namespace is not provided for ${dvbi.e_Playlist.elementize()}`,
				line: PL.root.line,
				key: keys.k_XSDValidation,
				clause: "A177r8 clause 5.4.1",
				description: `the namespace for ${dvbi.e_Playlist.elementize()} is required to ensure appropriate syntax and semantic checking`,
			})
			return
		}

		const ns = PL.root.namespaceUri
		// the market settings of its revision apply to the findings of the playlist (issue #119)
		setDocumentRevision(SL_SchemaVersion(ns))
		// a revision that the market does not permit is reported, and the playlist is not validated (decision 29)
		if (refusedRevision(SL_SchemaVersion(ns), PL.root as XmlElement, errs)) return
		// the Content-Type of the response it came in, when it has one (issue #174): the @contentType of its reference, or the
		// media type of a playlist in its revision
		if (options.documentResponse) {
			const expected = options.contentType ?? (SL_SchemaVersion(ns) >= slVersions.r8 ? dvbi.CONTENT_TYPE_DVB_PLAYLIST : dvbi.old_CONTENT_TYPE_DVB_PLAYLIST)
			checkPlaylistResponse(options.documentResponse, expected, options.contentType != undefined, options.documentUrl, PL.root as XmlElement, errs)
		}

		if (!this.#doSchemaVerification(PL as XmlDocument, errs, "PL005", request.report_schema_version)) {
			errs.addError({
				code: "PL010",
				message: `Unsupported namespace ${ns.quote()}`,
				clause: "A177r8 clause 4.6.1.1, table 1c, and annex A.1",
				description:
					"The XML namespaces used in a Service List and all metadata endpoints signalled within shall be consistent with the DVB-I standard version signalled for that Service List.",
				key: keys.k_XSDValidation,
			})
			return
		}
		const Playlist = PL.root as XmlElement

		// <Playlist><PlaylistEntry>: the URL of a DVB-DASH MPD. In A177r8bis it is a uriWithVerificationPolicy, whose
		// @verificationPolicy is one of the signature policies of the service list that refers to the playlist (issue #174). It has
		// no @integrity, so the content digest check (PL013) only applies to one that the schema reports
		const documentInfo = new FoundDocumentItems(false)
		Playlist.forEachNamedChildElement(dvbi.e_PlaylistEntry, (PlaylistEntry) => {
			if (!isHTTPURL(PlaylistEntry.content))
				errs.addError(InvalidURL(PlaylistEntry.content, PlaylistEntry, dvbi.e_PlaylistEntry.elementize(), "PL012", "A177r8 clause 5.7.1, table 39"))
			checkReferencedResource(PlaylistEntry, documentInfo, errs, { digest: "PL013", policy: "PL014" })
		})

		// perform the deferred network work before the document is disposed (at the end of this method)
		await scope.finish()
		// the outermost validation reports how long it took, including the documents it traversed
		if (scope.depth == 0) {
			errs.timing = scope.timing()
			errs.images = scope.imageDetails()
			errs.market = marketSummary(scope.budget.request.market)
		}
	}

	/**
	 * validate a playlist that a service list refers to (issue #174), as a traversed document: retrieved after the rules of
	 * the service list have been checked, within the limits of the traversal
	 *
	 * @param {XmlElement} Location     the <URI> of the UriBasedLocation that refers to the playlist
	 * @param {string}     requestUrl   the URL of the playlist
	 * @param {string}     contentType  the @contentType of the UriBasedLocation
	 * @param {ErrorList}  errs         the results of the traversed playlist (from nestedTraversal())
	 */
	/* public */ validatePlaylist(Location: XmlElement, requestUrl: string, contentType: string, errs: ErrorList): void {
		const limited = allowTraversal(requestUrl)
		if (limited) {
			errs.addError({ code: limited.code, type: WARNING, message: limited.message, fragment: Location, key: keys.k_Traversal })
			traversalSkipped(errs)
			return
		}
		deferRetrieval(
			() => retrieveTraversal(requestUrl),
			async ({ refused, response: resp, error }) => {
				if (refused) {
					errs.addError({ code: refused.code, type: WARNING, message: refused.message, fragment: Location, key: keys.k_Traversal })
					traversalSkipped(errs)
					return
				}
				traversalStarted(errs)
				if (error) errs.addError({ code: "VPL001", message: `cannot traverse into ${Location.content}, error=${error}`, fragment: Location, key: keys.k_Traversal })
				if (resp) {
					if (resp.ok) await this.doValidatePlaylist(resp.buffer(), errs, { documentUrl: requestUrl, documentResponse: documentResponseOf(resp), contentType })
					else errs.addError({ code: "VPL002", message: `error with ${Location.content.quote()} - ${resp.status} ${resp.statusText}`, fragment: Location, key: keys.k_Traversal })
				}
				traversalFinished(errs)
			}
		)
	}
}
