/**
 * related_material_checks.ts
 *
 *  DVB-I-tools
 *  Copyright (c) 2021-2026, Paul Higgs
 *  BSD-2-Clause license, see LICENSE.txt file
 *
 * Checks performed in <RelatedMaterial> elements based on their use in DVB-I
 */

import { mpeg7 } from "dvb-i-common/internal/MPEG7_definitions.ts"
import { tva, tvaEA, tvaEC } from "dvb-i-common/internal/TVA_definitions.ts"
import { dvbi, dvbiEA } from "dvb-i-common/internal/DVB-I_definitions.ts"

import { WARNING } from "./error_list.ts"
import ErrorList from "./error_list.ts"
import { checkLanguage } from "./multilingual_element.ts"
import { checkAttributes, checkTopElementsAndCardinality } from "./schema_checks.ts"
import { isJPEGmime, isPNGmime, validImageSet, isAllowedImageMime } from "dvb-i-common/internal/MIME_checks.ts"
import { isHTTPURL, isInlineImage, isDataURI } from "dvb-i-common/internal/pattern_checks.ts"
import { cg_InvalidHrefValue, InvalidURL, keys, NoChildElement, parameterCheck } from "./common_errors.ts"
import { quote } from "dvb-i-common/internal/utils.ts"
import { AIT_ROLE_TEMPLATE } from "./MHP_definitions.ts"
import { CG_SchemaVersion } from "./cg_check.ts"
import { cgVersions, slVersions } from "dvb-i-common/internal/DVB-I_definitions.ts"
import { SL_SchemaVersion } from "./sl_data_versions.ts"
import { SLR_SchemaVersion } from "./slr_data_versions.ts"
import { checkReferencedResource, ValidateAnySignaturePolicy } from "./resource_checks.ts"

import { FoundDocumentItems } from "./sl_check.ts"
import type { ContentGuideReferences } from "./cg_common.ts"
import type { MarketImageKind } from "./markets.ts"
import type { XmlElement } from "libxml2-wasm"

// the signature policy check is with the other checks of referenced resources, and is also available from here
export { ValidateAnySignaturePolicy }

const mimeExtractor: RegExp = new RegExp(/^data:(?<mime>(?:\w+\/(?:(?!;).)+)?)((?:;[\w=]*[^;])*),(.+)$/, "i")
function contentMatches(dataURI: string, contentType: string): boolean {
	const prse = dataURI.match(mimeExtractor)
	return prse?.groups?.mime == contentType || prse?.groups?.mime.length == 0
}

// the images of a service list, service list registry response or content guide source, by their HowRelatedCS term (issue #78):
// the clause that defines each, and the clause that requires an image/jpeg or image/png among them. Clause 5.2.5.3 does not say
// so for an out of service image, but table 59 does for every RelatedMaterial
const SERVICE_IMAGES: Record<string, { name: string; clause: string; formatClause: string }> = {
	"1000.1": { name: "out of service image", clause: "A177r8 clause 5.2.5.3", formatClause: "A177r8 clause 6.10.13, table 59" },
	"1000.2": { name: "content finished image", clause: "A177r8 clause 5.2.7.3", formatClause: "A177r8 clause 5.2.7.3" },
	"1001.1": { name: "service list logo", clause: "A177r8 clause 5.2.6.1", formatClause: "A177r8 clause 5.2.6.1" },
	"1001.2": { name: "service logo", clause: "A177r8 clause 5.2.6.2", formatClause: "A177r8 clause 5.2.6.2" },
	"1001.3": { name: "service banner", clause: "A177r8 clause 5.2.6.4", formatClause: "A177r8 clause 5.2.6.4" },
	"1002.1": { name: "content guide source logo", clause: "A177r8 clause 5.2.6.3", formatClause: "A177r8 clause 5.2.6.3" },
}
const DVB_HOW_RELATED = "urn:dvb:metadata:cs:HowRelatedCS:"

/**
 * the kind of image that a HowRelated@href of the DVB HowRelatedCS gives, for a service list, a service list registry response or a
 * content guide source (A177r8 annex D.1)
 *
 * @param {string} href  the HowRelated@href
 * @returns the name of the kind of image, the clause that defines it and the clause that requires an image/jpeg or image/png
 *          among its images, or undefined when the term is not one of these images
 */
export function serviceImageKind(href?: string | null): { name: string; clause: string; formatClause: string } | undefined {
	if (!href?.startsWith(DVB_HOW_RELATED)) return undefined
	return SERVICE_IMAGES[href.slice(href.lastIndexOf(":") + 1)]
}

