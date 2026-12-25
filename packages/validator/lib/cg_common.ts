/**
 * cg_common.ts
 *
 *  DVB-I-tools
 *  Copyright (c) 2021-2026, Paul Higgs
 *  BSD-2-Clause license, see LICENSE.txt file
 *
 * The checks shared by the rules of content guide metadata (issue #328, from cg_check.ts)
 */

import type { XmlElement } from "libxml2-wasm"

import { tva } from "dvb-i-common/internal/TVA_definitions.ts"
import ErrorList, { WARNING } from "./error_list.ts"
import type { ReportedErrorType } from "./error_list.ts"
import type ClassificationScheme from "dvb-i-common/internal/classification_scheme.ts"
import type ISOcountries from "dvb-i-common/internal/ISO_countries.ts"
import type IANAlanguages from "dvb-i-common/internal/IANA_languages.ts"
import type { AIT_Reference } from "./ait_check.ts"
import type { CG_Validator_Options } from "./cg_check.ts"
import { keys, parameterCheck } from "./common_errors.ts"
import { isTAGURI } from "dvb-i-common/internal/pattern_checks.ts"

// initialise string formatting extensions
import {} from "dvb-i-common/internal/string_extensions.ts"

/**
 * what the content guide rules that moved out of ContentGuideCheck get from it (issue #328): the classification schemes and
 * lists that it loads once, and its rules that have not moved. Made once by the checker, and read only
 */
export type ContentGuideReferences = Readonly<{
	allowedGenres: ClassificationScheme
	allowedRatings: ClassificationScheme
	allowedCreditItemRoles: ClassificationScheme
	knownCountries: ISOcountries
	knownLanguages: IANAlanguages
	accessibilityPurposes: ClassificationScheme
	allowedAudioSchemes: ClassificationScheme
	allowedVideoSchemes: ClassificationScheme
	audioPresentations: ClassificationScheme
	subtitleCarriages: ClassificationScheme
	subtitleCodings: ClassificationScheme
	subtitlePurposes: ClassificationScheme
	// validate an XML AIT that the document refers to, when the request asks for it
	validateReferencedAit: (element: XmlElement, role: string, errs: ErrorList, reference?: AIT_Reference) => void
	// validate a content guide document that the document refers to, when the request asks for traversal
	validateContentGuide: (Location: XmlElement, requestUrl: string, requestType: string, errs: ErrorList, options: CG_Validator_Options) => void
}>

/**
 * checks is the specified element (elem) has an attribute named attrName and that its value is on the given list)
 *
 * @param {XmlElement} elem     the XML element to be checked
 * @param {string} attrName     the name of the attribute carrying the boolean value
 * @param {string[]} allowed    the set or permitted values
 * @param {ErrorList} errs      errors found in validaton
 * @param {string} errCode      the error number used as a prefix for reporting errors
 * @param {string} clause       the specification clause that gives the permitted values
 * @param {boolean} isRequired  true if the specified attribute is required to be specified for the element
 */
function AllowedValue(elem: XmlElement, attrName: string, allowed: string[], errs: ErrorList, errCode: string, clause: string, isRequired: boolean = true): void {
	if (!parameterCheck("AllowedValue", elem, null, errs, "AV000")) return

	const attr_value = elem.attrAnyNsValueOr(attrName)
	if (attr_value) {
		if (!allowed.includes(attr_value))
			errs.addError({
				code: `${errCode}-1`,
				message: `${attrName.attribute(`${elem.parent?.name}.${elem.name}`)} must be ${allowed.join(" or ")}`,
				fragment: elem,
				clause,
			})
	} else if (isRequired)
		errs.addError({
			code: `${errCode}-2`,
			message: `${attrName.attribute()} must be specified for ${elem.parent?.name}.${elem.name}`,
			fragment: elem,
			clause,
		})
}

