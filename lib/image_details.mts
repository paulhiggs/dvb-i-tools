/**
 * image_details.mts
 *
 *  DVB-I-tools
 *  Copyright (c) 2026, Paul Higgs
 *  BSD-2-Clause license, see LICENSE.txt file
 *
 * The details of the images that a validation checks (issue #203): what was retrieved, and the characteristics of the image,
 * whether or not a rule reports something about it. They are in the JSON results, and in the HTML results when they are
 * asked for (the imageDetails choice of the request). Only these measures are kept, never the content of an image
 */

import type { ImageInfo } from "./image_format.mts";
import type { PixelMeasures } from "./image_pixels.mts";
import type { ResourceOutcome } from "./resource_checks.mts";
import { IMAGE_VARIANTS } from "./image_variant_definitions.mts";
import { recordImageDetails } from "./safe_fetch.mts";

// the response an image came in, or why there was none
export type ImageResponse = {
	status?: number;
	statusText?: string;
	contentType?: string;
	finalUrl?: string; // where the response came from, after any redirects
	expires?: string;
	cacheControl?: string;
	elapsedMs?: number;
	error?: string; // why it could not be retrieved
	timedOut?: boolean;
};

// the characteristics read from the header of an image
export type ImageCharacteristics = ImageInfo & {
	aspectRatio?: number; // the width divided by the height, to 3 decimals
	shape?: string; // the shape of table 8 of A177 that it has, within 1%: 16:9, 1:1, 4:3 or 2:3
};

export type ImageDetails = {
	url?: string; // the URL of the image, or
	inline?: true; // an inline (data:) image, or
	file?: string; // the name of an uploaded image
	document?: string; // the document that refers to it, when that is a traversed document
	line?: number; // the line of the element that refers to it
	response?: ImageResponse;
	image?: ImageCharacteristics;
	pixels?: PixelMeasures; // with the colour checks
	scaled?: { requestedWidth: number; url: string; response: ImageResponse; image?: ImageCharacteristics }; // with the scaling check
};

// where an image is referred to
export type ImageReference = { document?: string; line?: number };

const round = (value: number): number => Math.round(value * 1000) / 1000;

// how far from a shape of table 8 an image may be, as a share of the ratio: as for IMV004
const SHAPE_TOLERANCE = 0.01;
const SHAPES = [...new Map(IMAGE_VARIANTS.map(({ shape }) => [`${shape.width}:${shape.height}`, shape.width / shape.height]))];

export function imageCharacteristics(image: ImageInfo): ImageCharacteristics {
	if (!image.width || !image.height) return { ...image };
	const ratio = image.width / image.height;
	const shape = SHAPES.find(([, expected]) => Math.abs(ratio - expected) / expected <= SHAPE_TOLERANCE)?.[0];
	return { ...image, aspectRatio: round(ratio), ...(shape ? { shape } : {}) };
}

const imageResponse = (outcome: ResourceOutcome): ImageResponse => ({
	status: outcome.status,
	statusText: outcome.statusText || undefined,
	contentType: outcome.contentType ?? undefined,
	finalUrl: outcome.url,
	expires: outcome.expires ?? undefined,
	cacheControl: outcome.cacheControl ?? undefined,
	elapsedMs: outcome.elapsedMs == undefined ? undefined : Math.round(outcome.elapsedMs),
	error: outcome.error,
	timedOut: outcome.timedOut || undefined,
});

const pixelDetails = (pixels: PixelMeasures): PixelMeasures =>
	pixels.readable
		? {
				readable: true,
				transparentShare: round(pixels.transparentShare),
				whiteShare: round(pixels.whiteShare),
				luminance: round(pixels.luminance),
				contrastWithBlack: round(pixels.contrastWithBlack),
				contrastWithWhite: round(pixels.contrastWithWhite),
			}
		: pixels;

/**
 * record the details of a retrieved image, when the validation asks for them. An image is recorded once per validation
 *
 * @param {string}          url        the URL of the image
 * @param {ResourceOutcome} outcome    its retrieval
 * @param {ImageReference}  reference  where it is referred to
 * @param {object}          scaled     the request for the image at another width, and its retrieval, when that is checked
 */
export function recordImage(
	url: string,
	outcome: ResourceOutcome,
	reference: ImageReference = {},
	scaled?: { requestedWidth: number; url: string; outcome: ResourceOutcome }
): void {
	recordImageDetails(url, () => ({
		url,
		...reference,
		response: imageResponse(outcome),
		image: outcome.image && imageCharacteristics(outcome.image),
		pixels: outcome.pixels && pixelDetails(outcome.pixels),
		scaled: scaled && {
			requestedWidth: scaled.requestedWidth,
			url: scaled.url,
			response: imageResponse(scaled.outcome),
			image: scaled.outcome.image && imageCharacteristics(scaled.outcome.image),
		},
	}));
}

/**
 * record the details of an inline (data:) image, when the validation asks for them. It is identified by where it is, not by
 * its content
 *
 * @param {ImageInfo}      image      the properties read from the image
 * @param {PixelMeasures}  pixels     the measures of its pixels, with the colour checks
 * @param {ImageReference} reference  where it is
 */
export function recordInlineImage(image: ImageInfo, pixels: PixelMeasures | undefined, reference: ImageReference): void {
	recordImageDetails(undefined, () => ({ inline: true, ...reference, image: imageCharacteristics(image), pixels: pixels && pixelDetails(pixels) }));
}

/**
 * record the details of an image that was uploaded to be validated
 *
 * @param {string}        file    the name of the file
 * @param {ImageInfo}     image   the properties read from the image
 * @param {PixelMeasures} pixels  the measures of its pixels, with the colour checks
 */
export function recordImageFile(file: string, image: ImageInfo, pixels: PixelMeasures | undefined): void {
	recordImageDetails(undefined, () => ({ file, image: imageCharacteristics(image), pixels: pixels && pixelDetails(pixels) }));
}