/**
 * verifies if the specified RelatedMaterial contains a image of the specified type(s). Only a single image is permitted and the format
 * specified in <MediaLocator><MediaURI> must match that specified in <Format>
 *
 * @param {XmlElement} RelatedMaterial   the <RelatedMaterial> element (a libxmls ojbect tree) to be checked
 * @param {string}     location          The printable name used to indicate the location of the <RelatedMaterial> element being checked. used for error reporting
 * @param {string[]}   allowedHowRelated The set of permitted values
 * @param {FoundDocumentItems} documentInfo
 *                  signaturePolicies    Signature Verification policies defined in this service list
 * @param {ErrorList}  errs              The class where errors and warnings relating to the serivce list processing are stored
 * @param {string}     errCode           Error code prefix for reporting
 */
function validateImageRelatedMaterial(
	RelatedMaterial: XmlElement,
	location: string,
	allowedHowRelated: string[],
	documentInfo: FoundDocumentItems,
	errs: ErrorList,
	errCode: string
) {
	if (!parameterCheck("validateImageRelatedMaterial", RelatedMaterial, tva.e_RelatedMaterial, errs, "PS000")) return

	checkTopElementsAndCardinality(
		RelatedMaterial,
		[{ name: tva.e_HowRelated }, { name: tva.e_Format, minOccurs: 0 }, { name: tva.e_MediaLocator }],
		tvaEC.RelatedMaterial,
		false,
		errs,
		`${errCode}-1`
	)

	let HowRelated: XmlElement | undefined = undefined,
		Format: XmlElement | undefined = undefined,
		MediaLocator: XmlElement | undefined = undefined
	// just use the first instance of any specified element
	RelatedMaterial.forEachChildElement((child) => {
		switch (child.name) {
			case tva.e_HowRelated:
				if (!HowRelated) HowRelated = child
				break
			case tva.e_Format:
				if (!Format) Format = child
				break
			case tva.e_MediaLocator:
				if (!MediaLocator) MediaLocator = child
				break
		}
	})

	if (!HowRelated || !MediaLocator) return
	checkAttributes(HowRelated, [tva.a_href], [], tvaEA.HowRelated, errs, `${errCode}-2`)

	const hrHref = (HowRelated as XmlElement).attrAnyNsValueOr(tva.a_href)
	if (hrHref && !allowedHowRelated.includes(hrHref)) {
		errs.addError({
			code: `${errCode}-10`,
			message: `${tva.a_href.attribute(tva.e_HowRelated)}=${hrHref.quote()} is not valid for this use`,
			fragment: HowRelated,
			key: keys.k_InvalidHRef,
			clause: "A177r8 clause 6.10.13, table 59",
		})
		return
	}

	let isJPEG: boolean = false,
		isPNG: boolean = false,
		StillPictureFormat: XmlElement | undefined = undefined
	if (Format) {
		checkTopElementsAndCardinality(Format, [{ name: tva.e_StillPictureFormat }], tvaEC.Format, false, errs, `${errCode}-11`)
		errs.errorDescription({ code: `${errCode}-11`, description: "Only the StillPictureFormat sub-element is permitted.", clause: "A177r8 clause 6.10.13, table 59" })
		;(Format as XmlElement).forEachNamedChildElement(tva.e_StillPictureFormat, (StillPicture) => {
			StillPictureFormat = StillPicture
			checkAttributes(StillPicture, [tva.a_horizontalSize, tva.a_verticalSize, tva.a_href], [], tvaEA.StillPictureFormat, errs, `${errCode}-12`)
			const childHref = StillPicture.attrAnyNsValueOr(tva.a_href)
			if (childHref)
				switch (childHref) {
					case mpeg7.JPEG_IMAGE_CS_VALUE:
						isJPEG = true
						break
					case mpeg7.PNG_IMAGE_CS_VALUE:
						isPNG = true
						break
					default:
						errs.addError(
							cg_InvalidHrefValue(
								childHref,
								StillPicture,
								`${RelatedMaterial.name}.${tva.e_Format}.${tva.e_StillPictureFormat}`,
								`${errCode}-13`,
								"A177r8 clause 6.10.13, table 59"
							)
						)
				}
		})
	}

	checkTopElementsAndCardinality(MediaLocator, [{ name: tva.e_MediaUri }], tvaEC.MediaLocator, false, errs, `${errCode}-21`)

	let hasMediaURI = false
	;(MediaLocator as XmlElement).forEachNamedChildElement(tva.e_MediaUri, (MediaUri) => {
		hasMediaURI = true
		checkAttributes(
			MediaUri,
			[tva.a_contentType],
			CG_SchemaVersion(MediaUri.documentNamespace()) >= cgVersions.r3 ? [tva.a_integrity, tva.a_verificationPolicy] : [],
			tvaEA.MediaUri,
			errs,
			`${errCode}-22`
		)
		const MediaUri_contentType = MediaUri.attrAnyNsValueOr(tva.a_contentType)
		if (MediaUri_contentType) {
			if (!isAllowedImageMime(MediaUri_contentType))
				errs.addError({
					code: `${errCode}-23`,
					message: `invalid ${tva.a_contentType.attribute(tva.e_MediaLocator)}=${MediaUri_contentType.quote()} specified for ${RelatedMaterial.name.elementize()} in ${location}`,
					fragment: MediaUri,
					key: "invalid format",
					description: "at least one image shall be provided with the Media Type image/jpeg or image/png for compatibility purposes",
					clause: "A177r8 clause 6.10.13, table 59",
				})
			if (StillPictureFormat && ((isJPEGmime(MediaUri_contentType) && !isJPEG) || (isPNGmime(MediaUri_contentType) && !isPNG))) {
				errs.addError({
					code: `${errCode}-24`,
					clause: "A177r8 clause 6.10.13, table 59",
					description:
						"Only the StillPictureFormat sub-element of Format is permitted. It describes the same image as the MediaUri@contentType, so the two give the same media type.",
					message: `conflicting media types in ${tva.e_StillPictureFormat.elementize()} and ${tva.e_MediaUri.elementize()} for ${location}`,
					fragments: [StillPictureFormat, MediaUri],
					key: "invalid format",
				})
			}
		}
		checkReferencedResource(
			MediaUri,
			documentInfo,
			errs,
			{ digest: `${errCode}-25`, policy: `${errCode}-26` },
			{ contentType: MediaUri_contentType, kind: "promotionalStillImage" }
		)

		if (!isHTTPURL(MediaUri.content) && !isDataURI(MediaUri.content))
			errs.addError({
				code: `${errCode}-27`,
				clause: "A177r8 clause 6.10.13, table 59",
				description: "MediaLocator specifies the location of the media asset: the MediaUri of an image is the URL of the image, or a data: URI that contains it.",
				message: `${tva.e_MediaUri.elementize()}=${MediaUri.content.quote()} is not a valid Image URL or data URI`,
				key: keys.k_InvalidURL,
				fragment: MediaUri,
			})
		if (isDataURI(MediaUri.content) && MediaUri_contentType && !contentMatches(MediaUri.content, MediaUri_contentType))
			errs.addError({
				code: `${errCode}-28`,
				clause: "A177r8 clause 6.10.13, table 59",
				description: "The media type of the image in a data: URI is the MediaUri@contentType.",
				message: `Content Type in data: URI does not match ${tva.a_contentType.attribute()}`,
				key: keys.k_InvalidURL,
				fragment: MediaUri,
			})
	})
	const MediaLocator_contentLanguage = (MediaLocator as XmlElement).attrAnyNsValueOr(dvbi.a_contentLanguage)
	if (MediaLocator_contentLanguage)
		checkLanguage(MediaLocator_contentLanguage, MediaLocator, errs, `${errCode}-29`, `${dvbi.a_contentLanguage.attribute(tva.e_MediaLocator)} value`)
	if (!hasMediaURI)
		errs.addError({
			code: `${errCode}-29`,
			clause: "A177r8 clause 6.10.13, table 59",
			description: "MediaLocator is mandatory, and specifies the location of the media asset or content in its MediaUri.",
			message: `${tva.e_MediaUri.elementize()} not specified for ${tva.e_MediaLocator.elementize()} logo in ${location}`,
			fragment: MediaLocator,
			key: `no ${tva.e_MediaUri}`,
		})
}

