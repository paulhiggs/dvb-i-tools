/**
 * image_variant_definitions.ts
 *
 *  DVB-I-tools
 *  Copyright (c) 2026, Paul Higgs
 *  BSD-2-Clause license, see LICENSE.txt file
 *
 * The image variants of table 8 of A177r8 clause 5.2.8.2.1 (issue #153). They are in a module of their own, which imports
 * only the revisions, so that the markets (markets.ts) can check the variants a market requires, and the service list registry
 * (slr_query.ts) can check the image_variant of a query without the validation (issue #313)
 */

import { A177Revision } from "./revisions.ts"

// the query parameter of a request for a service list, a registry response or a content guide (A177r8 clause 5.2.8.2.1)
export const IMAGE_VARIANT_PARAMETER = "image_variant"

/**
 * the image variants of table 8 of A177r8 clause 5.2.8.2.1, each with the first revision of A177 that has it (issue #153):
 * - the parameter and 9 of the variants are in the first version of A177 (TM-IPI3480r22), for the content guide requests.
 *   Its table 35 (clause 6.9.2) lists 8 of them: 16x9_colour, square_colour, 16x9_white, square_white, and the 16:9 and 1:1
 *   colour_light and colour_dark. 4x3_colour was left out of the table, but is a term of its ImageVariantCS (clause 6.12.9,
 *   urn:fvc:metadata:cs:ImageVariantCS:2017-02:4x3_colour). A177r1 (TM-I0009r18) and A177r2 (TM-I0055r8) are the same.
 *   A177r3 added the parameter to service list requests (its change history)
 * - the 2:3 variants are from A177r8 ("Portrait formatted images")
 */
export type ImageVariant = Readonly<{
	value: string
	label: string
	since: A177Revision
	shape: Readonly<{ width: number; height: number }> // the aspect ratio of its images
	transparent: boolean // its images are "on transparent"
}>
const SHAPES = { "16x9": { width: 16, height: 9 }, square: { width: 1, height: 1 }, "4x3": { width: 4, height: 3 }, "2x3": { width: 2, height: 3 } }
const variant = (value: string, label: string, since: A177Revision): ImageVariant => ({
	value,
	label,
	since,
	shape: SHAPES[value.split("_")[0] as keyof typeof SHAPES],
	transparent: label.endsWith("on transparent"),
})
export const IMAGE_VARIANTS: readonly ImageVariant[] = Object.freeze([
	variant("16x9_colour", "16:9 colour", A177Revision.r0),
	variant("square_colour", "1:1 colour", A177Revision.r0),
	variant("4x3_colour", "4:3 colour", A177Revision.r0),
	variant("2x3_colour", "2:3 colour", A177Revision.r8),
	variant("16x9_white", "16:9 white on transparent", A177Revision.r0),
	variant("square_white", "1:1 white on transparent", A177Revision.r0),
	variant("2x3_white", "2:3 white on transparent", A177Revision.r8),
	variant("16x9_colour_light", "16:9 colour light on transparent", A177Revision.r0),
	variant("square_colour_light", "1:1 colour light on transparent", A177Revision.r0),
	variant("2x3_colour_light", "2:3 colour light on transparent", A177Revision.r8),
	variant("16x9_colour_dark", "16:9 colour dark on transparent", A177Revision.r0),
	variant("square_colour_dark", "1:1 colour dark on transparent", A177Revision.r0),
	variant("2x3_colour_dark", "2:3 colour dark on transparent", A177Revision.r8),
])
export const variantNamed = (value: string | undefined): ImageVariant | undefined => IMAGE_VARIANTS.find((v) => v.value == value)

// whether a value is one of the image variants of table 8 (the values are in lower case, and are compared as they are)
export const isImageVariant = (value: string): boolean => IMAGE_VARIANTS.some((v) => v.value == value)
