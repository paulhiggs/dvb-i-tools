/**
 * request_handling.ts
 *
 *  DVB-I-tools
 *  Copyright (c) 2021-2026, Paul Higgs
 *  BSD-2-Clause license, see LICENSE.txt file
 *
 * Reading a validation request (the document, its choices) and writing the report, shared by the routes
 */

import express from "express"

import { drawResults, MARKET_MODES, MODE_CG, MODE_SL, MODE_SLR, MODE_URL } from "../ui.ts"
import type { FormState } from "../ui.ts"
import ErrorList, { INFORMATION } from "dvb-i-validator/internal/error_list.ts"
import { jsonResult } from "../JSON_results.ts"
import type { ResultMode } from "../JSON_results.ts"
import { keys } from "dvb-i-validator/internal/common_errors.ts"
import { safeFetch, IMAGE_CHECKING, currentFetchPolicy, parseTraversalLimit, requestUserAgent } from "dvb-i-validator/internal/safe_fetch.ts"
import type { ImageChecking, ValidationOptions } from "dvb-i-validator/internal/safe_fetch.ts"
import { NO_MARKET, chooseMarket, findMarket } from "dvb-i-validator/internal/markets.ts"
import type { MarketChoice } from "dvb-i-validator/internal/markets.ts"
import { chooseUserAgentRevision } from "dvb-i-validator/internal/user_agent.ts"
import type { ChosenRevision } from "dvb-i-validator/internal/user_agent.ts"
import { IMAGE_VARIANTS, isImageVariant, urlImageVariant } from "dvb-i-validator/internal/image_variants.ts"
import { documentResponseOf } from "dvb-i-validator/internal/request_checks.ts"
import type { DocumentResponse } from "dvb-i-validator/internal/request_checks.ts"

// initialise string formatting extensions
import {} from "dvb-i-common/internal/string_extensions.ts"

// a document to validate, or why it could not be obtained
// a document to validate, or why it could not be obtained, and for a document retrieved by URL, the response it came in
// (issue #172)
export type DocumentResult = { document?: string | Uint8Array; parseErr?: string[]; response?: DocumentResponse }

/**
 * the document to validate: retrieved from the url query parameter (GET), or the body of the request (POST)
 *
 * @param {express.Request} req  the request
 * @param {string}          url  for a GET, the URL to request: by default the url query parameter, which a route may have
 *                               completed (e.g. with the default format of a Box Set Contents request, issue #162)
 * @param {ValidationOptions} options  the choices of the validation, for the User-Agent of the request (issue #208)
 * @returns {DocumentResult} the document, or why it could not be obtained
 */
export async function getDocument(req: express.Request, url: string | undefined = req.query.url as string | undefined, options: ValidationOptions = {}): Promise<DocumentResult> {
	if (req.method == "GET") {
		const { response: resp, error } = await safeFetch(url as string, undefined, undefined, options)
		if (resp?.ok) return { document: resp.buffer(), response: documentResponseOf(resp) }
		if (resp) return { parseErr: [`error (${resp.status}:${resp.statusText}) handling ${url}`], response: documentResponseOf(resp) }
		return { parseErr: error ? [error] : undefined }
	}
	if (req.method == "POST") return { document: Buffer.isBuffer(req.body) ? req.body : undefined }
	return {}
}

const ALLOWED_VALIDATION_METHODS = ["GET", "POST"]

/**
 * reject requests to the validation endpoints that do not use an allowed HTTP method
 *
 * @param {express.Request}  req      the request
 * @param {express.Response} res      the response
 * @param {string[]}         allowed  the methods of the endpoint
 * @returns {boolean} true if the request method is allowed, otherwise a 405 response has been sent and the request should not be processed further
 */
export function checkMethod(req: express.Request, res: express.Response, allowed = ALLOWED_VALIDATION_METHODS): boolean {
	if (allowed.includes(req.method)) return true
	res
		.status(405)
		.set("Allow", allowed.join(", "))
		.type("text/plain")
		.send(`method ${req.method} is not allowed, use ${allowed.join(" or ")}`)
	return false
}

/**
 * how a request asks for referenced images to be checked: "no", "yes", "scaled", "colour" or "scaled-colour" (issue #179). For a /validate_* endpoint this is
 * the images query parameter (GET) or the X-images header (POST); for /check it is the images form field.
 * Anything else (including nothing) is "yes"
 */