/**
 * verifies if the specified RelatedMaterial contains a Promotional Still Image (per A177 clause 6.10.13). Only a single image is permitted and the format
 * specified in <MediaLocator><MediaURI> must match that specified in <Format>
 *
 * @param {XmlElement} RelatedMaterial   the <RelatedMaterial> element (a libxmls ojbect tree) to be checked
 * @param {string}     location          The printable name used to indicate the location of the <RelatedMaterial> element being checked. used for error reporting
 * @param {FoundDocumentItems} documentInfo
 *                  signaturePolicies    Signature Verification policies defined in this service list
 * @param {ErrorList}  errs              The class where errors and warnings relating to the serivce list processing are stored
 * @param {string}     errCode           Error code prefix for reporting
 */
export function ValidatePromotionalStillImage(RelatedMaterial: XmlElement, location: string, documentInfo: FoundDocumentItems, errs: ErrorList, errCode: string): void {
	validateImageRelatedMaterial(RelatedMaterial, location, [tva.cs_PromotionalStillImage], documentInfo, errs, errCode)
}

/**
 * verifies if the images provided in <MediaLocator> elments are valid according to specification
 *
 * @param {XmlElement} Element            The <RelatedMaterial> element
 * @param {string}     location           The printable name used to indicate the location of the <RelatedMaterial> element being checked. used for error reporting
 * @param {FoundDocumentItems} documentInfo
 *                  signaturePolicies     Signature Verification policies defined in this service list
 * @param {ErrorList}  errs               The class where errors and warnings relating to the service list processing are stored
 * @param {string}     errCode            Error code prefix for reporting
 * @param {MarketImageKind} kind          the kind of logo, for the sizes that a market stipulates (issue #119), if it has one
 */
