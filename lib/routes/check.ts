/**
 * check.ts
 *
 *  DVB-I-tools
 *  Copyright (c) 2021-2026, Paul Higgs
 *  BSD-2-Clause license, see LICENSE.txt file
 *
 * The /check form: choose the type of document, where it comes from and the validation options, and see the results
 * below the form
 */

import express from "express"
import fileupload from "express-fileupload"

import { drawForm, liveDocumentResults, sendCheckResults, MODE_URL, MODE_FILE, MODE_SL, MODE_PL, MODE_CG, MODE_SLR, MODE_AIT, MODE_IMAGE, MODE_UNSPECIFIED } from "../ui.ts"
import type { FormModes, FormState } from "../ui.ts"
import ErrorList from "dvb-i-validator/internal/error_list.ts"
import { safeFetch, currentFetchPolicy, observeValidation, parseTraversalLimit } from "dvb-i-validator/internal/safe_fetch.ts"
import type { ValidationObserver } from "dvb-i-validator/internal/safe_fetch.ts"
import { ProgressReport } from "../progress.ts"
import { HasProperty } from "dvb-i-common/internal/utils.ts"
import ServiceListCheck from "dvb-i-validator/internal/sl_check.ts"
import PlaylistCheck from "dvb-i-validator/internal/playlist_check.ts"
import ContentGuideCheck from "dvb-i-validator/internal/cg_check.ts"
import { boxSetRequest } from "dvb-i-validator/internal/box_set_format.ts"
import { isHTTPURL } from "dvb-i-common/internal/pattern_checks.ts"
import { documentResponseOf, CG_REQUEST_BS_CONTENTS } from "dvb-i-validator/internal/request_checks.ts"
import type { DocumentResponse } from "dvb-i-validator/internal/request_checks.ts"
import ServiceListRegistryCheck from "dvb-i-validator/internal/slr_check.ts"
import XmlAitCheck from "dvb-i-validator/internal/ait_check.ts"
import ImageValidator from "dvb-i-validator/internal/image_validator.ts"
import { AIT_ROLE_LINKED, AIT_TYPE_PREFIX } from "dvb-i-validator/internal/MHP_definitions.ts"
import { NO_MARKET, allowedMarkets, chooseMarket, findMarket } from "dvb-i-validator/internal/markets.ts"
import type { MarketChoice } from "dvb-i-validator/internal/markets.ts"
import { marketSummary } from "dvb-i-validator/internal/market_checks.ts"
import { flagAsset } from "../market_images.ts"
import type { LiveMarket } from "../progress.ts"
import archiveDocument from "dvb-i-validator/internal/document_archive.ts"
import { createPrefix } from "../archive_prefix.ts"
import type { ValidatorConfig } from "../config.ts"
import type { ValidatorServices } from "../services.ts"
import {
	hasMarket,
	imageChecking,
	imageVariantOf,
	parseDepthLimit,
	recordOutcome,
	recordUserAgent,
	requestFromCheckForm,
	signatureChecks,
	userAgentRevision,
} from "./request_handling.ts"
import { imageOptions } from "./image.ts"
import { xmlBody } from "./validate.ts"

// initialise string formatting extensions
import {} from "dvb-i-common/internal/string_extensions.ts"

