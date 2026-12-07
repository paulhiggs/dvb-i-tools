/**
 * image_validator.mts
 *
 *  DVB-I-tools
 *  Copyright (c) 2026, Paul Higgs
 *  BSD-2-Clause license, see LICENSE.txt file
 *
 * Validates one image on its own, given by URL (/validate_image and /check) or uploaded (/check, issue #203), with the rules that are used for the
 * images a document refers to. What a document would say about the image (its MediaUri@contentType, its kind and the image
 * variant it was requested in) are options, and the checks that need one are not made without it.
 *
 * w=<width> is the only query parameter that A177 defines for an image request (A177r8 clause 5.2.8.2.2). When the URL has
 * one, it is checked, and so is the width of the image returned
 */

import ErrorList, { APPLICATION, INFORMATION, WARNING } from "./error_list.mts";
import { ValidationScope, currentRequest, currentValidation, deferRetrieval, deferTask, firstReference, imageColours, imageScaling, setDocumentRevision } from "./safe_fetch.mts";
import type { ValidationOptions } from "./safe_fetch.mts";
import { IMAGE_KEY, SCALING_CLAUSE, checkImagePixels, checkImageProperties, reportImage, reportImageScaling, scaledURL, scalingWidth } from "./image_checks.mts";
import { recordImage, recordImageFile } from "./image_details.mts";
import { readImageInfo } from "./image_format.mts";
import { measurePixels } from "./image_pixels.mts";
import { IMAGE_KIND_NAMES, latestPermittedRevision, marketSummary } from "./market_checks.mts";
import { IMAGE_KINDS, marketSettings } from "./markets.mts";
import type { MarketImageKind } from "./markets.mts";
import { retrieveResource } from "./resource_checks.mts";
import { withoutQueryParameter } from "./image_variants.mts";
import type { StatsType } from "./globals.mts";

// initialise string formatting extensions
import {} from "./string-extensions.mts";

export const IMAGE_TYPE = "Image"; // the type of the results of an image validated on its own

export type Image_Validator_Options = ValidationOptions & {
	contentType?: string; // the MediaUri@contentType that the image would be signalled with
	kind?: MarketImageKind; // what the image is for, which gives the size that a market requires
};

const WIDTH_PARAMETER = "w";

/**
 * the width that the URL of an image asks for
 *
 * @param {string} url  the URL of the image
 * @returns {object} the width, or the value(s) given when they are not one positive whole number. Nothing when there is no w
 */
export function requestedWidth(url: string): { width?: number; invalid?: string } {
	const values = new URL(url).searchParams.getAll(WIDTH_PARAMETER);
	if (values.length == 0) return {};
	const width = values.length == 1 && /^[1-9][0-9]*$/.test(values[0]) ? Number(values[0]) : undefined;
	return width != undefined && Number.isSafeInteger(width) ? { width } : { invalid: values.join(", ") };
}

export default class ImageValidator {
	#numRequests = 0;

	stats(): StatsType {
		return { numRequests: this.#numRequests };
	}

	/**
	 * validate an image
	 *
	 * @param {string}                  url      the http(s) URL of the image
	 * @param {ErrorList}               errs     where the findings, and the details of the image, are reported
	 * @param {Image_Validator_Options} options  the choices of the request. The image is always checked: images "no" is "yes"
	 */
	async doValidateImage(url: string, errs: ErrorList, options: Image_Validator_Options = {}): Promise<void> {
		this.#numRequests++;
		errs.setType(IMAGE_TYPE);
		if (!URL.canParse(url)) {
			errs.addError({ type: APPLICATION, code: "IMG000", message: `doValidateImage() called with ${String(url).quote()}, which is not a URL` });
			return;
		}
		using scope = ValidationScope.open({ ...options, images: options.images == "no" ? "yes" : options.images, imageDetails: true });
		const { width, invalid } = this.#checkRequest(url, options.kind, errs);
		const { images } = currentRequest(),
			validation = currentValidation();
		firstReference("image", url); // counted in the timing
		deferRetrieval(
			async () => {
				const image = await retrieveResource(url, validation, false, true, imageColours(images));
				// the second request of the scaling check: without the w of the URL, or else with the half of the width of the image
				const target = width ?? (invalid == undefined ? scalingWidth(image) : undefined);
				const otherURL =
					!imageScaling(images) || !image.ok || target == undefined ? undefined : width != undefined ? withoutQueryParameter(url, WIDTH_PARAMETER) : scaledURL(url, target);
				const other = otherURL ? await retrieveResource(otherURL, validation, false, true) : undefined;
				return { image, target, otherURL, other };
			},
			async ({ image, target, otherURL, other }) => {
				recordImage(url, image, {}, width == undefined && other ? { requestedWidth: target!, url: otherURL!, outcome: other } : undefined);
				// an unsupported width shall be answered with 400, so it is not an image that is missing
				if (width != undefined && !image.ok && image.status == 400) {
					this.#scaling(errs, "IMG011", `the server does not support the width ${width} requested for the image at ${url} (400 Bad Request)`, WARNING);
					return;
				}
				const readable = reportImage(image, url, options.contentType ?? null, undefined, errs, width == undefined ? options.kind : undefined);
				if (!readable) return;
				if (width == undefined) {
					if (other) reportImageScaling(image, target!, other, url, undefined, errs);
					return;
				}
				// the image of the URL is the scaled one, and is compared with the image without w when that could be retrieved
				if (other) recordImage(otherURL!, other);
				if (other?.ok && other.image?.width && other.image.height) reportImageScaling(other, width, image, otherURL!, undefined, errs, url);
				else {
					if (image.image!.width != width) this.#scaling(errs, "IMG010", `${url} is ${image.image!.width} pixels wide, not the ${width} requested`);
					if (other)
						this.#scaling(
							errs,
							"IMG011",
							`the image without ${WIDTH_PARAMETER}, ${otherURL}, ${other.ok ? "is not a readable image" : `could not be retrieved: ${other.error ?? `${other.status} ${other.statusText}`}`}, so the aspect ratio of the scaled image is not checked`,
							WARNING
						);
				}
			}
		);
		await this.#finish(scope, errs);
	}