export function checkValidLogos(RelatedMaterial: XmlElement, location: string, documentInfo: FoundDocumentItems, errs: ErrorList, errCode: string, kind?: MarketImageKind): void {
	if (!RelatedMaterial) return

	const specifiedMediaTypes: string[] = []
	const image = serviceImageKind(RelatedMaterial.getAnyNs(tva.e_HowRelated)?.attrAnyNsValueOr(dvbi.a_href)),
		clause = image?.clause ?? "A177r8 clause 5.2.6",
		formatClause = image?.formatClause ?? "A177r8 clause 5.2.6"
	const namespace = RelatedMaterial.documentNamespace(),
		revision = SL_SchemaVersion(namespace).known ? SL_SchemaVersion(namespace) : SLR_SchemaVersion(namespace),
		fromA177r8 = revision >= slVersions.r8
	RelatedMaterial.forEachNamedChildElement(tva.e_MediaLocator, (MediaLocator) => {
		checkTopElementsAndCardinality(MediaLocator, [{ name: tva.e_MediaUri }], tvaEC.MediaLocator, false, errs, `${errCode}-1`)
		checkAttributes(MediaLocator, [], [dvbi.a_contentLanguage, dvbi.a_verificationPolicy], dvbiEA.MediaLocator, errs, `${errCode}-2`)

		const MediaLocator_language = MediaLocator.attrAnyNsValueOr(dvbi.a_contentLanguage)
		if (MediaLocator_language) checkLanguage(MediaLocator_language, MediaLocator, errs, `${errCode}-3`, `${dvbi.a_contentLanguage.attribute(MediaLocator.name)} value`)
		MediaLocator.forEachNamedChildElement(tva.e_MediaUri, (MediaUri) => {
			// @integrity and @verificationPolicy are in TV-Anytime 2027, imported from A177r8. @deviceType is only for a linked application (#132)
			checkAttributes(MediaUri, [tva.a_contentType], fromA177r8 ? [tva.a_integrity, tva.a_verificationPolicy] : [], tvaEA.MediaUri, errs, `${errCode}-4`)
			const MediaURI_contentType = MediaUri.attrAnyNsValueOr(tva.a_contentType)
			if (MediaURI_contentType) {
				if (!isAllowedImageMime(MediaURI_contentType))
					errs.addError({
						code: `${errCode}-5`,
						clause: formatClause,
						description:
							"At least one logo shall be provided with the Media Type image/jpeg or image/png for compatibility purposes, and other image formats including image/webp may be optionally provided.",
						type: WARNING,
						message: `non-standard ${tva.a_contentType.attribute()} ${MediaURI_contentType.quote()} specified for ${tva.e_RelatedMaterial.elementize()}${tva.e_MediaLocator.elementize()} in ${location}`,
						key: `non-standard ${tva.a_contentType.attribute(tva.e_MediaUri)}`,
						fragment: MediaUri,
					})
				specifiedMediaTypes.push(MediaURI_contentType)
			}

			checkReferencedResource(MediaUri, documentInfo, errs, { digest: `${errCode}-6`, policy: `${errCode}-7` }, { contentType: MediaURI_contentType, kind })

			if (!isHTTPURL(MediaUri.content) && !isInlineImage(MediaUri.content))
				errs.addError(InvalidURL(MediaUri.content, MediaUri, tva.e_MediaUri.elementize(), `${errCode}-8`, clause))
			// the media type of a data: URI and @contentType (A177r8 clause 5.2.6.2, issue #78)
			if (isDataURI(MediaUri.content) && MediaURI_contentType && !contentMatches(MediaUri.content, MediaURI_contentType))
				errs.addError({
					code: `${errCode}-9`,
					clause: "A177r8 clause 5.2.6.2",
					description:
						"When an IETF RFC 2397 data URL is used to convey the image, the media type in the URI shall always be specified and shall match the value of the @contentType attribute.",
					message: `the media type of the data: URI does not match ${tva.a_contentType.attribute(tva.e_MediaUri)} ${MediaURI_contentType.quote()} in ${location}`,
					key: keys.k_InvalidURL,
					fragment: MediaUri,
				})
		})
	})

	if (specifiedMediaTypes.length != 0 && !validImageSet(specifiedMediaTypes)) {
		// -7 is the prefix of the signature policy findings of checkReferencedResource() above (issue #78)
		errs.addError({
			code: `${errCode}-10`,
			clause: formatClause,
			message: `A PNG or JPG image must be specified when other MIME types are used${image ? ` for the ${image.name}` : ""}`,
			key: "invalid image set",
			line: RelatedMaterial.line,
			description: "At least one image shall be provided with the Media Type image/jpeg or image/png for compatibility purposes",
		})
	}
}

