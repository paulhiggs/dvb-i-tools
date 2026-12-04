/**
 * image_pixels.mts
 *
 *  DVB-I-tools
 *  Copyright (c) 2026, Paul Higgs
 *  BSD-2-Clause license, see LICENSE.txt file
 *
 * The pixels of an image, decoded with sharp (libvips) when the colour checks are asked for (Image checking "Yes with colour
 * checks", images=colour or scaled-colour, issue #179). Only measures of the pixels are kept, not the pixels: whether the
 * image can be decoded, how much of it is transparent, and the colour of what is visible, weighted by opacity. They are
 * statistical, so the image is first reduced to at most MEASURE_SIZE pixels on its longer side, which bounds the cost of a
 * large image
 */

import sharp from "sharp";

// the side of the reduced image that the measures are made on
const MEASURE_SIZE = 256;
// the most pixels an image may have to be decoded, against images made to exhaust the memory (a 5000 x 5000 image)
const MAX_PIXELS = 5000 * 5000;
// an image is transparent where its alpha is below this (out of 255): about 6%
const TRANSPARENT_ALPHA = 16;
// a pixel is near-white when each of its channels is at least this (out of 255)
const NEAR_WHITE = 225;

export type PixelMeasures =
	| {
			readable: true;
			transparentShare: number; // the share of the pixels that are transparent, 0 to 1
			whiteShare: number; // the share of the visible pixels (weighted by opacity) that are near-white, 0 to 1
			luminance: number; // the relative luminance (WCAG 2) of the visible pixels, weighted by opacity, 0 (black) to 1 (white)
			contrastWithBlack: number; // the WCAG 2 contrast ratio of that luminance with black, 1 to 21
			contrastWithWhite: number; // and with white
	  }
	| { readable: false; problem: string };

// the relative luminance of an sRGB colour (WCAG 2)
const linear = (c: number) => {
	const v = c / 255;
	return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
};
const luminanceOf = (r: number, g: number, b: number) => 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
export const contrastRatio = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);

/**
 * decode an image and measure its pixels
 *
 * @param {Buffer} content  the image, as retrieved (or the data of an inline image)
 * @returns {Promise<PixelMeasures>} the measures, or why the image cannot be decoded. It never rejects
 */
export async function measurePixels(content: Buffer): Promise<PixelMeasures> {
	try {
		const { data, info } = await sharp(content, { limitInputPixels: MAX_PIXELS, animated: false })
			.resize({ width: MEASURE_SIZE, height: MEASURE_SIZE, fit: "inside", withoutEnlargement: true })
			.ensureAlpha()
			.raw()
			.toBuffer({ resolveWithObject: true });
		const pixels = info.width * info.height;
		if (pixels == 0) return { readable: false, problem: "the image has no pixels" };
		let transparent = 0,
			opacity = 0,
			luminance = 0,
			white = 0;
		for (let i = 0; i < data.length; i += 4) {
			const alpha = data[i + 3];
			if (alpha < TRANSPARENT_ALPHA) transparent++;
			if (alpha == 0) continue;
			const weight = alpha / 255;
			opacity += weight;
			luminance += weight * luminanceOf(data[i], data[i + 1], data[i + 2]);
			if (Math.min(data[i], data[i + 1], data[i + 2]) >= NEAR_WHITE) white += weight;
		}
		const visible = opacity > 0 ? luminance / opacity : 0;
		return {
			readable: true,
			transparentShare: transparent / pixels,
			whiteShare: opacity > 0 ? white / opacity : 0,
			luminance: visible,
			contrastWithBlack: contrastRatio(visible, 0),
			contrastWithWhite: contrastRatio(visible, 1),
		};
	} catch (error) {
		return { readable: false, problem: error instanceof Error ? error.message : String(error) };
	}
}
