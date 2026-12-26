/**
 * URL_length.ts
 *
 *  DVB-I-tools
 *  Copyright (c) 2026, Paul Higgs
 *  BSD-2-Clause license, see LICENSE.txt file
 *
 * The length of the URL of a request to a Service List server or a Content Guide server (A177r8 clause 6.2.2, issue #237):
 * "The maximum length of a fully qualified web service URL including parameters shall not exceed 2 048 characters". A longer
 * URL is a warning, as a server or a client may still handle it: the validator requests a URL of any length when it traverses
 */

import type { XmlElement } from "libxml2-wasm"

import ErrorList, { WARNING } from "./error_list.ts"
import { isOutermostDocument } from "./safe_fetch.ts"

// initialise string formatting extensions
import {} from "dvb-i-common/internal/string_extensions.ts"

export const MAX_URL_LENGTH = 2048

const CLAUSE = "A177r8 clause 6.2.2"
const KEY = "URL length"

// a URL, shortened for a message
const shortened = (url: string) => `${url.slice(0, 80)}…`.quote()

/**
 * a web service URL given in a document, such as an endpoint of a Content Guide Source or the URI of a service list (URL001)
 *
 * @param {string}     url      the URL
 * @param {XmlElement} element  the element that gives it
 * @param {string}     what     what the URL is, for the message
 * @param {ErrorList}  errs     where the finding is reported
 */
export function checkDocumentUrlLength(url: string, element: XmlElement, what: string, errs: ErrorList): void {
	if (url.length <= MAX_URL_LENGTH) return
	errs.addError({
		type: WARNING,
		code: "URL001",
		message: `${what} has ${url.length} characters, more than the ${MAX_URL_LENGTH} of a web service URL (${shortened(url)})`,
		fragment: element,
		key: KEY,
		clause: CLAUSE,
		description:
			"The maximum length of a fully qualified web service URL including parameters shall not exceed 2 048 characters. It shall not be necessary to construct URLs in excess of this length to access any of the services provided by a Service List server or Content Guide Server.",
	})
}

/**
 * the URL that a document was requested with (URL002): reported in the results of that document, for a document that the
 * validator traversed into (a URL it built from the referring document, as a client would) or, for the document given, its url=
 *
 * @param {string | undefined} url   the URL the document was requested with
 * @param {ErrorList}          errs  the results of that document
 * @param {number}             line  the line to report it at, if any
 */
export function checkRequestUrlLength(url: string | undefined, errs: ErrorList, line?: number): void {
	if (!url || url.length <= MAX_URL_LENGTH) return
	errs.addError({
		type: WARNING,
		code: "URL002",
		message: `the URL that the document was requested with has ${url.length} characters, more than the ${MAX_URL_LENGTH} of a web service URL (${shortened(url)})`,
		...(line ? { line } : {}),
		key: KEY,
		clause: CLAUSE,
		description:
			"The maximum length of a fully qualified web service URL including parameters shall not exceed 2 048 characters. It shall not be necessary to construct URLs in excess of this length to access any of the services provided by a Service List server or Content Guide Server.",
	})
}

/**
 * the URL of the document given (url=, or Requested from), which a traversed document has already been checked for when
 * the validator requested it (in nestedTraversal())
 *
 * @param {string | undefined} url   the URL the document was requested with
 * @param {XmlElement}         root  the root element of the document
 * @param {ErrorList}          errs  where the finding is reported
 */
export function checkOutermostUrlLength(url: string | undefined, root: XmlElement, errs: ErrorList): void {
	if (isOutermostDocument()) checkRequestUrlLength(url, errs, root.line)
}
