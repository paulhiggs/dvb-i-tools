/**
 * digest_validation.ts
 *
 *  DVB-I-tools
 *  Copyright (c) 2026, Paul Higgs
 *  BSD-2-Clause license, see LICENSE.txt file
 *
 * Checks a resource against any specified content digests. The resource is retrieved by checkReferencedResource() in
 * resource_checks.ts, which also performs the other checks of the resource from the same retrieval
 */

import type { Digests } from "./resource_checks.ts"
import { tva } from "dvb-i-common/internal/TVA_definitions.ts"
import { APPLICATION, INFORMATION, WARNING } from "./error_list.ts"
import ErrorList from "./error_list.ts"
import { keys } from "./common_errors.ts"
import { isDataURI } from "dvb-i-common/internal/pattern_checks.ts"
import type { XmlElement } from "libxml2-wasm"
import "dvb-i-common/internal/string_extensions.ts"

/**
 * a content digest algorithm of A177r8 clause 7.5.2
 *   name     its name in the clause, which @integrity uses
 *   oldName  the name that the validator accepted before issue #285, with a hexadecimal value
 *   code     the suffix of the error code for a digest that does not match the resource
 */
type DigestAlgorithm = { name: string; oldName: string; property: keyof Digests; bytes: number; code: string }

const DIGEST_ALGORITHMS: DigestAlgorithm[] = [
	{ name: "sha-1", oldName: "sha1", property: "sha1", bytes: 20, code: "c" },
	{ name: "sha-256", oldName: "sha256", property: "sha256", bytes: 32, code: "d" },
	{ name: "sm3", oldName: "sm3", property: "sm3", bytes: 32, code: "g" },
]

// an item of @integrity, as the TV-Anytime schema defines it (integrityListType): <algorithm>=:<base64 value>:
const DigestRegexp = /^(?<algorithm>[a-z][a-z\d-]*)=:(?<digest>[a-zA-Z\d+/=]*):$/

/**
 * the value of a digest, in hexadecimal
 *
 * @param {string} value  the value given in @integrity
 * @param {number} bytes  the length of the digests of its algorithm
 * @returns {object|undefined} the value, and whether it was given in hexadecimal (the form before issue #285) and not in base64.
 *          The two have different lengths, so they are not confused. undefined when it is not a digest of the algorithm
 */
function digestValue(value: string, bytes: number): { hex: string; hexadecimal: boolean } | undefined {
	if (value.length == bytes * 2 && /^[\da-f]*$/i.test(value)) return { hex: value.toLowerCase(), hexadecimal: true }
	const decoded = Buffer.from(value, "base64")
	// Buffer.from() ignores what is not base64, so the value must be the encoding of what was decoded
	return decoded.length == bytes && decoded.toString("base64") == value ? { hex: decoded.toString("hex"), hexadecimal: false } : undefined
}

/**
 * prepares the check of any content digests (@integrity) of a referenced resource (A177r8 clause 7.5): their algorithm and
 * form, and that each digest matches the resource. A digest in the form accepted before issue #285 (sha1=:<hexadecimal>:) is
 * also compared, with a warning
 *
 * @param {XmlElement} element  The XML element possibly containing the @integrity attribute
 * @param {ErrorList}  errs     The class where errors and warnings relating to the serivce list processing are stored
 * @param {string}     errCode  Error code prefix for reporting
 * @returns {((digests: Digests | null | undefined) => void) | null} null if the element has no content digest, otherwise the
 *          check, to be called with the digests of the resource, null if the resource could not be retrieved, or undefined
 *          if it is not retrieved (the test documents, issue #123): the attribute is then checked, but not compared
 */