export function imageChecking(value: unknown): ImageChecking {
	const v = typeof value == "string" ? value.toLowerCase() : ""
	return (IMAGE_CHECKING as string[]).includes(v) ? (v as ImageChecking) : "yes"
}
/**
 * a parameter of a /validate_* request: from the query, for a GET and for a POST (whose body is the document), as the two
 * differ only in where the document comes from (issue #163). For a POST, the X- header of the parameter (X-market,
 * X-traverse, X-max-traversal, …) is a deprecated alias, used only when the query does not have the parameter
 *
 * @param {express.Request} req   the request
 * @param {string}          name  the name of the parameter in the query, e.g. max_traversal (X-max-traversal)
 * @returns {string | undefined} its value, or undefined when it is not given
 */
const requestParameter = (req: express.Request, name: string): string | undefined => {
	const query = req.query?.[name]
	if (typeof query == "string") return query
	if (req.method != "POST") return undefined
	const header = req.header(`X-${name.replace(/_/g, "-")}`)
	return typeof header == "string" ? header : undefined
}
export const getImageChecking = (req: express.Request): ImageChecking => imageChecking(requestParameter(req, "images"))

/**
 * the URL of the document of a /validate_* request: for a GET, the URL to retrieve; for a POST, the URL the document in
 * the body was requested with, which is context only and never retrieved (issue #163)
 *
 * @param {express.Request} req  the request
 * @returns {string | undefined} the url query parameter, or undefined when it is not given
 */
export const documentUrlOf = (req: express.Request): string | undefined => (typeof req.query?.url == "string" && req.query.url.trim().length > 0 ? req.query.url.trim() : undefined)
const isTrue = (value: string | undefined): boolean => value != undefined && ["true", "on", "yes", "1"].includes(value.trim().toLowerCase())
const isFalse = (value: string | undefined): boolean => value != undefined && ["false", "off", "no", "0"].includes(value.trim().toLowerCase())

/**
 * read a limit on the depth of traversal: a positive whole number. A value above the server's limit is lowered to it
 * (validationRequest())
 *
 * @returns {number | undefined} the depth, or undefined if the value is not valid
 */
export function parseDepthLimit(value: string): number | undefined {
	const v = value.trim()
	return /^[1-9][0-9]*$/.test(v) ? Number(v) : undefined
}

// which checks of references against their signature policies a /check form asks for (the "signatureChecks" field)
export type SignatureChecks = "both" | "connection" | "signature" | "none"
export const SIGNATURE_CHECKS: SignatureChecks[] = ["both", "connection", "signature", "none"]
export function signatureChecks(value: unknown): SignatureChecks {
	const v = typeof value == "string" ? value.toLowerCase() : ""
	return (SIGNATURE_CHECKS as string[]).includes(v) ? (v as SignatureChecks) : "both"
}

/**
 * the market a /validate_* request is for (issue #119): market (GET) or X-market (POST), or the deprecated variants /
 * X-variants. "none" is no market, the A177 baseline, and nothing (or an empty value) is the default market of the
 * deployment (issue #209)
 *
 * @param {express.Request} req            the request
 * @param {MarketChoice}    markets  the default market of the deployment, and the markets it allows (issue #213)
 * @returns {object} the id of the market (undefined for none), or why the value cannot be used: a market that is not defined,
 *                   or not allowed
 */
export const getMarket = (req: express.Request, markets: MarketChoice): { market?: string; parseErr?: string[] } =>
	chooseMarket(requestParameter(req, "market") ?? requestParameter(req, "variants"), markets)

/**
 * the A177 revision in the User-Agent of a validation (issue #208), from the ua_revision of a /validate_* request or the
 * uaRevision field of /check. Nothing (or an empty value) is the default of the market or the configuration
 *
 * @param {string} value   the value of the request, if it has one
 * @param {string} market  the id of the market of the validation, if any, which must permit the revision
 * @returns {ChosenRevision} the revision, or "none", or why the value cannot be used
 */
export const userAgentRevision = (value: string | undefined, market: string | undefined): ChosenRevision =>
	chooseUserAgentRevision(value, currentFetchPolicy().userAgent.revision, market == undefined ? undefined : findMarket(market))
export const getUserAgentRevision = (req: express.Request, market: string | undefined): ChosenRevision => userAgentRevision(requestParameter(req, "ua_revision"), market)

/**
 * record the User-Agent of the requests of a validation, for its results, when it made any (issue #208)
 *
 * @param {ErrorList}         errs       the findings of the validation
 * @param {ValidationOptions} options    the choices of the validation
 * @param {boolean}           retrieved  the document itself was requested, before the validation started
 */
export function recordUserAgent(errs: ErrorList, options: ValidationOptions, retrieved: boolean): void {
	if (retrieved || errs.timing?.requests) errs.userAgent = requestUserAgent(options)
}

