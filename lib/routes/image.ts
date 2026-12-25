/**
 * image.ts
 *
 *  DVB-I-tools
 *  Copyright (c) 2026, Paul Higgs
 *  BSD-2-Clause license, see LICENSE.txt file
 *
 * The /validate_image endpoints (issue #203): validate one image, given by URL (GET only), and report the findings and the
 * characteristics of the image as HTML or, for /validate_image_json, as JSON
 */

import express from "express"

import ErrorList from "dvb-i-validator/internal/error_list.ts"
import type { Image_Validator_Options } from "dvb-i-validator/internal/image_validator.ts"
import { IMAGE_VARIANTS, isImageVariant } from "dvb-i-validator/internal/image_variants.ts"
import { IMAGE_KINDS } from "dvb-i-validator/internal/markets.ts"
import type { MarketChoice, MarketImageKind } from "dvb-i-validator/internal/markets.ts"
import { isHTTPURL } from "dvb-i-common/internal/pattern_checks.ts"
import { IMAGE_CHECKING } from "dvb-i-validator/internal/safe_fetch.ts"
import type { ImageChecking } from "dvb-i-validator/internal/safe_fetch.ts"
import type { ValidatorConfig } from "../config.ts"
import type { ValidatorServices } from "../services.ts"
import { checkMethod, getMarket, getUserAgentRevision, recordOutcome, recordUserAgent, report } from "./request_handling.ts"

// initialise string formatting extensions
import {} from "dvb-i-common/internal/string_extensions.ts"

// the parameters of the endpoint. Any other is refused: it is most likely part of an image URL that is not percent-encoded,
// and the image requested would not be the one that was meant
const PARAMETERS = ["url", "contentType", "image_variant", "kind", "images", "market", "variants", "ua_revision", "results", "nested", "depth"]
const IMAGE_CHOICES = IMAGE_CHECKING.filter((choice) => choice != "no")

/**
 * check what a request says about an image, from the query of /validate_image or the fields of /check. An empty value is one
 * that is not given
 *
 * @param {string} url           the URL of the image, or undefined for an uploaded image without the URL it was requested from
 * @param {string} contentType   the MediaUri@contentType it would be signalled with
 * @param {string} imageVariant  the image variant it is for
 * @param {string} kind          the kind of image it is
 * @returns {object} the options of the validation, or why a value cannot be used
 */
export function imageOptions(
	url: string | undefined,
	contentType = "",
	imageVariant = "",
	kind = ""
): { options: Image_Validator_Options; parseErr?: undefined } | { options?: undefined; parseErr: string[] } {
	if (url?.length == 0) return { parseErr: ["the url of the image is not specified"] }
	if (url != undefined && (!isHTTPURL(url) || !URL.canParse(url))) return { parseErr: [`the url ${url.quote()} of the image must be an http(s) URL`] }
	if (contentType.length > 0 && !/^image\/[\w.+-]+$/i.test(contentType))
		return { parseErr: [`the contentType ${contentType.quote()} is not an image media type, such as ${"image/png".quote()}`] }
	if (imageVariant.length > 0 && !isImageVariant(imageVariant))
		return {
			parseErr: [
				`the image_variant ${imageVariant.quote()} is not one of the image variants of A177 (clause 5.2.8.2.1, table 8): ${IMAGE_VARIANTS.map((v) => v.value).join(", ")}`,
			],
		}
	if (kind.length > 0 && !(IMAGE_KINDS as readonly string[]).includes(kind)) return { parseErr: [`the kind ${kind.quote()} is not a kind of image: ${IMAGE_KINDS.join(", ")}`] }
	return { options: { contentType: contentType || undefined, imageVariant: imageVariant || undefined, kind: (kind || undefined) as MarketImageKind | undefined } }
}

// the URL of the image and the options of the validation, from the query, or why the request is not valid
function imageRequest(req: express.Request, markets: MarketChoice): { url: string; options: Image_Validator_Options; parseErr?: undefined } | { parseErr: string[] } {
	for (const [name, value] of Object.entries(req.query)) {
		if (!PARAMETERS.includes(name))
			return {
				parseErr: [
					`${name.quote()} is not a parameter of this endpoint. If it is part of the URL of the image, percent-encode the url parameter (${"&".quote()} is ${"%26".quote()})`,
				],
			}
		if (typeof value != "string") return { parseErr: [`the parameter ${name.quote()} is given more than once`] }
	}
	const parameter = (name: string): string => ((req.query[name] as string | undefined) ?? "").trim()
	const url = parameter("url"),
		image = imageOptions(url, parameter("contentType"), parameter("image_variant"), parameter("kind"))
	if (image.parseErr) return { parseErr: image.parseErr }
	const images = parameter("images").toLowerCase() || "yes"
	if (!(IMAGE_CHOICES as string[]).includes(images)) return { parseErr: [`images must be one of ${IMAGE_CHOICES.join(", ")}, not ${images.quote()}`] }
	const { market, parseErr } = getMarket(req, markets)
	if (parseErr) return { parseErr }
	const ua = getUserAgentRevision(req, market)
	if (ua.parseErr) return { parseErr: ua.parseErr }
	return { url, options: { ...image.options, images: images as ImageChecking, market, uaRevision: ua.uaRevision } }
}

/**
 * the /validate_image endpoints, when the server offers them
 *
 * @param {ValidatorConfig}   config    the configuration
 * @param {ValidatorServices} services  the checkers
 * @returns {express.Router} the router
 */
export function imageRouter(config: ValidatorConfig, services: ValidatorServices): express.Router {
	const router = express.Router()
	const { imagecheck } = services
	if (!imagecheck) return router

	const validateImage = async (req: express.Request, res: express.Response, jsonResponse: boolean): Promise<void> => {
		if (!checkMethod(req, res, ["GET"])) return
		const errs = new ErrorList()
		const request = imageRequest(req, config)
		if (request.parseErr) res.status(400)
		else {
			errs.setLocation(request.url)
			await imagecheck.doValidateImage(request.url, errs, request.options)
			recordUserAgent(errs, request.options, false)
		}
		recordOutcome(res, errs, request.parseErr)
		await report(req, res, jsonResponse, errs, config.motd, request.parseErr)
		res.end()
	}
	router.all("/validate_image", (req: express.Request, res: express.Response) => validateImage(req, res, false))
	router.all("/validate_image_json", (req: express.Request, res: express.Response) => validateImage(req, res, true))
	return router
}