// the <RelatedMaterial> of the <BasicDescription> of a content guide response (A177r8 clause 6.10.5, issue #328, from cg_check.ts)

/**
 * validate the <RelatedMaterial> elements specified
 *
 * @param {XmlElement} BasicDescription  the element whose children should be checked
 * @param {ErrorList}  errs              errors found in validaton
 */
export function ValidateRelatedMaterial_PromotionalStillImage(BasicDescription: XmlElement, errs: ErrorList): void {
	if (!parameterCheck("ValidateRelatedMaterial_PromotionalStillImage", BasicDescription, tva.e_BasicDescription, errs, "RMPSI000")) return

	const di = new FoundDocumentItems(false)
	BasicDescription.forEachNamedChildElement(tva.e_RelatedMaterial, (RelatedMaterial) =>
		ValidatePromotionalStillImage(RelatedMaterial, `${BasicDescription.name.elementize()} in ${BasicDescription.parent!.name.elementize()}`, di, errs, "RMPSI001")
	)
}

/**
 * validate the <RelatedMaterial> elements containing pagination links
 *
 * @param {XmlElement} BasicDescription   the element whose children should be checked
 * @param {string}     Location           The location of the Basic Description element
 * @param {ErrorList}  errs               errors found in validaton
 */
export function ValidateRelatedMaterial_Pagination(BasicDescription: XmlElement, Location: string, errs: ErrorList): void {
	if (!parameterCheck("ValidateRelatedMaterial_Pagination", BasicDescription, tva.e_BasicDescription, errs, "VP000")) return

	function checkLinkCounts(elements: XmlElement[], label: string, errs: ErrorList, errCode: string): number {
		if (elements.length > 1) {
			errs.addError({
				code: errCode,
				clause: "A177r8 clause 6.9, table 40",
				description: "Table 40 gives the pagination links: the first, previous, next and last pages, each given once.",
				message: `more than 1 ${quote(`${label} pagination`)} link is specified`,
				multiElementError: elements,
			})
			return 1
		}
		return 0
	}

	const countPaginationFirst: XmlElement[] = [],
		countPaginationPrev: XmlElement[] = [],
		countPaginationNext: XmlElement[] = [],
		countPaginationLast: XmlElement[] = []
	BasicDescription.forEachNamedChildElement(tva.e_RelatedMaterial, (RelatedMaterial) => {
		const HowRelated = RelatedMaterial.getAnyNs(tva.e_HowRelated)
		if (!HowRelated) errs.addError(NoChildElement(tva.e_HowRelated.elementize(), RelatedMaterial, Location, "VP001", "A177r8 clause 6.9, table 40"))
		else {
			checkAttributes(HowRelated, [tva.a_href], [], tvaEA.HowRelated, errs, "VP002")
			const HowRelated_href = HowRelated.attrAnyNsValueOr(tva.a_href)
			switch (HowRelated_href) {
				case dvbi.PAGINATION_FIRST_URI:
					countPaginationFirst.push(HowRelated)
					break
				case dvbi.PAGINATION_PREV_URI:
					countPaginationPrev.push(HowRelated)
					break
				case dvbi.PAGINATION_NEXT_URI:
					countPaginationNext.push(HowRelated)
					break
				case dvbi.PAGINATION_LAST_URI:
					countPaginationLast.push(HowRelated)
					break
			}
			const MediaLocator = RelatedMaterial.getAnyNs(tva.e_MediaLocator)
			const MediaURI = MediaLocator ? MediaLocator.getAnyNs(tva.e_MediaUri) : null
			if (MediaURI) {
				if (!isHTTPURL(MediaURI.content))
					errs.addError({
						code: "VP015",
						clause: "A177r8 clause 6.9, table 40",
						description: "A DVB-I client shall only use the provided relative links, without modification, in order to traverse the results set.",
						message: `${tva.e_MediaUri.elementize()}=${MediaURI.content.quote()} is not a valid Pagination URL`,
						key: keys.k_InvalidURL,
						fragment: MediaURI,
					})
			} else
				errs.addError({
					code: "VP010",
					clause: "A177r8 clause 6.9, table 40",
					description: "The navigation links are held as RelatedMaterial elements in the GroupInformation fragment of the response, with the URL of the page in their MediaUri.",
					message: `${tva.e_MediaLocator.elementize()}${tva.e_MediaUri.elementize()} not specified for pagination link`,
					fragment: RelatedMaterial,
					key: keys.k_MissingElement,
				})
		}
	})

	const linkCountErrs =
		checkLinkCounts(countPaginationFirst, "first", errs, "VP011") +
		checkLinkCounts(countPaginationPrev, "previous", errs, "VP012") +
		checkLinkCounts(countPaginationNext, "next", errs, "VP013") +
		checkLinkCounts(countPaginationLast, "last", errs, "VP014")

	if (linkCountErrs == 0) {
		const numPaginations = countPaginationFirst.length + countPaginationPrev.length + countPaginationNext.length + countPaginationLast.length
		if (numPaginations != 0 && numPaginations != 2 && numPaginations != 4)
			errs.addError({
				code: "VP020",
				clause: "A177r8 clause 6.9, table 40",
				description:
					'Where pagination is possible, all links of table 40 are included, except that the "First" and "Previous" links shall be omitted from the first page, and the "Next" and "Last" links from the last page.',
				message: `only 0, 2 or 4 paginations links may be signalled in ${tva.e_RelatedMaterial.elementize()} elements for ${Location}`,
				multiElementError: countPaginationFirst.concat(countPaginationPrev).concat(countPaginationNext).concat(countPaginationLast),
			})
		else if (numPaginations == 2) {
			if (countPaginationPrev.length == 1 && countPaginationLast.length == 1)
				errs.addError({
					code: "VP021",
					clause: "A177r8 clause 6.9, table 40",
					description:
						'Where pagination is possible, all links of table 40 are included, except that the "First" and "Previous" links shall be omitted from the first page, and the "Next" and "Last" links from the last page.',
					message: `"previous" and "last" links cannot be specified alone`,
					multiElementError: countPaginationPrev.concat(countPaginationLast),
				})
			if (countPaginationFirst.length == 1 && countPaginationNext.length == 1)
				errs.addError({
					code: "VP022",
					clause: "A177r8 clause 6.9, table 40",
					description:
						'Where pagination is possible, all links of table 40 are included, except that the "First" and "Previous" links shall be omitted from the first page, and the "Next" and "Last" links from the last page.',
					message: `"first" and "next" links cannot be specified alone`,
					multiElementError: countPaginationFirst.concat(countPaginationNext),
				})
		}
	}
}