/**
 * checks is the specified element (elem) has an attribute named attrName and that its value is "true" or "false"
 *
 * @param {XmlElement} elem       the XML element to be checked
 * @param {string}     attrName   the name of the attribute carrying the boolean value
 * @param {ErrorList}  errs       errors found in validaton
 * @param {string}     errCode    the error number used as a prefix for reporting errors
 * @param {string}     clause     the specification clause that gives the permitted values
 * @param {boolean}    isRequired true if the specified attribute is required to be specified for the element
 */
export const BooleanValue = (elem: XmlElement, attrName: string, errs: ErrorList, errCode: string, clause: string, isRequired: boolean = true): void =>
	AllowedValue(elem, attrName, ["true", "false"], errs, errCode, clause, isRequired)

/**
 * checks is the specified element (elem) has an attribute named attrName and that its value is "true"
 *
 * @param {XmlElement} elem       the XML element to be checked
 * @param {string}     attrName   the name of the attribute carrying the boolean value
 * @param {ErrorList}  errs       errors found in validaton
 * @param {string}     errCode    the error number used as a prefix for reporting errors
 * @param {string}     clause     the specification clause that gives the permitted values
 * @param {boolean}    isRequired? true if the specified attribute is required to be specified for the element
 */
export const TrueValue = (elem: XmlElement, attrName: string, errs: ErrorList, errCode: string, clause: string, isRequired: boolean = true): void =>
	AllowedValue(elem, attrName, ["true"], errs, errCode, clause, isRequired)

/**
 * checks is the specified element (elem) has an attribute named attrName and that its value is "false"
 *
 * @param {XmlElement} elem       the XML element to be checked
 * @param {string}     attrName   the name of the attribute carrying the boolean value
 * @param {ErrorList}  errs       errors found in validaton
 * @param {string}     errCode    the error number used as a prefix for reporting errors
 * @param {string}     clause     the specification clause that gives the permitted values
 * @param {boolean}    isRequired? true if the specified attribute is required to be specified for the element
 */
export const FalseValue = (elem: XmlElement, attrName: string, errs: ErrorList, errCode: string, clause: string, isRequired: boolean = true): void =>
	AllowedValue(elem, attrName, ["false"], errs, errCode, clause, isRequired)

/**
 * check that the serviceIdRef attribute is a TAG URI and report warnings
 *
 * @param {XmlElement} elem     the node containing the element being checked
 * @param {ErrorList}  errs     errors found in validaton
 * @param {string}     errCode  error code prefix to be used in reports
 * @returns {string} the serviceIdRef, whether it is valid of not
 */
export function checkTAGUri(elem: XmlElement, errs: ErrorList, errCode: string): string {
	const svcID = elem?.attrAnyNsValueOr(tva.a_serviceIDRef)
	if (svcID) {
		if (!isTAGURI(svcID))
			errs.addError({
				type: WARNING,
				code: errCode,
				key: keys.k_InvalidTag,
				message: `${tva.a_serviceIDRef.attribute(elem.name)} ${svcID.quote()} is not a TAG URI`,
				line: elem.line,
				// the service identifier that it refers to is a TAG URI, as the service list checks (SL110)
				clause: "A177r8 clause 5.2.2",
				description:
					"@serviceIDRef refers to the Service.UniqueIdentifier or Service.ContentGuideServiceRef of a service, whose identifier should be a tag: URI according to IETF RFC 4151.",
			})
		return svcID
	}
	return ""
}

export function NotCRIDFormat(errs: ErrorList, error: ReportedErrorType): void {
	error.description = "format of a CRID is defined in clause 8 of ETSI TS 102 822"
	errs.addError(error)
}

/**
 * converts a decimal representation of a string to a number
 *
 * @param {string} str    string contining the decimal value
 * @returns {number}  the decimal representation of the string, or 0 if non-digits are included
 */
export const valUnsignedInt = (str: string): number => {
	const intRegex = /[\d]+/
	const s = str.match(intRegex)
	return s && s[0] === str ? parseInt(str, 10) : 0
}