export function contentDigestCheck(element: XmlElement, errs: ErrorList, errCode: string): ((digests: Digests | null | undefined) => void) | null {
	if (!element) {
		errs.addError({ type: APPLICATION, code: "VD000", message: "contentDigestCheck() called with element==null" })
		return null
	}

	const contentDigests = element.attrAnyNsValueOr(tva.a_integrity)
	if (contentDigests) {
		// compare the resource with each digest. digests is null when the resource could not be retrieved, and undefined when it
		// is not retrieved
		const checkDigests = (digests: Digests | null | undefined): void => {
			contentDigests.split(",").forEach((contentDigest: string) => {
				// an item that is not in the syntax of a digest is reported by the schema
				const item = contentDigest.trim().match(DigestRegexp)?.groups
				if (!item) return
				const algorithm = DIGEST_ALGORITHMS.find((a) => a.name == item.algorithm || a.oldName == item.algorithm)
				if (!algorithm) {
					errs.addError({
						type: WARNING,
						code: `${errCode}a`,
						clause: "A177r8 clause 7.5.2",
						description: `The digest algorithms supported are ${DIGEST_ALGORITHMS.map((a) => a.name).join(", ")}. Other digest algorithms and values can be used but may get ignored by the DVB-I client.`,
						message: `digest algorithm ${item.algorithm.quote()} is not one that DVB-I clients support, so the digest is not compared`,
						fragment: element,
						key: `invalid ${tva.a_integrity.attribute()}`,
					})
					return
				}

				const value = digestValue(item.digest, algorithm.bytes)
				if (!value) {
					errs.addError({
						code: `${errCode}b`,
						clause: "A177r8 clause 7.5.1",
						description: `The @integrity attribute has the syntax of the Content-Digest header of IETF RFC 9530, where the digest is a byte sequence in base64. A ${algorithm.name} digest has ${algorithm.bytes} bytes.`,
						message: `${item.digest.quote()} is not a ${algorithm.name} digest in base64`,
						fragment: element,
						key: `invalid ${tva.a_integrity.attribute()}`,
					})
					return
				}
				if (value.hexadecimal || item.algorithm != algorithm.name)
					errs.addError({
						type: WARNING,
						code: `${errCode}f`,
						clause: "A177r8 clause 7.5.1, 7.5.2",
						description:
							"The @integrity attribute has the syntax of the Content-Digest header of IETF RFC 9530, where the digest is in base64, and the algorithms are named sha-1, sha-256 and sm3. A DVB-I client may ignore a digest in another form.",
						message: `the digest ${contentDigest.trim().quote()} should be given as ${`${algorithm.name}=:${Buffer.from(value.hex, "hex").toString("base64")}:`.quote()}`,
						fragment: element,
						key: `invalid ${tva.a_integrity.attribute()}`,
					})

				if (digests && digests[algorithm.property] != value.hex)
					errs.addError({
						code: `${errCode}${algorithm.code}`,
						clause: "A177r8 clause 7.5.1",
						description:
							"The @integrity attribute gives the digest of the referenced object, with the syntax of the Content-Digest header of IETF RFC 9530, which the DVB-I client uses to determine the validity of the object once it is loaded.",
						message: `incorrect digest specified for ${algorithm.name.quote()}`,
						fragment: element,
						key: keys.k_InvalidDigest,
					})
			})

			if (isDataURI(element.content))
				errs.addError({
					type: WARNING,
					code: `${errCode}h`,
					message: "digest with inline image provides no meaningful security protection",
					fragment: element,
					key: `unnecessary ${tva.a_integrity.attribute()}`,
					clause: "A177r8 clause 7.5.3",
					description: "There is limited merit in including the content digest and inline images in the same document.",
				})

			if (digests === null)
				errs.addError({
					type: INFORMATION,
					code: `${errCode}${isDataURI(element.content) ? "i" : "u"}`,
					clause: "A177r8 clause 7.5.1",
					description:
						"Digest values for an object referenced through the RelatedMaterial element can be supplied in the @integrity attribute. These digests can be used by the DVB-I client to determine the validity of the object once it is loaded.",
					message: `${isDataURI(element.content) ? "inline " : ""}resource${isDataURI(element.content) ? "" : ` at "${element.content}"`} could not be retrieved`,
					key: "unavailable resource",
				})
		}

		return checkDigests
	}
	return null
}