/**
 * validate the <RelatedMaterial> elements in  More Episodes response
 *
 * @param {XmlElement} BasicDescription   the element whose children should be checked
 * @param {ErrorList}  errs               errors found in validaton
 */
export function ValidateRelatedMaterial_MoreEpisodes(BasicDescription: XmlElement, errs: ErrorList): void {
	if (!parameterCheck("ValidateRelatedMaterial_MoreEpisodes", BasicDescription, tva.e_BasicDescription, errs, "RMME000")) return
	const di = new FoundDocumentItems(false)

	switch (BasicDescription.parent!.name) {
		case tva.e_ProgramInformation:
			BasicDescription.forEachNamedChildElement(tva.e_RelatedMaterial, (RelatedMaterial) => ValidatePromotionalStillImage(RelatedMaterial, "More Episodes", di, errs, "RMME001"))
			break
		case tva.e_GroupInformation:
			ValidateRelatedMaterial_Pagination(BasicDescription, "More Episodes", errs)
			break
	}
}

/** TemplateAITPromotional Still Image
 *
 * @param {ContentGuideReferences} refs  what the checker loads, and its rules that are not moved
 * @param {ContentGuideReferences} refs  what the checker loads, and its rules that are not moved
 * @param {XmlElement} RelatedMaterial  the <RelatedMaterial> element (a libxmls ojbect tree) to be checked
 * @param {string}     Location         the printable name used to indicate the location of the <RelatedMaterial> element being checked. used for error reporting
 * @param {ErrorList}  errs             the class where errors and warnings relating to the serivce list processing are stored
 */
