/**
 * resource_checks.ts
 *
 *  DVB-I-tools
 *  Copyright (c) 2026, Paul Higgs
 *  BSD-2-Clause license, see LICENSE.txt file
 *
 * Checks of a resource referenced from a document (an image, an application, a program URL...): its signature
 * verification policy, its content digests and, for an image, the image itself. A resource is retrieved at most once
 * per validation, and that one retrieval serves all of its checks
 */

import { createHash } from "crypto"

import {
	currentFetchPolicy,
	currentValidation,
	deferRetrieval,
	firstReference,
	normaliseURL,
	safeFetch,
	sharedRetrieval,
	signaturePoliciesInEffect,
	currentRequest,
	connectionCertificatesChecked,
	responseSignaturesChecked,
	deferTask,
	isOutermostDocument,
	imageColours,
	imageScaling,
} from "./safe_fetch.ts"
import type { FetchedResponse, ValidationHandle } from "./safe_fetch.ts"
import { measurePixels, readImageInfo } from "./image_format.ts"
import type { PixelMeasures, ImageInfo } from "./image_format.ts"
import { evaluateSignature, reportSignature } from "./JWS_checks.ts"
import type { SignatureEvaluation } from "./JWS_checks.ts"
import { prefetchConnection, reportConnection } from "./TLS_checks.ts"
import { checkImagePixels, checkInlineImage, inlineImageContent, reportImage, reportImageScaling, scaledURL, scalingWidth } from "./image_checks.ts"
import { recordImage, recordInlineImage } from "./image_details.ts"
import { contentDigestCheck } from "./digest_validation.ts"
import { dvbi } from "dvb-i-common/internal/DVB-I_definitions.ts"
import { tva } from "dvb-i-common/internal/TVA_definitions.ts"
import type { MarketImageKind } from "./markets.ts"
import { APPLICATION, INFORMATION, WARNING } from "./error_list.ts"
import ErrorList from "./error_list.ts"
import { keys } from "./common_errors.ts"
import { isDataURI, isHTTPURL, isHTTSPURL } from "dvb-i-common/internal/pattern_checks.ts"

import type { FoundDocumentItems } from "./sl_check.ts"
import type { SignaturePolicy } from "./certificate_utils.ts"
import type { XmlElement } from "libxml2-wasm"

/** the digests of a resource in hexadecimal, for each algorithm of A177r8 clause 7.5.2 */
export type Digests = { sha1: string; sha256: string; sm3: string }

/**
 * the result of retrieving a resource. Only what the checks need is kept (not the content), as the result is kept for
 * the rest of the validation so the resource is not retrieved again
 */
export type ResourceOutcome = {
	ok: boolean // a 2xx response was received
	error?: string // why the resource could not be retrieved
	timedOut?: boolean // it was not retrieved within the timeout (issue #192)
	pixels?: PixelMeasures // the measures of the pixels of an image, when the colour checks are asked for (issue #179)
	elapsedMs?: number // how long the retrieval took
	status?: number
	statusText?: string
	contentType?: string | null // the Content-Type response header
	digests?: Digests // of the content, for a 2xx response
	image?: ImageInfo // the image properties read from the content, for a 2xx response
	url?: string // the URL the response came from, after any redirects
	signature?: SignatureEvaluation // the X-JWS-Signature of the response, when response signatures are checked
	expires?: string | null // the Expires response header
	cacheControl?: string | null // the Cache-Control response header
	// the content, only when the retrieval is asked to keep it: an XML AIT that is also validated (issue #134), which removes
	// it once it has been validated, so that it is not kept until the validation finishes
	content?: Buffer
}

export const digestsOf = (content: Buffer | string): Digests => ({
	sha1: createHash("sha1").update(content).digest("hex"),
	sha256: createHash("sha256").update(content).digest("hex"),
	sm3: createHash("sm3").update(content).digest("hex"),
})

/**
 * retrieve a resource, once per validation
 *
 * @param {string}           url          the URL of the resource
 * @param {ValidationHandle} validation   the validation the retrieval belongs to (see sharedRetrieval())
 * @param {boolean}          keepContent  keep the content in the result (only the first retrieval of a URL decides)
 * @param {boolean}          image        the resource is an image: it is retrieved with the image timeout (issue #192). Only
 *                                        the first retrieval of a URL decides
 * @param {boolean}          pixels       measure the pixels of the image (the colour checks, issue #179)
 * @returns {Promise<ResourceOutcome>} the result of the retrieval. It never rejects
 */