/**
 * the image variant of a validation (issue #153): the image_variant of the URL of the document, as a client gives it in
 * its request. Its value must be one of table 8 of A177r8 clause 5.2.8.2.1: another value is refused, and the document is
 * not requested
 *
 * @param {string} url  the URL of the document, when it is given by URL
 * @returns {object} the image variant (undefined for none), or why the URL's value cannot be used
 */
export function imageVariantOf(url: string | undefined): { imageVariant?: string; parseErr?: string[] } {
	const inURL = url ? urlImageVariant(url) : undefined
	if (inURL == undefined) return {}
	if (isImageVariant(inURL)) return { imageVariant: inURL }
	return {
		parseErr: [
			`the image_variant ${inURL.quote()} of the URL is not one of the image variants of A177 (clause 5.2.8.2.1, table 8): ${IMAGE_VARIANTS.map((v) => v.value).join(", ")}`,
		],
	}
}

// the choices for a validation, or why the request is not valid (with the HTTP status to answer with, when it is not 200)
export type RequestResult = { options: ValidationOptions; parseErr?: undefined } | { options?: undefined; parseErr: string[]; status?: number }

/**
 * the choices of a validation requested through a /validate_* endpoint, from the query, for a GET and for a POST (issue
 * #163; the X- headers named below are deprecated aliases for a POST):
 * - the market (market / X-market, or the deprecated variants / X-variants) and image checking (images / X-images). A market
 *   that is not defined is answered with 400, as the validation cannot be made for it
 * - the A177 revision in the User-Agent (ua_revision / X-ua-revision, issue #208). One that is unknown, or that the market does
 *   not permit, is answered with 400 too
 * - the image variant: the image_variant of the URL of the document (url=, for a POST the URL it was requested with), #153
 * - the details of the images checked in the HTML results: image_details=true (issue #203)
 * - turning off the checks of references against their signature policies: connection_certificates=false
 *   (X-connection-certificates) and response_signatures=false (X-response-signatures)
 * - for a document that can traverse (a service list or service list registry): traversal (traverse / X-traverse) and its
 *   limits (max_traversal / X-max-traversal, max_depth / X-max-depth)
 *
 * @param {express.Request} req         the request
 * @param {MarketChoice}    markets     the market when the request names none (issue #209), and the markets allowed (issue #213)
 * @param {string}          log_prefix  where the document is archived, if it is
 * @param {ErrorList}       errs        where a note is added when traversal is requested but not allowed
 * @param {object}          traversal   for a document that can traverse: whether the server allows traversal
 * @returns {RequestResult} the choices for the validation, or why a parameter is not valid
 */
export function requestFromQuery(req: express.Request, markets: MarketChoice, log_prefix: string | undefined, errs?: ErrorList, traversal?: { allowed: boolean }): RequestResult {
	const { market, parseErr } = getMarket(req, markets)
	if (parseErr) return { parseErr, status: 400 }
	const ua = getUserAgentRevision(req, market)
	if (ua.parseErr) return { parseErr: ua.parseErr, status: 400 }
	const options: ValidationOptions = {
		log_prefix,
		report_schema_version: true,
		market,
		uaRevision: ua.uaRevision,
		imageVariant: imageVariantOf(documentUrlOf(req)).imageVariant,
		images: getImageChecking(req),
		imageDetails: isTrue(requestParameter(req, "image_details")), // always for the _json endpoints (issue #203)
		aits: isTrue(requestParameter(req, "aits")),
		connectionCertificates: !isFalse(requestParameter(req, "connection_certificates")),
		responseSignatures: !isFalse(requestParameter(req, "response_signatures")),
	}
	if (!traversal || !isTrue(requestParameter(req, "traverse"))) return { options }

	if (!traversal.allowed) {
		errs?.addError({
			type: INFORMATION,
			code: "TRAV004",
			message: "traversal was requested, but is not allowed on this server (it is started without --allow_traversal), so referenced documents are not validated",
			key: keys.k_Traversal,
		})
		return { options }
	}
	const limit = requestParameter(req, "max_traversal")
	const maxTraversal = limit == undefined || limit.trim().length == 0 ? currentFetchPolicy().maxTraversalDocuments : parseTraversalLimit(limit)
	if (maxTraversal == undefined) {
		return { parseErr: [`the maximum number of documents to traverse must be a positive whole number or ${"unlimited".quote()}, not ${limit!.quote()}`] }
	}
	const depth = requestParameter(req, "max_depth")
	const maxTraversalDepth = depth == undefined || depth.trim().length == 0 ? undefined : parseDepthLimit(depth)
	if (depth != undefined && depth.trim().length > 0 && maxTraversalDepth == undefined) {
		return { parseErr: [`the maximum depth of traversal must be a positive whole number, not ${depth.quote()}`] }
	}
	return { options: { ...options, traverse: true, maxTraversal, maxTraversalDepth } }
}