	/**
	 * validate an image that was uploaded. It has no response to check, and is not requested at another width
	 *
	 * @param {Buffer}                  content  the content of the file
	 * @param {string}                  name     the name of the file
	 * @param {ErrorList}               errs     where the findings, and the details of the image, are reported
	 * @param {Image_Validator_Options} options  the choices of the request, as for doValidateImage()
	 * @param {string}                  url      the URL that the image was requested from, which is not retrieved: the image shall have
	 *                                           the width that it requests
	 */
	async doValidateImageFile(content: Buffer, name: string, errs: ErrorList, options: Image_Validator_Options = {}, url?: string): Promise<void> {
		this.#numRequests++;
		errs.setType(IMAGE_TYPE);
		using scope = ValidationScope.open({ ...options, images: options.images == "no" ? "yes" : options.images, imageDetails: true });
		const { width } = this.#checkRequest(url, options.kind, errs);
		const { images } = currentRequest();
		if (imageScaling(images))
			errs.addError({
				type: INFORMATION,
				code: "IMG023",
				message: "the scaling of the image is not checked, as it is a file: it is checked for the URL of an image",
				key: IMAGE_KEY,
			});
		const image = readImageInfo(content),
			where = `the image ${name.quote()}`;
		const readable = checkImageProperties(image, options.contentType ?? null, where, undefined, errs, width == undefined ? options.kind : undefined);
		if (readable && width != undefined && image.width != width) this.#scaling(errs, "IMG010", `${where} is ${image.width} pixels wide, not the ${width} requested by ${url}`);
		deferTask(async () => {
			const pixels = imageColours(images) ? await measurePixels(content) : undefined;
			if (pixels) checkImagePixels(pixels, where, undefined, errs);
			recordImageFile(name, image, pixels);
		});
		await this.#finish(scope, errs);
	}

	// what is checked before the image: the width that its URL requests, and whether the size of a market can be checked
	#checkRequest(url: string | undefined, kind: MarketImageKind | undefined, errs: ErrorList): { width?: number; invalid?: string } {
		// an image has no A177 revision: the market settings are those of the latest that the market permits, as for an XML AIT
		setDocumentRevision(latestPermittedRevision());
		const requested = url == undefined ? {} : requestedWidth(url);
		this.#checkMarketSize(kind, requested.width, errs);
		if (requested.invalid != undefined)
			errs.addError({
				code: "IMG017",
				message: `the width requested in the URL of the image (${WIDTH_PARAMETER}=${requested.invalid}) is not a positive whole number`,
				key: IMAGE_KEY,
				clause: SCALING_CLAUSE,
				description: "A client requests an image of a width by adding ?w=<width> to its URL, where the width is a number of pixels.",
			});
		return requested;
	}

	async #finish(scope: ValidationScope, errs: ErrorList): Promise<void> {
		await scope.finish();
		errs.timing = scope.timing();
		errs.market = marketSummary(scope.budget.request.market);
		errs.imageVariant = scope.budget.request.imageVariant;
		errs.images = scope.imageDetails();
	}

	#scaling(errs: ErrorList, code: string, message: string, type?: string): void {
		errs.addError({ code, message, key: IMAGE_KEY, clause: SCALING_CLAUSE, ...(type ? { type } : {}) });
	}

	// a market requires a size for some kinds of image, at the URL that is signalled. The result says when the size is not
	// checked, so that no finding does not look like a size that is right: the market has no size for the kind (or for any), the
	// kind is not given, or the image is requested at another width
	#checkMarketSize(kind: MarketImageKind | undefined, width: number | undefined, errs: ErrorList): void {
		const { market } = currentRequest();
		if (market == undefined) return;
		const sized = IMAGE_KINDS.filter((k) => marketSettings(market, latestPermittedRevision()).images[k]);
		const has = sized.length > 0 ? `the market has sizes for a ${sized.map((k) => IMAGE_KIND_NAMES[k]).join(" and a ")}` : "the market has no image sizes";
		let why: string;
		if (sized.length == 0) why = has;
		else if (kind == undefined) why = `the kind of image is not given: ${has}`;
		else if (!sized.includes(kind)) why = `the market has no size for a ${IMAGE_KIND_NAMES[kind]}: ${has}`;
		else if (width != undefined) why = `the URL requests the width ${width}`;
		else return;
		errs.addError({
			type: INFORMATION,
			code: "IMG022",
			message: `the dimensions and file size of the image are not checked against the market ${market}, as ${why}`,
			key: IMAGE_KEY,
		});
	}
}