export function retrieveResource(
	url: string,
	validation?: ValidationHandle,
	keepContent: boolean = false,
	image: boolean = false,
	pixels: boolean = false
): Promise<ResourceOutcome> {
	return sharedRetrieval(
		`resource ${normaliseURL(url)}`,
		async (): Promise<ResourceOutcome> => {
			const { response, error, timedOut, elapsedMs } = await safeFetch(url, validation, image ? currentFetchPolicy().imageTimeout : undefined)
			if (!response) return { ok: false, error, timedOut, elapsedMs }
			const outcome: ResourceOutcome = {
				elapsedMs,
				ok: response.ok,
				status: response.status,
				statusText: response.statusText,
				contentType: response.contentType,
				url: response.url,
				expires: response.expires,
				cacheControl: response.cacheControl,
			}
			if (response.ok) {
				const content = response.buffer()
				if (keepContent) outcome.content = content
				outcome.digests = digestsOf(content)
				outcome.image = readImageInfo(content)
				if (pixels) outcome.pixels = await measurePixels(content)
				// the signature is evaluated now, while the content is available, and compared with any policy when reported
				if (responseSignaturesChecked(validation)) outcome.signature = evaluateSignature(response.jwsSignature, content, response.reportingEndpoints)
			}
			return outcome
		},
		validation
	)
}

/**
 * verifies that any specified signature policy is defined, in the document (a service list or service list registry) or,
 * for a document that does not define policies (a content guide document), in the service list that traversed into it
 *
 * @param {Xmlelement} element              The XML element possibly containing the @verificationPolicy attribute
 * @param {FoundDocumentItems} documentInfo
 *                     signaturePolicies    Signature Verification policies defined in this service list
 * @param {ErrorList}  errs                 The class where errors and warnings relating to the serivce list processing are stored
 * @param {string}     errCode              error code prefix for reporting
 * @returns {SignaturePolicy | undefined} the policy the element refers to, if it is defined
 */
// the signature policies that a @verificationPolicy can refer to are those of the service list or registry response, which
// also apply to the documents and data it refers to (A177r8 clause 7.6.2.1, and SignaturePolicies in tables 9 and 14)
export const SIGNATURE_POLICY_CLAUSE = "A177r8 clause 7.6.2.1, and SignaturePolicies in tables 9 and 14"
// A177 does not say that a signed resource is retrieved with HTTPS, but SubjectConstraint names the hosts that may provide
// it, which only the certificate of a secure connection identifies
export const SECURE_SIGNATURE_CLAUSE = "A177r8 clause 7.6.2.3, table 77d"
export const SECURE_SIGNATURE_DESCRIPTION =
	"the <SubjectConstraint> of a signature policy names the hosts that may provide the document or data, which is only known from the certificate of a secure (https) connection"

export function ValidateAnySignaturePolicy(element: XmlElement, documentInfo: FoundDocumentItems, errs: ErrorList, errCode: string): SignaturePolicy | undefined {
	if (!element) {
		errs.addError({ type: APPLICATION, code: "VSP000", message: "ValidateAnySignaturePolicy() called with element==null" })
		return undefined
	}

	const policyId = element.attrAnyNsValueOr(dvbi.a_verificationPolicy)
	if (!policyId) return undefined

	const inherited = !documentInfo.definesPolicies,
		policies = inherited ? signaturePoliciesInEffect() : documentInfo.signaturePolicies
	if (!policies) {
		errs.addError({
			type: INFORMATION,
			code: `${errCode}-1`,
			message: "document type does not define signature policies, and was not reached from a service list that does. ID checking is skipped",
			fragment: element,
			key: keys.k_SignaturePolicies,
		})
		return undefined
	}

	const policy = policies.get(policyId)
	if (!policy)
		errs.addError({
			type: WARNING,
			code: `${errCode}-2`,
			message: `${policyId.quote()} is not defined in ${inherited ? "the service list that refers to this document" : "this document"}`,
			fragment: element,
			key: keys.k_SignaturePolicies,
			clause: SIGNATURE_POLICY_CLAUSE,
		})

	if (!isHTTSPURL(element.content.trim()))
		errs.addError({
			type: WARNING,
			code: `${errCode}-3`,
			message: "Signature validation is only applicable to secure (https) connections",
			fragment: element,
			key: keys.k_SignaturePolicies,
			clause: SECURE_SIGNATURE_CLAUSE,
			description: SECURE_SIGNATURE_DESCRIPTION,
		})
	return policy
}

