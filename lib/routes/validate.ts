/**
 * validate.ts
 *
 *  DVB-I-tools
 *  Copyright (c) 2021-2026, Paul Higgs
 *  BSD-2-Clause license, see LICENSE.txt file
 *
 * The /validate_* endpoints: validate a document given by URL (GET) or in the request body (POST), and report the
 * results as HTML or, for the _json endpoints, as JSON
 */

import express from "express"

import { MODE_SL, MODE_PL, MODE_CG, MODE_SLR, MODE_AIT } from "../ui.ts"
import { CG_REQUEST_BS_CONTENTS } from "dvb-i-validator/internal/request_checks.ts"
import { boxSetRequest } from "dvb-i-validator/internal/box_set_format.ts"
import ErrorList from "dvb-i-validator/internal/error_list.ts"
import type { ValidationOptions } from "dvb-i-validator/internal/safe_fetch.ts"
import archiveDocument from "dvb-i-validator/internal/document_archive.ts"
import { createPrefix } from "../archive_prefix.ts"
import type { ValidatorConfig } from "../config.ts"
import type { ValidatorServices } from "../services.ts"
import { checkMethod, documentUrlOf, getDocument, imageVariantOf, recordOutcome, recordUserAgent, report, requestFromQuery } from "./request_handling.ts"
import { isHTTPURL } from "dvb-i-common/internal/pattern_checks.ts"
import type { DocumentResponse } from "dvb-i-validator/internal/request_checks.ts"

// initialise string formatting extensions
import {} from "dvb-i-common/internal/string_extensions.ts"

// a document to validate may be sent as the body of a POST, up to the largest document the server accepts (the setting
// server.maxDocumentBytes, 10 MB by default, issue #147). A larger one is answered with 413
export const xmlBody = (maxBytes: number): express.RequestHandler => express.raw({ type: "application/xml", limit: maxBytes })

// validates a document with the choices of the request, the URL it was requested with (the url= of a GET or a POST), and for
// a GET the response it came in (issue #172)
type Validation = (
	document: string | Uint8Array,
	errs: ErrorList,
	options: ValidationOptions,
	req: express.Request,
	documentUrl: string | undefined,
	documentResponse: DocumentResponse | undefined
) => Promise<void>

/**
 * validate a document given by URL (GET) or in the request body (POST), and send the results
 *
 * @param {express.Request}  req           the request
 * @param {express.Response} res           the response
 * @param {string}           mode          the type of document (MODE_SL, ...), for the archive
 * @param {Validation}       validate      validates the document
 * @param {ValidatorConfig}  config        the configuration: the default market, and the message of the day for the HTML page
 * @param {boolean}          jsonResponse  JSON (the _json endpoints) rather than HTML
 * @param {object}           traversal     for a document that can traverse: whether the server allows traversal
 */