function ValidateTemplateAIT(refs: ContentGuideReferences, RelatedMaterial: XmlElement, Location: string, errs: ErrorList): void {
	if (!parameterCheck("ValidateTemplateAIT", RelatedMaterial, tva.e_RelatedMaterial, errs, "TA000")) return

	let HowRelated: XmlElement | undefined = undefined
	const MediaLocator: XmlElement[] = []

	RelatedMaterial.forEachChildElement((child) => {
		switch (child.name) {
			case tva.e_HowRelated:
				HowRelated = child
				break
			case tva.e_MediaLocator:
				MediaLocator.push(child)
				break
		}
	})

	if (HowRelated == undefined) {
		errs.addError(NoChildElement(tva.e_HowRelated.elementize(), RelatedMaterial, Location, "TA001", "A177r8 clause 6.10.5.6, table 46"))
		return
	}

	checkAttributes(HowRelated, [tva.a_href], [], tvaEA.HowRelated, errs, "TA002")
	const HowRelated_href = (HowRelated as XmlElement).attrAnyNsValueOr(tva.a_href)
	if (HowRelated_href) {
		if (HowRelated_href != dvbi.TEMPLATE_AIT_URI)
			errs.addError({
				code: "TA003",
				clause: "A177r8 clause 6.10.5.6, table 46",
				description: "The RelatedMaterial for the Template AIT of a Box Set has a HowRelated@href that designates a Template AIT, and determines device compatibility.",
				message: `${tva.a_href.attribute(tva.e_HowRelated)}=${HowRelated_href.quote()} does not designate a Template AIT`,
				fragment: HowRelated,
				key: "not template AIT",
			})
		else {
			if (MediaLocator.length != 0)
				MediaLocator.forEach((locator: XmlElement) => {
					let hasAuxiliaryURI = false
					locator.forEachNamedChildElement(tva.e_AuxiliaryURI, (AuxiliaryURI: XmlElement) => {
						hasAuxiliaryURI = true
						checkAttributes(
							AuxiliaryURI,
							[tva.a_contentType],
							CG_SchemaVersion(AuxiliaryURI.documentNamespace()) >= cgVersions.r3 ? [tva.a_integrity, tva.a_verificationPolicy] : [],
							tvaEA.AuxiliaryURI,
							errs,
							"TA010"
						)
						const contentType = AuxiliaryURI.attrAnyNsValueOr(tva.a_contentType)
						if (contentType && contentType != dvbi.XML_AIT_CONTENT_TYPE)
							errs.addError({
								code: "TA011",
								clause: "A177r8 clause 6.10.5.6, table 46",
								description: "The Template AIT is an XML AIT, so its @contentType is application/vnd.dvb.ait+xml.",
								message: `invalid ${tva.a_contentType.attribute()}=${contentType.quote()} specified for ${RelatedMaterial.name.elementize()}${tva.e_MediaLocator.elementize()} in ${Location}`,
								fragment: AuxiliaryURI,
								key: keys.k_InvalidValue,
							})
						checkReferencedResource(AuxiliaryURI, new FoundDocumentItems(false), errs, {
							digest: "TA021",
							policy: CG_SchemaVersion(AuxiliaryURI.documentNamespace()) >= cgVersions.r3 ? "TA022" : undefined,
						})
						if (contentType == dvbi.XML_AIT_CONTENT_TYPE) refs.validateReferencedAit(AuxiliaryURI, AIT_ROLE_TEMPLATE, errs)
					})
					if (!hasAuxiliaryURI) errs.addError(NoChildElement(tva.e_AuxiliaryURI.elementize(), locator, Location, "TA031", "A177r8 clause 6.10.5.6, table 46"))
				})
			else errs.addError(NoChildElement(tva.e_MediaLocator.elementize(), RelatedMaterial, Location, "TA041", "A177r8 clause 6.10.5.6, table 46"))
		}
	}
}

/**
 * validate the <RelatedMaterial> elements specified in a Box Set List
 *
 * @param {ContentGuideReferences} refs  what the checker loads, and its rules that are not moved
 * @param {ContentGuideReferences} refs  what the checker loads, and its rules that are not moved
 * @param {XmlElement} BasicDescription   the element whose children should be checked
 * @param {ErrorList}  errs               errors found in validaton
 */
export function ValidateRelatedMaterial_BoxSetList(refs: ContentGuideReferences, BasicDescription: XmlElement, errs: ErrorList): void {
	if (!parameterCheck("ValidateRelatedMaterial_BoxSetList", BasicDescription, tva.e_BasicDescription, errs, "RM-BSL000")) return

	const countImage: XmlElement[] = [],
		countTemplateAIT: XmlElement[] = []
	let hasPagination = false

	BasicDescription.forEachNamedChildElement(tva.e_RelatedMaterial, (RelatedMaterial) => {
		const HowRelated = RelatedMaterial.getAnyNs(tva.e_HowRelated)
		if (!HowRelated) errs.addError(NoChildElement(tva.e_HowRelated.elementize(), RelatedMaterial, undefined, "MB009", "A177r8 clause 6.10.5.6, table 46"))
		else {
			checkAttributes(HowRelated, [tva.a_href], [], tvaEA.HowRelated, errs, "MB010")
			const hrHref = HowRelated.attrAnyNsValueOr(tva.a_href)
			switch (hrHref) {
				case null:
					break
				case dvbi.TEMPLATE_AIT_URI:
					countTemplateAIT.push(HowRelated)
					ValidateTemplateAIT(refs, RelatedMaterial, BasicDescription.name.elementize(), errs)
					break
				case dvbi.PAGINATION_FIRST_URI:
				case dvbi.PAGINATION_PREV_URI:
				case dvbi.PAGINATION_NEXT_URI:
				case dvbi.PAGINATION_LAST_URI:
					// pagination links are allowed, but checked in ValidateRelatedMaterial_Pagination()
					hasPagination = true
					break
				case tva.cs_PromotionalStillImage:
					countImage.push(HowRelated)
					ValidatePromotionalStillImage(RelatedMaterial, "Box Set List", new FoundDocumentItems(false), errs, "MB012")
					break
				default:
					errs.addError(cg_InvalidHrefValue(hrHref, HowRelated, `${tva.e_RelatedMaterial.elementize()} in Box Set List`, "MB011", "A177r8 clause 6.10.5.6, table 46"))
			}
		}
	})
	if (countTemplateAIT.length == 0)
		errs.addError({
			code: "MB021",
			clause: "A177r8 clause 6.10.5.6, table 46",
			description: "The RelatedMaterial for the Template AIT of a Box Set is mandatory in a Box Set List: it determines device compatibility.",
			message: `a ${tva.e_RelatedMaterial.elementize()} element signalling the Template XML AIT must be specified for a Box Set List`,
			multiElementError: countTemplateAIT,
		})
	if (countTemplateAIT.length > 1)
		errs.addError({
			code: "MB022",
			clause: "A177r8 clause 6.10.5.6, table 46",
			description: "The RelatedMaterial for the Template AIT of a Box Set is mandatory {1} in a Box Set List.",
			message: `only one ${tva.e_RelatedMaterial.elementize()} element signalling the Template XML AIT can be specified for a Box Set List`,
			multiElementError: countTemplateAIT,
		})
	if (countImage.length > 1)
		errs.addError({
			code: "MB023",
			clause: "A177r8 clause 6.10.5.6, table 46",
			description: "A maximum of one RelatedMaterial element identifying an image shall be specified.",
			message: `only one ${tva.e_RelatedMaterial.elementize()} element signalling the promotional still image can be specified for a Box Set List`,
			multiElementError: countImage,
		})

	if (hasPagination) ValidateRelatedMaterial_Pagination(BasicDescription, "Box Set List", errs)
}