export type ResourceCheckCodes = {
	digest: string // error code prefix for the content digest checks
	policy?: string // error code prefix for the signature policy checks, which are skipped when not given
}

/**
 * check a resource referenced by an element: its signature policy (@verificationPolicy), its content digests
 * (@integrity) and, when it is an image and image checks are enabled, the image itself. The resource is retrieved at most
 * once per validation, however many checks and references there are: an image is checked and reported only at its first
 * reference, while the content digests of every reference are compared with the one retrieval
 *
 * The retrieval is started straight away, so it proceeds while the rest of the validation continues (within the fetch
 * concurrency limit). Its findings are reported when the validation performs its deferred work
 *
 * @param {XmlElement}         element       the element whose content is the URL (or data: URI) of the resource
 * @param {FoundDocumentItems} documentInfo  the signature policies defined in the document
 * @param {ErrorList}          errs          where findings are reported
 * @param {ResourceCheckCodes} codes         the error code prefixes
 * @param {object}             image         when the resource is an image: its signalled MediaUri@contentType, and its kind
 *                                           when a market can stipulate its size (issue #119)
 */
export function checkReferencedResource(
	element: XmlElement,
	documentInfo: FoundDocumentItems,
	errs: ErrorList,
	codes: ResourceCheckCodes,
	image?: { contentType: string | null; kind?: MarketImageKind }
): void {
	const compareDigests = contentDigestCheck(element, errs, codes.digest)
	const policy = codes.policy ? ValidateAnySignaturePolicy(element, documentInfo, errs, codes.policy) : undefined
	if (!element) return

	// with retrieval turned off (the test documents, whose URLs are made up), the attributes are checked, but nothing is
	// retrieved, so the content is not compared (issue #123). An inline (data:) resource needs no retrieval
	if (!currentFetchPolicy().retrieveReferencedResources && !isDataURI(element.content.trim())) {
		compareDigests?.(undefined)
		return
	}

	const images = currentRequest().images
	const location = element.content.trim(),
		checkingImage = image != undefined && currentFetchPolicy().checkImages && images != "no"
	// where the image is, for its details (issue #203): the document is only named when it is a traversed one
	const reference = { document: isOutermostDocument() ? undefined : errs.source, line: element.line }
	if (isDataURI(location)) {
		// the digest of an inline image is that of its data, without the header of the data: URI (A177r8 clause 7.5.3)
		if (compareDigests) {
			const data = inlineImageContent(element)
			compareDigests(data ? digestsOf(data) : null)
		}
		if (checkingImage) {
			checkInlineImage(element, image!.contentType, errs, image!.kind)
			// the pixels of an inline image are measured with the deferred work, as decoding is asynchronous (issue #179)
			const colours = imageColours(images),
				content = colours || currentRequest().imageDetails ? inlineImageContent(element) : undefined
			if (content)
				deferTask(async () => {
					const pixels = colours ? await measurePixels(content) : undefined
					if (pixels) checkImagePixels(pixels, "the inline image", element, errs)
					recordInlineImage(readImageInfo(content), pixels, reference)
				})
		}
		return
	}

	const imageFirst = checkingImage && isHTTPURL(location) && firstReference("image", location)
	const signed = signedChecks(location, policy)
	if (!compareDigests && !imageFirst && !signed.signature && !signed.certificates) return

	const validation = currentValidation(),
		scaling = imageFirst && imageScaling(images)
	// an XML AIT that is also validated (aits) keeps its content, so that its validation uses this retrieval (issue #134)
	const keepContent = currentRequest().aits && element.attrAnyNsValueOr(tva.a_contentType) == dvbi.XML_AIT_CONTENT_TYPE
	if (signed.certificates) prefetchConnection(location, validation)
	const work = (async () => {
		const original = await retrieveResource(location, validation, keepContent, image != undefined, imageFirst && imageColours(images))
		const target = scaling ? scalingWidth(original) : undefined,
			request = target ? scaledURL(location, target) : undefined
		const scaled = request ? await retrieveResource(request, validation, false, true) : undefined
		return { original, target, request, scaled }
	})()
	deferRetrieval(
		() => work,
		async ({ original, target, request, scaled }) => {
			compareDigests?.(original.ok ? (original.digests ?? null) : null)
			if (imageFirst) recordImage(location, original, reference, scaled && { requestedWidth: target!, url: request!, outcome: scaled })
			if (imageFirst && reportImage(original, location, image!.contentType, element, errs, image!.kind) && target && scaled)
				reportImageScaling(original, target, scaled, location, element, errs)
			await reportSigned(original, location, policy, signed, element, errs, validation)
		}
	)
}