// whether the market of the /check form applies to a type of document
export const hasMarket = (testtype: string): boolean => MARKET_MODES.includes(testtype)

/**
 * the choices of a validation requested with the /check form, from its fields (already checked)
 *
 * @param {FormState}       form          the choices made on the form
 * @param {string}          testtype      the type of document being validated
 * @param {string}          log_prefix    where the document is archived, if it is
 * @param {number}          maxTraversal  the most documents to traverse, from the form
 * @param {number}          maxTraversalDepth  the deepest level to traverse into, from the form
 * @param {string}          defaultMarket  the id of the default market of the deployment, if any, whose User-Agent is used for a
 *                                         document that the market of the form does not apply to (issue #208)
 * @returns {ValidationOptions} the choices for the validation
 */
export function requestFromCheckForm(
	form: FormState,
	testtype: string,
	log_prefix: string | undefined,
	maxTraversal: number | undefined,
	maxTraversalDepth?: number,
	defaultMarket?: string
): ValidationOptions {
	// the market (also for an image) and traversal are offered for service lists and service list registries, and the validation of referenced
	// XML AITs also for content guides
	const list = testtype == MODE_SL || testtype == MODE_SLR
	const refersToAITs = list || testtype == MODE_CG
	return {
		log_prefix,
		report_schema_version: true,
		market: hasMarket(testtype) && form.market != NO_MARKET ? form.market : undefined,
		uaRevision: form.uaRevision,
		uaMarket: hasMarket(testtype) ? undefined : defaultMarket,
		// the image variant of the URL, for the requests for service lists, registry responses and content guides (issue #153)
		imageVariant: refersToAITs ? imageVariantOf(form.entry == MODE_URL ? form.url : form.requestedFrom || undefined).imageVariant : undefined,
		traverse: list && form.traverse,
		maxTraversal,
		maxTraversalDepth,
		images: form.images,
		imageDetails: form.imageDetails,
		aits: refersToAITs && form.aits,
		connectionCertificates: ["both", "connection"].includes(form.signatureChecks),
		responseSignatures: ["both", "signature"].includes(form.signatureChecks),
	}
}

/**
 * record the outcome of a validation in res.locals, for the request log
 *
 * @param {express.Response} res       the response
 * @param {ErrorList}        errs      the findings
 * @param {string[]}         parseErr  why the document could not be obtained or validated, if it could not
 */
export function recordOutcome(res: express.Response, errs: ErrorList, parseErr: string[] | undefined): void {
	res.locals.parseErr = parseErr
	res.locals.diags = { countErrors: errs.numErrors(), countWarnings: errs.numWarnings(), countInforms: errs.numInformationals() }
}

/**
 * send the results of a validation through a /validate_* endpoint, as JSON or as an HTML page
 *
 * @param {express.Request}  req           the request
 * @param {express.Response} res           the response
 * @param {boolean}          jsonResponse  JSON (the _json endpoints) rather than HTML
 * @param {ErrorList}        errs          the findings
 * @param {string}           motd          the message of the day, for the HTML page
 * @param {string[]}         parseErr      why the document could not be obtained or validated, if it could not
 */
export async function report(
	req: express.Request,
	res: express.Response,
	jsonResponse: boolean,
	errs: ErrorList,
	motd: string | undefined,
	parseErr: string[] | undefined
): Promise<void> {
	if (jsonResponse) {
		res.setHeader("Content-Type", "application/json")
		if (!parseErr) delete errs.markupXML
		// a single JSON document is returned, with parseErr included only when the document could not be obtained or the
		// request was not valid. results=tree adds a node for each document (nested=problems and depth=N narrow it), and
		// results=all returns the whole ErrorList
		const mode: ResultMode = req.query.results == "all" ? "all" : req.query.results == "tree" ? "tree" : "summary"
		const depth = typeof req.query.depth == "string" && /^\d+$/.test(req.query.depth) ? Number(req.query.depth) : undefined
		res.write(JSON.stringify(jsonResult(errs, mode, { problemsOnly: req.query.nested == "problems", maxDepth: depth }, parseErr)))
	} else await drawResults(req, res, motd, parseErr, errs)
}
