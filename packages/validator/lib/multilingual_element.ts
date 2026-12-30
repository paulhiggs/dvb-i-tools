/**
 * multilingual_element.ts
 *
 *  DVB-I-tools
 *  Copyright (c) 2021-2026, Paul Higgs
 *  BSD-2-Clause license, see LICENSE.txt file
 *
 * check that multiple elements for expressing multilingual values match DVB-I requirments
 */

import { XmlElement } from "libxml2-wasm"
import { tva } from "dvb-i-common/internal/TVA_definitions.ts"

import { DuplicatedValue } from "dvb-i-common/internal/utils.ts"
import { parameterCheck } from "./common_errors.ts"
import { BCP47_Language_Tag } from "dvb-i-common/internal/pattern_checks.ts"
import { slVersions } from "dvb-i-common/internal/DVB-I_definitions.ts"
import { SL_SchemaVersion } from "./sl_data_versions.ts"
import ErrorList, { INFORMATION, WARNING } from "./error_list.ts"
import { languageRegistryInEffect } from "./safe_fetch.ts"
import type { LanguageTagFinding } from "dvb-i-common/internal/language_tags.ts"

// moved from IANA_languages.ts, which the service list registry (dvb-i-slepr) uses without the findings (issue #313)
// return true is @lang is formatted according to BCP47 Language-Tag, in any case (clause 2.1.1, issue #375)
const BCP47langaugetag_exp: RegExp = new RegExp(`^${BCP47_Language_Tag}$`, "i")
const isValidLangFormat = (lang: string): boolean => BCP47langaugetag_exp.test(lang)

/**
 * check the format of a language code
 *
 * @param {string}    lang     the language code
 * @param {ErrorList} errs     where findings are reported
 * @param {string}    errCode  the error code prefix
 * @param {number}    errLoc   the line of the element that holds the language
 * @param {string}    what     what holds the language, such as "the <CaptionLanguage> value" (the default is an @xml:lang)
 * @returns {boolean} true if the language code is a valid primary language subtag
 */
export function ValidateLanguage(lang: string, errs: ErrorList, errCode: string, errLoc: number, what?: string): boolean {
	// language format check
	let valid = isValidLangFormat(lang)
	if (!valid)
		errs.addError({
			code: `${errCode}a`,
			clause: "IETF BCP 47 clause 2.1",
			description: `The value of ${what ? "a language" : "an @xml:lang attribute"} shall be a language code as defined by IETF RFC 5646, which has the syntax of the Language-Tag of IETF BCP 47.`,
			key: "invalid language format",
			line: errLoc,
			message: `${what ?? `xml:${tva.a_lang} value`} ${lang.quote()} does not match format for Language-Tag in BCP47`,
		})
	if (valid) checkLanguageRegistry(lang, errs, errLoc, what)
	if (valid && lang.indexOf("-") != -1) {
		errs.addError({
			code: `${errCode}b`,
			type: WARNING,
			key: "invalid language format",
			line: errLoc,
			message: `${what ? `${what} ${lang.quote()}: language` : "Language"} code should only include the primary language subtag`,
			clause: "A184 clause 4.14",
			description: "Language codes should only include the primary language subtag as defined in IETF RFC 5646",
		})
		valid = false
	}

	return valid
}

// how each finding about a subtag is described
const subtagName = (f: LanguageTagFinding): string =>
	`${f.type == "singleton" ? "extension singleton" : f.type == "extlang" ? "extended language subtag" : f.type == "grandfathered" || f.type == "redundant" ? `${f.type} tag` : `${f.type} subtag`} ${f.subtag.quote()}`
const describe = (f: LanguageTagFinding): string => {
	switch (f.kind) {
		case "unregistered":
			return `the ${subtagName(f)} is not in the IANA Language Subtag Registry`
		case "repeated":
			return `the ${subtagName(f)} is repeated`
		case "prefix":
			return `the ${subtagName(f)} is not used after ${f.prefixes!.length == 1 ? "its prefix" : "one of its prefixes"} ${f.prefixes!.map((p) => p.quote()).join(", ")}`
		case "deprecated":
			return `the ${subtagName(f)} is deprecated${f.preferred ? `: use ${f.preferred.quote()}` : ""}`
		case "preferred":
			return `${f.subtag.quote()} has the preferred value ${f.preferred!.quote()}`
		case "grandfathered":
			return `${f.subtag.quote()} is a grandfathered tag${f.preferred ? `, whose preferred value is ${f.preferred.quote()}` : ""}`
	}
}