async function DVB_I_check(
	req: express.Request,
	res: express.Response,
	slcheck: ServiceListCheck | undefined,
	plcheck: PlaylistCheck | undefined,
	cgcheck: ContentGuideCheck | undefined,
	slrcheck: ServiceListRegistryCheck | undefined,
	aitcheck: XmlAitCheck | undefined,
	imagecheck: ImageValidator | undefined,
	hasSL: boolean,
	hasPL: boolean,
	hasCG: boolean,
	hasSLR: boolean,
	hasAIT: boolean,
	hasImage: boolean,
	allow_traversal: boolean,
	markets: MarketChoice,
	motd: string | undefined,
	mode: string = MODE_UNSPECIFIED,
	linktype: string = MODE_UNSPECIFIED
): Promise<void> {
	// the form's choices are not kept between requests: a new form has the defaults, and the form with the results shows
	// the values just submitted
	const defaultMode = mode == MODE_UNSPECIFIED ? (hasSL ? MODE_SL : hasCG ? MODE_CG : hasAIT ? MODE_AIT : hasImage ? MODE_IMAGE : MODE_CG) : mode
	const deploymentMarket = chooseMarket(undefined, markets).market
	// the revision in the User-Agent (issue #208): the one asked for, which the market must permit, or the default. A document that
	// the form's market does not apply to has the User-Agent of the default market of the deployment, as its server may refuse
	// another
	const revisionFor = (testtype: string, market: string | undefined, value?: string) => userAgentRevision(value, hasMarket(testtype) ? market : deploymentMarket)
	const defaults: FormState = {
		mode: defaultMode,
		entry: linktype == MODE_UNSPECIFIED ? MODE_URL : linktype,
		url: "",
		requestedFrom: "",
		cgmode: cgcheck?.supportedRequests[0].value,
		aitrole: AIT_ROLE_LINKED,
		market: deploymentMarket ?? NO_MARKET,
		uaRevision: revisionFor(defaultMode, deploymentMarket).uaRevision!,
		traverse: false,
		aits: false,
		maxTraversal: currentFetchPolicy().maxTraversalDocuments == Infinity ? "unlimited" : String(currentFetchPolicy().maxTraversalDocuments),
		maxDepth: String(currentFetchPolicy().maxTraversalDepth),
		images: "yes",
		imageDetails: false,
		imageKind: "",
		imageVariant: "",
		contentType: "",
		signatureChecks: "both",
	}

	const FormArguments: FormModes = {
		cg: MODE_CG,
		sl: MODE_SL,
		pl: MODE_PL,
		slr: MODE_SLR,
		ait: MODE_AIT,
		image: MODE_IMAGE,
		file: MODE_FILE,
		url: MODE_URL,
		hasSL: hasSL,
		hasPL: hasPL,
		hasCG: hasCG,
		hasSLR: hasSLR,
		hasAIT: hasAIT,
		hasImage: hasImage,
		allowTraversal: allow_traversal,
		defaultMarket: deploymentMarket,
		markets: allowedMarkets(markets),
	}
	if (!req.body?.testtype) await drawForm(req, res, FormArguments, defaults, cgcheck && cgcheck.supportedRequests ? cgcheck.supportedRequests : null, motd, undefined, undefined)
	else {
		let VVxml: Uint8Array | null = null
		// the response the document came in, when it is retrieved by URL (issue #172)
		let documentResponse: DocumentResponse | undefined
		// why the document could not be obtained or validated, or why the form is not valid
		let parseErr: string[] | undefined

		// a form field is only used when it is a single string - a missing field is treated as empty, and express.urlencoded()
		// can also produce arrays or objects (e.g. XMLurl[]=a&XMLurl[]=b), which are not valid values for any field
		const field = (name: string): string => (typeof req.body[name] == "string" ? req.body[name] : "")
		const testtype = field("testtype"),
			doclocation = field("doclocation"),
			requestType = field("requestType"),
			aitRole = field("aitRole"),
			XMLurl = field("XMLurl"),
			maxTraversalField = field("maxTraversal").trim(),
			maxDepthField = field("maxDepth").trim(),
			market = chooseMarket(field("market"), markets),
			ua = revisionFor(testtype, market.market, field("uaRevision")),
			imageKind = field("imageKind").trim(),
			imageVariant = field("imageVariant").trim(),
			contentType = field("contentType").trim(),
			// for an uploaded file, the URL it was requested from: context only, never retrieved (issue #163)
			requestedFrom = field("requestedFrom").trim()
		// the URL of the document, which gives the request that its rules depend on: the URL to retrieve, or the URL an uploaded
		// file was requested from
		const contextUrl = doclocation == MODE_URL ? XMLurl : requestedFrom.length > 0 ? requestedFrom : undefined
		// traversal is only offered (and only done) when the server is started with --allow_traversal. Then the most
		// documents to traverse: a positive whole number or "unlimited", given when traversal is selected
		const traverseSelected = allow_traversal && req.body.traverse == "on",
			traverse = traverseSelected && (testtype == MODE_SL || testtype == MODE_SLR),
			maxTraversal = maxTraversalField.length == 0 ? currentFetchPolicy().maxTraversalDocuments : parseTraversalLimit(maxTraversalField),
			// the deepest level to traverse into: a positive whole number, lowered to the server's limit if above it
			maxDepth = maxDepthField.length == 0 ? undefined : parseDepthLimit(maxDepthField)
		const available: Record<string, boolean> = { [MODE_SL]: hasSL, [MODE_PL]: hasPL, [MODE_CG]: hasCG, [MODE_SLR]: hasSLR, [MODE_AIT]: hasAIT, [MODE_IMAGE]: hasImage }
		// what the form says about an image that is validated on its own (issue #203)
		const image =
			testtype == MODE_IMAGE && (doclocation == MODE_FILE || XMLurl.trim().length > 0) ? imageOptions(contextUrl?.trim(), contentType, imageVariant, imageKind) : undefined

		if (testtype.length == 0) parseErr = ["validation type not specified"]
		else if (!HasProperty(available, testtype)) parseErr = [`unknown validation type ${testtype.quote()}`]
		else if (!available[testtype]) parseErr = [`validation type ${testtype.quote()} is not available`]
		else if (testtype == MODE_CG && requestType.length == 0) parseErr = ["request type not specified"]
		else if (testtype == MODE_CG && !cgcheck?.supportedRequests.some((r) => r.value == requestType)) parseErr = [`unknown request type ${requestType.quote()}`]
		else if (testtype == MODE_AIT && aitRole.length > 0 && !aitcheck?.supportedRoles.some((r) => r.value == aitRole)) parseErr = [`unknown XML AIT role ${aitRole.quote()}`]
		else if (market.parseErr) parseErr = market.parseErr
		else if (ua.parseErr) parseErr = ua.parseErr
		else if (doclocation != MODE_URL && doclocation != MODE_FILE) parseErr = [`method is not ${MODE_URL.quote()} or ${MODE_FILE.quote()}`]
		else if (doclocation == MODE_URL && XMLurl.trim().length == 0) parseErr = ["URL not specified"]
		else if (doclocation == MODE_FILE && !(req.files && req.files.XMLfile)) parseErr = ["File not provided"]
		else if (doclocation == MODE_FILE && Array.isArray(req.files!.XMLfile)) parseErr = ["only one file can be validated at a time"]
		else if (image?.parseErr) parseErr = image.parseErr
		else if (traverse && maxTraversal == undefined)
			parseErr = [`the maximum number of documents to traverse must be a positive whole number or ${"unlimited".quote()}, not ${maxTraversalField.quote()}`]
		else if (traverse && maxDepthField.length > 0 && maxDepth == undefined)
			parseErr = [`the maximum depth of traversal must be a positive whole number, not ${maxDepthField.quote()}`]
		// the image_variant of the URL must be one of table 8 of A177, for the documents it applies to (issue #153)
		else if (doclocation == MODE_FILE && contextUrl && !isHTTPURL(contextUrl)) parseErr = [`the URL ${contextUrl.quote()} that the file was requested from must be an http(s) URL`]
		else if (contextUrl && [MODE_SL, MODE_SLR, MODE_CG].includes(testtype) && imageVariantOf(contextUrl).parseErr) parseErr = imageVariantOf(contextUrl).parseErr
		// the format of a Box Set Contents request must be paginated or grouped (A177 clause 6.8.4.2, issue #162)
		else if (contextUrl && testtype == MODE_CG && requestType == CG_REQUEST_BS_CONTENTS && boxSetRequest(contextUrl).parseErr) parseErr = boxSetRequest(contextUrl).parseErr
		// the URL the document is requested with: for a Box Set Contents request, with the default format when it has none
		const requestUrl = !contextUrl ? undefined : testtype == MODE_CG && requestType == CG_REQUEST_BS_CONTENTS ? (boxSetRequest(contextUrl).url ?? contextUrl) : contextUrl

		const form: FormState = {
			mode: available[testtype] ? testtype : defaults.mode,
			entry: doclocation == MODE_URL || doclocation == MODE_FILE ? doclocation : defaults.entry,
			url: XMLurl,
			requestedFrom,
			cgmode: requestType.length > 0 ? requestType : defaults.cgmode,
			aitrole: aitRole.length > 0 ? aitRole : defaults.aitrole,
			market: market.parseErr ? defaults.market : (market.market ?? NO_MARKET),
			uaRevision: ua.uaRevision ?? revisionFor(testtype, market.market).uaRevision!,
			traverse: traverseSelected,
			aits: req.body.aits == "on",
			maxTraversal: maxTraversalField.length > 0 ? maxTraversalField : defaults.maxTraversal,
			maxDepth: maxDepthField.length > 0 ? maxDepthField : defaults.maxDepth,
			images: imageChecking(req.body.images),
			imageDetails: req.body.imageDetails == "on",
			imageKind,
			imageVariant,
			contentType,
			signatureChecks: signatureChecks(req.body.signatureChecks),
		}
		const log_prefix = createPrefix(req, testtype)
		// the choices for the validation, and every document it traverses into
		const request = requestFromCheckForm(form, testtype, log_prefix, maxTraversal, maxDepth, deploymentMarket)
		const errs = ErrorList.withMarkup()

		// the live view (issue #104) asks for the progress of the validation as events, one JSON object on each line, followed by
		// {"event":"results"} and the HTML of the results. Otherwise the results come with the page, when the validation has
		// finished
		const live = (req.get("Accept") ?? "").includes("application/x-ndjson")
		let observer: ValidationObserver & { cancel(): void; stop?(): void }
		if (live) {
			res.status(200).set({ "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store", "X-Accel-Buffering": "no" })
			res.flushHeaders()
			const send = (event: object) => {
				if (!res.destroyed) res.write(`${JSON.stringify(event)}\n`)
			}
			observer = new ProgressReport(errs, send, { rootHTML: liveDocumentResults, canSend: () => !res.writableNeedDrain, market: liveMarket(request.market) })
		} else {
			let cancelled = false
			observer = {
				get cancelled() {
					return cancelled
				},
				cancel: () => {
					cancelled = true
				},
			}
		}
		// when the client goes away before the results are sent, the validation stops, as nobody will see the results
		res.on("close", () => {
			if (!res.writableEnded) observer.cancel()
		})
		if (!parseErr)
			switch (doclocation) {
				case MODE_URL:
					{
						errs.setLocation(XMLurl)
						if (image) break // retrieved by its validation
						const { response: resp, error } = await safeFetch(requestUrl!, undefined, undefined, request)
						if (resp) recordUserAgent(errs, request, true)
						if (error) parseErr = [error]
						if (resp) {
							if (resp.ok) {
								VVxml = resp.buffer()
								documentResponse = documentResponseOf(resp)
							} else parseErr = [`error (${resp.status}:${resp.statusText}) handling ${XMLurl}`]
						}
					}
					break
				case MODE_FILE:
					try {
						errs.setLocation((req.files!.XMLfile as fileupload.UploadedFile).name)
						if (image) break // not text
						VVxml = (req.files!.XMLfile as fileupload.UploadedFile).data
					} catch (err) {
						parseErr = [`retrieval of FILE ${(req.files!.XMLfile as fileupload.UploadedFile).name} failed (${err})`]
					}
					break
				default:
					parseErr = [`method is not ${MODE_URL.quote()} or ${MODE_FILE.quote()}`]
			}

		if (!parseErr && VVxml)
			await observeValidation(observer, async () => {
				switch (testtype) {
					case MODE_CG:
						errs.setType(`Content Guide-${requestType}`)
						if (cgcheck) await cgcheck.doValidateContentGuide(VVxml!, requestType, errs, { ...request, documentUrl: requestUrl })
						break
					case MODE_SL:
						errs.setType("Service List")
						if (slcheck)
							// with its URL, for the image variants that a market requires (issue #153)
							await slcheck.doValidateServiceList(VVxml!, errs, { ...request, documentUrl: requestUrl, documentResponse })
						break
					case MODE_PL:
						errs.setType("Playlist")
						if (plcheck) await plcheck.doValidatePlaylist(VVxml!, errs, { ...request, documentUrl: requestUrl, documentResponse })
						break
					case MODE_SLR:
						errs.setType("Service List Registry")
						if (slrcheck) await slrcheck.doValidateServiceListRegistry(VVxml!, errs, { ...request, documentUrl: requestUrl, documentResponse })
						break
					case MODE_AIT:
						errs.setType(AIT_TYPE_PREFIX + form.aitrole)
						if (aitcheck) await aitcheck.doValidateXmlAit(VVxml!, form.aitrole, errs, { ...request, documentUrl: requestUrl, documentResponse })
						break
				}
			})
		if (!parseErr && image?.options)
			await observeValidation(observer, async () => {
				const options = { ...request, ...image.options }
				if (doclocation == MODE_URL) return imagecheck?.doValidateImage(XMLurl.trim(), errs, options)
				const file = req.files!.XMLfile as fileupload.UploadedFile
				return imagecheck?.doValidateImageFile(file.data, file.name, errs, options, contextUrl)
			})
		if (!parseErr) recordUserAgent(errs, request, false)
		observer.stop?.()

		if (live) {
			if (!res.destroyed) res.write(`${JSON.stringify({ event: "results" })}\n`)
			await sendCheckResults(req, res, parseErr, errs)
		} else await drawForm(req, res, FormArguments, form, cgcheck ? cgcheck.supportedRequests : null, motd, parseErr, errs)

		recordOutcome(res, errs, parseErr)

		archiveDocument(errs, log_prefix, true, XMLurl)
	}
	res.end()
}

