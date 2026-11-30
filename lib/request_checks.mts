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
 * Requested from) is validated without those rules, and its results say so (REQ001)
 */

import type { XmlElement } from "libxml2-wasm"

import ErrorList, { INFORMATION } from "./error_list.mts"
import { isOutermostDocument } from "./safe_fetch.mts"

// initialise string formatting extensions
import {} from "./string-extensions.mts"

export const REQUEST_KEY = "request";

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
	if (checks.length == 0 || !isOutermostDocument()) return;
	errs.addError({
		type: INFORMATION,
		code: "REQ001",
		message: `the URL that this document was requested with is not known (it was sent without url=, or uploaded without Requested from), so these checks, which depend on the request, were not made: ${checks.join("; ")}`,
		line: root.line,
		key: REQUEST_KEY,
		description: "Give the URL the document was requested with as url= (for a POST to a /validate_* endpoint) or as Requested from (for a file on the /check form). It is not retrieved",
	});
}