/**
 * check a well formed language tag against the IANA Language Subtag Registry of the validation, if it has one (issue
 * #375). A177 requires no more than the form of a language, so these are warnings and information, never errors:
 * - LANG001 (warning): the tag is not valid (IETF BCP 47 clause 2.2.9): a subtag is not registered, or a variant or
 *   singleton is repeated, or an extended language or variant subtag is not used after its prefix (clauses 2.2.2, 2.2.5)
 * - LANG002 (information): the tag or a subtag is deprecated, or the registry gives a preferred value for it, or it is a
 *   grandfathered tag (clauses 3.1.6, 3.1.7, 2.2.8)
 *
 * @param {string}    lang    the language tag
 * @param {ErrorList} errs    where findings are reported
 * @param {number}    errLoc  the line of the element that holds the language
 * @param {string}    what    what holds the language (the default is an @xml:lang)
 */
function checkLanguageRegistry(lang: string, errs: ErrorList, errLoc: number, what?: string): void {
	const registry = languageRegistryInEffect()
	if (!registry) return
	const { findings } = registry.checkTag(lang)
	const which = `${what ?? `xml:${tva.a_lang} value`} ${lang.quote()}`
	const invalid = findings.filter((f) => f.kind == "unregistered" || f.kind == "repeated" || f.kind == "prefix")
	if (invalid.length > 0)
		errs.addError({
			code: "LANG001",
			type: WARNING,
			key: "language tag not valid",
			line: errLoc,
			message: `${which}: ${invalid.map(describe).join("; ")}`,
			clause: `IETF BCP 47 clause ${invalid.some((f) => f.kind != "prefix") ? "2.2.9" : invalid.some((f) => f.type == "extlang") ? "2.2.2" : "2.2.5"}`,
			description:
				"A language tag is valid when each of its subtags is in the IANA Language Subtag Registry, no variant or extension singleton is repeated, and each extended language or variant subtag follows its prefix.",
		})
	const notes = findings.filter((f) => f.kind == "deprecated" || f.kind == "preferred" || f.kind == "grandfathered")
	if (notes.length > 0)
		errs.addError({
			code: "LANG002",
			type: INFORMATION,
			key: "language tag deprecated",
			line: errLoc,
			message: `${which}: ${notes.map(describe).join("; ")}`,
			clause: `IETF BCP 47 clause ${notes.some((f) => f.kind == "grandfathered") ? "2.2.8" : notes.some((f) => f.kind == "deprecated") ? "3.1.6" : "3.1.7"}`,
			description:
				"Deprecated tags and subtags should not be used, and the preferred value that the IANA Language Subtag Registry gives for a tag or subtag is the recommended one.",
		})
}

export const NO_DOCUMENT_LANGUAGE: string = "**" // this should not be needed as @xml:lang is required in <ServiceList> and <TVAMain> root elements

/**
 * check a language code and log its result
 *
 * @param {string}        lang      the language to check
 * @param {XmlElement}    element   the element containing the language value
 * @param {ErrorList}     errs      the class where errors and warnings relating to the service list processing are stored
 * @param {string}        errCode   the error code to be reported
 * @param {string}        what      what holds the language, when it is not an @xml:lang (e.g. "the <CaptionLanguage> value")
 * @returns {boolean} true if the specified language is valid
 */
export function checkLanguage(lang: string, element: XmlElement, errs: ErrorList, errCode: string, what?: string): boolean {
	return ValidateLanguage(lang, errs, `${errCode}-100`, element.line, what)
}

/**
 * Recurse up the XML element hierarchy until we find an element with an @xml:lang attribute or return a ficticouus
 * value of topmost level element does not contain @xml:lang
 *
 * @param {XmlElement} node    the multilingual element whose language is needed
 * @returns {string} the value of the xml:lang attribute for the element, or the teh closest ancestor
 */