// the form's fields, which come with an uploaded document or alone
const FORM_FIELDS = express.urlencoded({ extended: true })

// the market of the validation in the live view, with the address of its flag (issue #265)
const liveMarket = (id: string | undefined): LiveMarket | undefined => {
	const summary = marketSummary(id)
	const flag = summary && flagAsset(findMarket(summary.id)?.flag)?.href
	return summary && { ...summary, ...(flag ? { flag } : {}) }
}

/**
 * the /check form, when the server offers any document type
 *
 * @param {ValidatorConfig}   config    the configuration
 * @param {ValidatorServices} services  the checkers
 * @returns {express.Router} the router
 */
export function checkRouter(config: ValidatorConfig, services: ValidatorServices): express.Router {
	const router = express.Router()
	const { sl, pl, cg, slr, ait, image } = config.features
	// an uploaded document has the same size limit as a document sent to the /validate_* endpoints (a larger one is
	// answered with 413)
	const formFile = fileupload({ limits: { fileSize: config.maxDocumentBytes }, abortOnLimit: true })
	if (sl || pl || cg || slr || ait || image)
		router.all("/check", xmlBody(config.maxDocumentBytes), formFile, FORM_FIELDS, async (req: express.Request, res: express.Response) => {
			await DVB_I_check(
				req,
				res,
				services.slcheck,
				services.plcheck,
				services.cgcheck,
				services.slrcheck,
				services.aitcheck,
				services.imagecheck,
				sl,
				pl,
				cg,
				slr,
				ait,
				image,
				config.allowTraversal,
				config,
				config.motd
			)
		})
	return router
}