/**
 * validate the <RelatedMaterial> elements specified in a Box Set Contents
 *
 * @param {XmlElement} BasicDescription   the element whose children should be checked
 * @param {ErrorList}  errs               errors found in validaton
 */
export function ValidateRelatedMaterial_BoxSetContents(BasicDescription: XmlElement, errs: ErrorList): void {
	if (!parameterCheck("ValidateRelatedMaterial_BoxSetContents", BasicDescription, tva.e_BasicDescription, errs, "RM-BSC000")) return

	const countImage: XmlElement[] = []
	let hasPagination = false

	BasicDescription.forEachNamedChildElement(tva.e_RelatedMaterial, (RelatedMaterial) => {
		const HowRelated = RelatedMaterial.getAnyNs(tva.e_HowRelated)
		if (!HowRelated) errs.addError(NoChildElement(tva.e_HowRelated.elementize(), RelatedMaterial, undefined, "MC009", "A177r8 clause 6.10.5.6, table 46a"))
		else {
			checkAttributes(HowRelated, [tva.a_href], [], tvaEA.HowRelated, errs, "MC010")
			const hrHref = HowRelated.attrAnyNsValueOr(tva.a_href)
			switch (hrHref) {
				case null:
					break
				case dvbi.TEMPLATE_AIT_URI:
					errs.addError({
						code: "MC013",
						message: `${tva.e_RelatedMaterial.elementize()} for TemplateAIT is not allowed in Box Set Contents responses`,
						fragment: RelatedMaterial,
						key: keys.k_InvalidHRef,
						clause: "A177r8 clause 6.10.5.6, table 46a",
						description: "The RelatedMaterial for the Template AIT is given for a Box Set in a Box Set Lists response, not in a Box Set Contents response.",
					})
					break
				case dvbi.PAGINATION_FIRST_URI:
				case dvbi.PAGINATION_PREV_URI:
				case dvbi.PAGINATION_NEXT_URI:
				case dvbi.PAGINATION_LAST_URI:
					// pagination links are allowed, but checked in ValidateRelatedMaterial_Pagination()
					hasPagination = true
					break
				case tva.cs_PromotionalStillImage:
					countImage.push(HowRelated)
					ValidatePromotionalStillImage(RelatedMaterial, "Box Set Contents", new FoundDocumentItems(false), errs, "MC012")
					break
				default:
					errs.addError(cg_InvalidHrefValue(hrHref, HowRelated, `${tva.e_RelatedMaterial.elementize()} in Box Set Contents`, "MC011", "A177r8 clause 6.10.5.6, table 46a"))
			}
		}
	})
	if (countImage.length > 1)
		errs.addError({
			code: "MC023",
			clause: "A177r8 clause 6.10.5.6, table 46a",
			description: "A maximum of one RelatedMaterial element identifying an image shall be specified.",
			message: `only one ${tva.e_RelatedMaterial.elementize()} element signalling the promotional still image can be specified for a Box Set Contents`,
			multiElementError: countImage,
		})

	if (hasPagination) ValidateRelatedMaterial_Pagination(BasicDescription, "Box Set Contents", errs)
}