export function mlLanguage(node: XmlElement): string {
	if (!(node instanceof XmlElement)) return NO_DOCUMENT_LANGUAGE
	const langAttr = node.attrAnyNs(tva.a_lang)
	if (langAttr) return langAttr.value
	return mlLanguage(node.parent as XmlElement)
}

/**
 * checks that all the @xml:lang values for an element are unique and that only one instace of the element does not contain an xml:lang attribute
 *
 * @param {string}        elementName      The multilingual XML element to check
 * @param {string}        elementLocation  The descriptive location of the element being checked (for reporting)
 * @param {XmlElement}    node             The XML tree node containing the element being checked
 * @param {ErrorList}     errs             The class where errors and warnings relating to the service list processing are stored
 * @param {string}        errCode          The error code to be reported
 */
export function checkXMLLangs(elementName: string, elementLocation: string, node: XmlElement, errs: ErrorList, errCode: string) {
	if (!parameterCheck("checkXMLLangs", node, null, errs, "XL000")) return

	if (SL_SchemaVersion(node.documentNamespace()) >= slVersions.r5 && node.countChildElements(elementName) > 1)
		node.forEachNamedChildElement(elementName, (child) => {
			if (!child.attrAnyNs(tva.a_lang))
				errs.addError({
					code: `${errCode}-1`,
					message: `xml:lang must be declared for each multilingual element for ${elementName.elementize()} in ${elementLocation}`,
					fragment: child,
					key: "required @xml:lang",
					clause: "A177r8 clause 5.2.10",
					description: "If more than one language is provided for an element, each such element shall include the @xml:lang attribute.",
				})
		})

	const elementLanguages = new Set<string>()
	node.forEachNamedChildElement(elementName, (child) => {
		const lang = mlLanguage(child)
		if (DuplicatedValue(elementLanguages, lang.toLowerCase()))
			errs.addError({
				code: `${errCode}-2`,
				message: `${lang == NO_DOCUMENT_LANGUAGE ? "default language" : `xml:lang=${lang.quote()}`} already specifed for ${elementName.elementize()} in ${elementLocation}`,
				fragment: child,
				key: "duplicate @xml:lang",
				clause: "A177r8 clause 5.2.10",
				description: "Each such element shall only be repeated once per language code.",
			})

		if (child.content.length == 0)
			errs.addError({
				code: `${errCode}-3`,
				clause: "A177r8 clause 5.2.10",
				description: "An element that is repeated to convey the same information in different natural languages carries that information as its value.",
				message: `value must be specified for ${child.parent?.name.elementize()}${child.name.elementize()}`,
				fragment: child,
				key: "empty value",
			})

		// if lang is specified, validate the format and value of the attribute against BCP47 (RFC 5646)
		if (child.attrAnyNs(tva.a_lang) && lang != NO_DOCUMENT_LANGUAGE) checkLanguage(lang, child, errs, `${errCode}-4`)
	})
}

/**
 * validate the language of the specified element and  record any errors
 *
 * @param {XmlElement}    node       the XML node whose @lang attribute should be checked
 * @param {boolean}       isRequired report an error if @lang is not explicitly stated
 * @param {ErrorList}     errs       errors found in validaton
 * @param {string}        errCode    error number to use
 * @returns {string} the @lang attribute of the node element or the parentLang if it does not exist or is not specified
 */
export function GetNodeLanguage(node: XmlElement, isRequired: boolean, errs: ErrorList, errCode: string): string {
	if (!node) return NO_DOCUMENT_LANGUAGE
	if (isRequired && !node.attrAnyNs(tva.a_lang))
		errs.addError({
			code: `${errCode}-1`,
			message: `${tva.a_lang.attribute()} is required for ${node.name.quote()}`,
			key: "unspecified language",
			line: node.line,
			clause: "A177r8 clause 5.2.10",
			description:
				"Each element of a multilingual group shall only be repeated once per language code. If more than one language is provided for an element, each such element shall include the @xml:lang attribute.",
		})

	const localLang = mlLanguage(node)

	if (node.attrAnyNs(tva.a_lang) && localLang != NO_DOCUMENT_LANGUAGE) checkLanguage(localLang, node, errs, `${errCode}-2`)
	return localLang
}