async function validateDocument(
	req: express.Request,
	res: express.Response,
	mode: string,
	validate: Validation,
	config: ValidatorConfig,
	jsonResponse: boolean,
	traversal?: { allowed: boolean }
): Promise<void> {
	if (!checkMethod(req, res)) return
	const errs = ErrorList.withMarkup()
	const log_prefix = createPrefix(req, mode)
	// the request is checked first, so a document is not retrieved for a request that is not valid
	let request = requestFromQuery(req, config, log_prefix, errs, traversal)
	// the image variant of the URL applies to the requests for service lists, registry responses and content guides, and
	// must be one of table 8 of A177 (issue #153)
	// the URL of the document: for a GET, the URL to retrieve; for a POST, the URL the document was requested with, which is
	// context only and never retrieved (issue #163). Both give the request that the rules of the document depend on
	let documentUrl = documentUrlOf(req)
	if (request.options && req.method == "POST" && documentUrl && !isHTTPURL(documentUrl))
		request = { parseErr: [`the url ${documentUrl.quote()} of a POST must be the http(s) URL the document was requested with`], status: 400 }
	if (request.options) {
		// the JSON results always have the details of the images (issue #203)
		if (jsonResponse) request.options.imageDetails = true
		if (![MODE_SL, MODE_SLR, MODE_CG].includes(mode)) request.options.imageVariant = undefined
		else {
			const variant = imageVariantOf(documentUrl)
			if (variant.parseErr) request = { parseErr: variant.parseErr, status: 400 }
		}
	}
	// for a Box Set Contents request, the URL has the default format when it has none, and a format that is not paginated or
	// grouped is refused (A177 clause 6.8.4.2, issue #162)
	if (request.options && documentUrl && mode == MODE_CG && req.query.type == CG_REQUEST_BS_CONTENTS) {
		const boxSet = boxSetRequest(documentUrl)
		if (boxSet.parseErr) request = { parseErr: boxSet.parseErr, status: 400 }
		else documentUrl = boxSet.url
	}
	const { document, parseErr, response } = request.options
		? await getDocument(req, documentUrl, request.options)
		: { document: undefined, parseErr: request.parseErr, response: undefined }

	if (document && request.options) await validate(document, errs, request.options, req, documentUrl, response)
	if (request.options) recordUserAgent(errs, request.options, response != undefined)
	recordOutcome(res, errs, parseErr)
	if (request.parseErr && request.status) res.status(request.status)
	await report(req, res, jsonResponse, errs, config.motd, parseErr)
	archiveDocument(errs, log_prefix, true)
	res.end()
}

/**
 * the /validate_* endpoints of the document types the server offers
 *
 * @param {ValidatorConfig}   config    the configuration
 * @param {ValidatorServices} services  the checkers
 * @returns {express.Router} the router
 */
export function validateRouter(config: ValidatorConfig, services: ValidatorServices): express.Router {
	const router = express.Router()
	const { slcheck, plcheck, cgcheck, slrcheck, aitcheck } = services
	const { allowTraversal } = config
	const XML_BODY = xmlBody(config.maxDocumentBytes)

	// the HTML and JSON endpoints of a document type
	const endpoints = (path: string, mode: string, validate: Validation, traversal?: { allowed: boolean }) => {
		router.all(path, XML_BODY, (req: express.Request, res: express.Response) => validateDocument(req, res, mode, validate, config, false, traversal))
		router.all(`${path}_json`, XML_BODY, (req: express.Request, res: express.Response) => validateDocument(req, res, mode, validate, config, true, traversal))
	}
	const traversal = { allowed: allowTraversal }

	// the URL of a service list is a value of the document, for the image variants that a market requires (issue #153)
	if (config.features.sl)
		endpoints(
			"/validate_sl",
			MODE_SL,
			(document, errs, options, _req, documentUrl, documentResponse) => slcheck!.doValidateServiceList(document, errs, { ...options, documentUrl, documentResponse }),
			traversal
		)
	if (config.features.pl)
		endpoints("/validate_pl", MODE_PL, (document, errs, options, _req, documentUrl, documentResponse) =>
			plcheck!.doValidatePlaylist(document, errs, { ...options, documentUrl, documentResponse })
		)
	// the content guide request type (Time, NowNext, ...) is the type query parameter, and the URL of the document is a value of
	// the document, for the rules that depend on the request (issue #162)
	if (config.features.cg)
		endpoints("/validate_cg", MODE_CG, (document, errs, options, req, documentUrl) =>
			cgcheck!.doValidateContentGuide(document, req.query.type as string, errs, { ...options, documentUrl })
		)
	if (config.features.slr)
		endpoints(
			"/validate_slr",
			MODE_SLR,
			(document, errs, options, _req, documentUrl, documentResponse) => slrcheck!.doValidateServiceListRegistry(document, errs, { ...options, documentUrl, documentResponse }),
			traversal
		)
	// how the XML AIT is used (linked, deeplink or template) is the role query parameter
	if (config.features.ait)
		endpoints("/validate_ait", MODE_AIT, (document, errs, options, req, documentUrl, documentResponse) =>
			aitcheck!.doValidateXmlAit(document, req.query.role as string | undefined, errs, { ...options, documentUrl, documentResponse })
		)
	return router
}