// which checks of its signature policy are made for a retrieved resource
type SignedChecks = { signature: boolean; certificates: boolean }

/**
 * the checks of a resource's signature policy that are made: the response to a resource with a signature policy is
 * checked once per policy in the validation, its signature and the certificate chain of the server it finally came from,
 * as far as the server and the request ask for them
 */
function signedChecks(url: string, policy: SignaturePolicy | undefined): SignedChecks {
	const signed = policy != undefined && isHTTPURL(url) && firstReference(`signed ${policy.policyId}`, url)
	return { signature: signed && responseSignaturesChecked(), certificates: signed && connectionCertificatesChecked() }
}

/**
 * report the checks of a resource's signature policy, from its retrieval
 */
async function reportSigned(
	original: ResourceOutcome,
	url: string,
	policy: SignaturePolicy | undefined,
	checks: SignedChecks,
	element: XmlElement,
	errs: ErrorList,
	validation?: ValidationHandle
): Promise<void> {
	if (!policy) return
	const finalURL = original.url ?? url
	if (checks.signature)
		reportSignature(
			original.ok ? original.signature : undefined,
			url,
			finalURL,
			policy,
			element,
			errs,
			original.ok ? undefined : (original.error ?? `${original.status} ${original.statusText}`)
		)
	if (checks.certificates) await reportConnection(element, finalURL, policy, errs, validation)
}

/**
 * check a URL that refers to a signature policy, when the URL is not the content of one element: e.g. the launch location
 * of an XML AIT application, which is <URLBase> followed by <applicationLocation> (issue #134). The response's signature and
 * the certificate chain of its server are checked against the policy, as for the resource of checkReferencedResource(),
 * with the same single retrieval per validation. The policy has already been found for the element (it is defined)
 *
 * @param {string}          url      the URL
 * @param {XmlElement}      element  the element that refers to the policy, where findings are reported
 * @param {SignaturePolicy} policy   the policy
 * @param {ErrorList}       errs     where findings are reported
 */
export function checkSignedLocation(url: string, element: XmlElement, policy: SignaturePolicy, errs: ErrorList): void {
	const signed = signedChecks(url, policy)
	if (!signed.signature && !signed.certificates) return
	const validation = currentValidation()
	if (signed.certificates) prefetchConnection(url, validation)
	const retrieval = retrieveResource(url, validation)
	deferRetrieval(
		() => retrieval,
		(original) => reportSigned(original, url, policy, signed, element, errs, validation)
	)
}

/**
 * the signature policy an element refers to with @verificationPolicy, from the policies in effect for the document whose
 * rules are being checked. Nothing is reported: the reference is checked by ValidateAnySignaturePolicy()
 *
 * @param {XmlElement} element  the element, e.g. the <URI> of an endpoint
 * @returns {SignaturePolicy | undefined} the policy, if the element refers to one that is defined
 */
export function signaturePolicyOf(element: XmlElement): SignaturePolicy | undefined {
	const policyId = element?.attrAnyNsValueOr(dvbi.a_verificationPolicy)
	return policyId ? signaturePoliciesInEffect()?.get(policyId) : undefined
}

/**
 * check a response retrieved from an endpoint whose <URI> refers to a signature policy, e.g. a document reached by
 * traversal: its signature (every response), and the certificate chain of the server it came from (once per host). Call
 * from the complete part of the retrieval
 *
 * @param {XmlElement}       element     the endpoint's <URI>, which carries @verificationPolicy
 * @param {string}           url         the URL requested
 * @param {FetchedResponse}  response    the response
 * @param {SignaturePolicy}  policy      the policy
 * @param {ErrorList}        errs        where findings are reported (the results of the retrieved document)
 * @param {ValidationHandle} validation  the validation the response belongs to
 */
export async function checkSignedResponse(
	element: XmlElement,
	url: string,
	response: FetchedResponse,
	policy: SignaturePolicy,
	errs: ErrorList,
	validation?: ValidationHandle
): Promise<void> {
	if (responseSignaturesChecked(validation))
		reportSignature(evaluateSignature(response.jwsSignature, response.buffer(), response.reportingEndpoints), url, response.url, policy, element, errs)
	await reportConnection(element, response.url, policy, errs, validation)
}
