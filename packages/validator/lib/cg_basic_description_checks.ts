/**
 * cg_basic_description_checks.ts
 *
 *  DVB-I-tools
 *  Copyright (c) 2021-2026, Paul Higgs
 *  BSD-2-Clause license, see LICENSE.txt file
 *
 * The rules of the <BasicDescription> of a <ProgramInformation> or <GroupInformation> in a content guide response, and of
 * its Synopsis, Keyword, Genre, ParentalGuidance, CreditsList, Title and ReleaseInformation (A177r8 clause 6.10.5, issue
 * #328, from cg_check.ts). The classification schemes they need are given by ContentGuideCheck (ContentGuideReferences)
 */

import type { XmlElement } from "libxml2-wasm"

import { tva, tvaEA, tvaEC } from "dvb-i-common/internal/TVA_definitions.ts"
import { mpeg7 } from "dvb-i-common/internal/MPEG7_definitions.ts"
import { dvbi } from "dvb-i-common/internal/DVB-I_definitions.ts"
import ErrorList, { WARNING, APPLICATION } from "./error_list.ts"
import { keys, NoChildElement, parameterCheck } from "./common_errors.ts"
import { unEntity, DuplicatedValue } from "dvb-i-common/internal/utils.ts"
import { checkAttributes, checkTopElementsAndCardinality } from "./schema_checks.ts"
import { checkLanguage, checkXMLLangs, GetNodeLanguage, mlLanguage, NO_DOCUMENT_LANGUAGE } from "./multilingual_element.ts"
import {
	CG_REQUEST_SCHEDULE_TIME,
	CG_REQUEST_SCHEDULE_NOWNEXT,
	CG_REQUEST_SCHEDULE_WINDOW,
	CG_REQUEST_PROGRAM,
	CG_REQUEST_MORE_EPISODES,
	CG_REQUEST_BS_CATEGORIES,
	CG_REQUEST_BS_LISTS,
	CG_REQUEST_BS_CONTENTS,
} from "./request_checks.ts"
import {
	ValidateRelatedMaterial_BoxSetContents,
	ValidateRelatedMaterial_BoxSetList,
	ValidateRelatedMaterial_MoreEpisodes,
	ValidateRelatedMaterial_Pagination,
	ValidateRelatedMaterial_PromotionalStillImage,
} from "./related_material_checks.ts"
import type { ContentGuideReferences } from "./cg_common.ts"

// initialise string formatting extensions
import "dvb-i-common/internal/string_extensions.ts"

/**
 * @param {string} label the synopsis length type
 * @param {number} length the number of characters allowed for the length type
 * @param {number} actual the number of characters found in the synopsis
 * @returns {string} a reportable error message
 */
const synopsisLengthError = (label: string, length: number, actual: number): string =>
	`length of ${tva.a_length.attribute(tva.e_Synopsis)}=${label.quote()} exceeds ${length} characters, measured(${actual})`

/**
 * @param {string} length the synopsis length type
 * @param {string} lang the language specified for the synopsis
 * @returns {string} a reportable error message
 */
const singleLengthLangError = (length: string, lang: string): string => `only a single ${tva.e_Synopsis.elementize()} is permitted per length (${length}) and language (${lang})`

/**
 * @param {string} length the synopsis length type
 * @returns {string} a reportable error message
 */
const requiredSynopsisError = (length: string): string => `a ${tva.e_Synopsis.elementize()} with ${tva.a_length.attribute()}=${length.quote()} is required`

// the language of a Synopsis or Title that has none
const DEFAULT_LANGUAGE = "***"

/**
 * the clause and table of A177r8 that profile the BasicDescription of a ProgramInformation or GroupInformation in a response
 * (clause 6.10.5, issue #273)
 *
 * @param {string}  parent         the name of the element of the BasicDescription: ProgramInformation or GroupInformation
 * @param {string}  requestType    the type of content guide request
 * @param {boolean} isParentGroup  for Box Set Categories, whether the GroupInformation is the parent category
 * @returns {string} the clause and table, or clause 6.10.5 when the response has no BasicDescription profile
 */
function basicDescriptionClause(parent: string, requestType: string, isParentGroup: boolean | null): string {
	if (parent == tva.e_ProgramInformation)
		switch (requestType) {
			case CG_REQUEST_SCHEDULE_TIME:
			case CG_REQUEST_SCHEDULE_NOWNEXT:
			case CG_REQUEST_SCHEDULE_WINDOW:
				return "A177r8 clause 6.10.5.2, table 42"
			case CG_REQUEST_PROGRAM:
				return "A177r8 clause 6.10.5.3, table 43"
			case CG_REQUEST_BS_CONTENTS:
				return "A177r8 clause 6.10.5.4, table 44"
			case CG_REQUEST_MORE_EPISODES:
				return "A177r8 clause 6.10.5.5, table 45"
		}
	if (parent == tva.e_GroupInformation)
		switch (requestType) {
			case CG_REQUEST_BS_LISTS:
				return "A177r8 clause 6.10.5.6, table 46"
			case CG_REQUEST_BS_CONTENTS:
				return "A177r8 clause 6.10.5.6, table 46a"
			case CG_REQUEST_MORE_EPISODES:
				return "A177r8 clause 6.10.5.7, table 47"
			case CG_REQUEST_BS_CATEGORIES:
				return isParentGroup ? "A177r8 clause 6.10.5.8, table 48" : "A177r8 clause 6.10.5.8, table 49"
		}
	return "A177r8 clause 6.10.5"
}

/**
 * validate the <Synopsis> elements
 *
 * @param {XmlElement} BasicDescription    the element whose children should be checked
 * @param {string[]}   requiredLengths     @length attributes that are required to be present
 * @param {string[]}   optionalLengths     @length attributes that can optionally be present
 * @param {ErrorList}  errs                errors found in validaton
 * @param {string}     errCode             error code prefix to be used in reports
 * @param {string}     clause              the clause and table of the BasicDescription of this response (issue #273)
 */
function ValidateSynopsis(
	BasicDescription: XmlElement,
	requiredLengths: string[],
	optionalLengths: string[],
	errs: ErrorList,
	errCode: string,
	clause: string = "A177r8 clause 6.10.5"
): void {
	if (!parameterCheck("ValidateSynopsis", BasicDescription, tva.e_BasicDescription, errs, "SY000")) return

	let hasShort: boolean = false,
		hasMedium: boolean = false,
		hasLong: boolean = false
	const shortLangs = new Set<string>(),
		mediumLangs = new Set<string>(),
		longLangs = new Set<string>()

	BasicDescription.forEachNamedChildElement(tva.e_Synopsis, (Synopsis) => {
		checkAttributes(Synopsis, [tva.a_length], [tva.a_lang], tvaEA.Synopsis, errs, `${errCode}-1`)

		const synopsisLang = GetNodeLanguage(Synopsis, false, errs, `${errCode}-2`)
		const synopsisLength = Synopsis.attrAnyNsValueOr(tva.a_length)

		if (synopsisLength) {
			if (requiredLengths.includes(synopsisLength) || optionalLengths.includes(synopsisLength)) {
				const _len = unEntity(Synopsis.content).length
				switch (synopsisLength) {
					case tva.SYNOPSIS_SHORT_LABEL:
						if (_len > tva.SYNOPSIS_SHORT_LENGTH)
							errs.addError({
								code: `${errCode}-11`,
								clause,
								description: `A short synopsis shall not exceed ${tva.SYNOPSIS_SHORT_LENGTH} characters.`,
								message: synopsisLengthError(tva.SYNOPSIS_SHORT_LABEL, tva.SYNOPSIS_SHORT_LENGTH, _len),
								fragment: Synopsis,
								key: keys.k_LengthError,
							})
						hasShort = true
						break
					case tva.SYNOPSIS_MEDIUM_LABEL:
						if (_len > tva.SYNOPSIS_MEDIUM_LENGTH)
							errs.addError({
								code: `${errCode}-12`,
								clause,
								description: `A medium synopsis shall not exceed ${tva.SYNOPSIS_MEDIUM_LENGTH} characters.`,
								message: synopsisLengthError(tva.SYNOPSIS_MEDIUM_LABEL, tva.SYNOPSIS_MEDIUM_LENGTH, _len),
								fragment: Synopsis,
								key: keys.k_LengthError,
							})
						hasMedium = true
						break
					case tva.SYNOPSIS_LONG_LABEL:
						if (_len > tva.SYNOPSIS_LONG_LENGTH)
							errs.addError({
								code: `${errCode}-13`,
								clause,
								description: `A long synopsis shall not exceed ${tva.SYNOPSIS_LONG_LENGTH} characters.`,
								message: synopsisLengthError(tva.SYNOPSIS_LONG_LABEL, tva.SYNOPSIS_LONG_LENGTH, _len),
								fragment: Synopsis,
								key: keys.k_LengthError,
							})
						hasLong = true
						break
				}
			} else
				errs.addError({
					code: `${errCode}-14`,
					clause,
					description: "The tables of clause 6.10.5 give the Synopsis @length values of each response.",
					message: `${tva.a_length.attribute()}=${synopsisLength.quote()} is not permitted for this request type`,
					fragment: Synopsis,
					key: "unexpected length",
				})
		}

		if (synopsisLang && synopsisLength) {
			switch (synopsisLength) {
				case tva.SYNOPSIS_SHORT_LABEL:
					if (DuplicatedValue(shortLangs, synopsisLang.toLowerCase()))
						errs.addError({
							code: `${errCode}-16`,
							clause,
							description: "A Synopsis is given once for each @length and language.",
							message: singleLengthLangError(synopsisLength, synopsisLang),
							fragment: Synopsis,
							key: keys.k_DuplicatedSynopsisLength,
						})
					break
				case tva.SYNOPSIS_MEDIUM_LABEL:
					if (DuplicatedValue(mediumLangs, synopsisLang.toLowerCase()))
						errs.addError({
							code: `${errCode}-17`,
							clause,
							description: "A Synopsis is given once for each @length and language.",
							message: singleLengthLangError(synopsisLength, synopsisLang),
							fragment: Synopsis,
							key: keys.k_DuplicatedSynopsisLength,
						})
					break
				case tva.SYNOPSIS_LONG_LABEL:
					if (DuplicatedValue(longLangs, synopsisLang.toLowerCase()))
						errs.addError({
							code: `${errCode}-18`,
							clause,
							description: "A Synopsis is given once for each @length and language.",
							message: singleLengthLangError(synopsisLength, synopsisLang),
							fragment: Synopsis,
							key: keys.k_DuplicatedSynopsisLength,
						})
					break
			}
		}
	})

	if (requiredLengths.includes(tva.SYNOPSIS_SHORT_LABEL) && !hasShort)
		errs.addError({
			code: `${errCode}-19`,
			clause,
			description: "The tables of clause 6.10.5 give the Synopsis @length values that are mandatory in each response.",
			message: requiredSynopsisError(tva.SYNOPSIS_SHORT_LABEL),
			line: BasicDescription.line,
			key: keys.k_MissingSynopsisLength,
		})
	if (requiredLengths.includes(tva.SYNOPSIS_MEDIUM_LABEL) && !hasMedium)
		errs.addError({
			code: `${errCode}-20`,
			clause,
			description: "The tables of clause 6.10.5 give the Synopsis @length values that are mandatory in each response.",
			message: requiredSynopsisError(tva.SYNOPSIS_MEDIUM_LABEL),
			line: BasicDescription.line,
			key: keys.k_MissingSynopsisLength,
		})
	// no table of clause 6.10.5 makes a long synopsis mandatory in A177r8, but a later revision might (issue #282)
	if (requiredLengths.includes(tva.SYNOPSIS_LONG_LABEL) && !hasLong)
		errs.addError({
			code: `${errCode}-21`,
			clause,
			description: "The tables of clause 6.10.5 give the Synopsis @length values that are mandatory in each response.",
			message: requiredSynopsisError(tva.SYNOPSIS_LONG_LABEL),
			line: BasicDescription.line,
			key: keys.k_MissingSynopsisLength,
		})
}

/**
 * validate the <Keyword> elements specified
 *
 * @param {XmlElement} BasicDescription  the element whose children should be checked
 * @param {number}     minKeywords       the minimum number of keywords
 * @param {number}	   maxKeywords       the maximum number of keywords
 * @param {ErrorList}  errs              errors found in validaton
 * @param {string}     errCode           error code prefix to be used in reports
 * @param {string}     clause              the clause and table of the BasicDescription of this response (issue #273)
 */
function ValidateKeyword(BasicDescription: XmlElement, minKeywords: number, maxKeywords: number, errs: ErrorList, errCode: string, clause: string = "A177r8 clause 6.10.5"): void {
	if (!parameterCheck("ValidateKeyword", BasicDescription, tva.e_BasicDescription, errs, "KW000")) return

	const counts: Record<string, XmlElement[]> = {}
	BasicDescription.forEachNamedChildElement(tva.e_Keyword, (Keyword) => {
		checkAttributes(Keyword, [], [tva.a_lang, tva.a_type], tvaEA.Keyword, errs, `${errCode}-1`)

		const keywordType: string = Keyword.attrAnyNsValueOr(tva.a_type, tva.DEFAULT_KEYWORD_TYPE)!
		const keywordLang = GetNodeLanguage(Keyword, false, errs, `${errCode}-2`).toLowerCase()

		if (counts[keywordLang] === undefined) counts[keywordLang] = [Keyword]
		else counts[keywordLang].push(Keyword)

		if (keywordType != tva.KEYWORD_TYPE_MAIN && keywordType != tva.KEYWORD_TYPE_OTHER)
			errs.addError({
				code: `${errCode}-11`,
				clause,
				description: "The @type attribute on the Keyword element shall carry the value of main unless it is an editorial label, in which case a value of other shall be carried.",
				key: keys.k_InvalidKeywordType,
				message: `${tva.a_type.attribute()}=${keywordType.quote()} not permitted for ${tva.e_Keyword.elementize()}`,
				fragment: Keyword,
			})
		if (unEntity(Keyword.content).length > dvbi.MAX_KEYWORD_LENGTH)
			errs.addError({
				code: `${errCode}-12`,
				clause,
				description: `The character length of any Keyword shall not exceed ${dvbi.MAX_KEYWORD_LENGTH} characters.`,
				message: `length of ${tva.e_Keyword.elementize()} is greater than ${dvbi.MAX_KEYWORD_LENGTH}`,
				fragment: Keyword,
				key: keys.k_InvalidKeywordType,
			})
	})

	for (const i in counts) {
		if (counts[i].length != 0 && counts[i].length > maxKeywords)
			errs.addError({
				code: `${errCode}-13`,
				clause,
				description: "The tables of clause 6.10.5 give the maximum number of Keyword elements of each response, such as 20.",
				key: "excess keywords",
				message: `More than ${maxKeywords} ${tva.e_Keyword.elementize()} element${maxKeywords > 1 ? "s" : ""} specified${
					i == DEFAULT_LANGUAGE ? "" : ` for language ${i.quote()}`
				}`,
				multiElementError: counts[i],
			})
		// every table of clause 6.10.5 gives a minimum of 0 keywords in A177r8, but a later revision might not (issue #282)
		if (counts[i].length != 0 && counts[i].length < minKeywords)
			errs.addError({
				code: `${errCode}-14`,
				clause,
				description: "The tables of clause 6.10.5 give the minimum number of Keyword elements of each response.",
				key: "insufficient keywords",
				message: `Less than ${minKeywords} ${tva.e_Keyword.elementize()} element${minKeywords > 1 ? "s" : ""} specified${
					i == DEFAULT_LANGUAGE ? "" : ` for language ${i.quote()}`
				}`,
				multiElementError: counts[i],
			})
	}
}

/**
 * validate the <Genre> elements specified
 *
 * @param {ContentGuideReferences} refs  what the checker loads, and its rules that are not moved
 * @param {ContentGuideReferences} refs  what the checker loads, and its rules that are not moved
 * @param {XmlElement} BasicDescription  the element whose children should be checked
 * @param {ErrorList}  errs              errors found in validaton
 * @param {string}     errCode           error code prefix to be used in reports
 * @param {string}     clause              the clause and table of the BasicDescription of this response (issue #273)
 */
function ValidateGenre(refs: ContentGuideReferences, BasicDescription: XmlElement, errs: ErrorList, errCode: string, clause: string = "A177r8 clause 6.10.5"): void {
	if (!parameterCheck("ValidateGenre", BasicDescription, tva.e_BasicDescription, errs, "GE000")) return

	BasicDescription.forEachNamedChildElement(tva.e_Genre, (Genre) => {
		const genreType = Genre.attrAnyNsValueOr(tva.a_type, tva.DEFAULT_GENRE_TYPE)!
		if (genreType != tva.GENRE_TYPE_MAIN)
			errs.addError({
				code: `${errCode}-1`,
				key: "disallowed genre type",
				message: `${tva.a_type.attribute(tva.e_Genre)}=${genreType.quote()} not permitted for ${tva.e_Genre.elementize()}`,
				fragment: Genre,
				clause,
				description: `${tva.a_type.attribute(tva.e_Genre)} must be ${tva.GENRE_TYPE_MAIN.quote()}, semantic definitions of ${tva.e_Genre.elementize()}`,
			})

		const genreValue = Genre.attrAnyNsValueOr(tva.a_href)
		if (genreValue && !refs.allowedGenres.has(genreValue))
			errs.addError({
				code: `${errCode}-2`,
				key: "invalid genre",
				message: `invalid ${tva.a_href.attribute()} value ${genreValue.quote()} for ${tva.e_Genre.elementize()}`,
				fragment: Genre,
				clause,
				description: `The value of ${tva.a_href.attribute(tva.e_Genre)} must be as specified in the semantic definitions of ${tva.e_Genre.elementize()}`,
			})
	})
}

/**
 * validate the <ParentalGuidance> elements specified.
 *
 * @param {ContentGuideReferences} refs  what the checker loads, and its rules that are not moved
 * @param {ContentGuideReferences} refs  what the checker loads, and its rules that are not moved
 * @param {XmlElement} BasicDescription  the element whose children should be checked
 * @param {ErrorList}  errs              errors found in validaton
 * @param {string}     errCode           error code prefix to be used in reports
 */
function ValidateParentalGuidance(refs: ContentGuideReferences, BasicDescription: XmlElement, errs: ErrorList, errCode: string): void {
	if (!parameterCheck("ValidateParentalGuidance", BasicDescription, tva.e_BasicDescription, errs, "PG000")) return

	type CountryRatingType = {
		country: string
		pgCount: number
		MinimumAge?: XmlElement
		ParentalRating?: XmlElement
	}
	const UNSPECIFIED_COUNTRY = "*!*"
	const foundCountries: CountryRatingType[] = []

	const CheckExploratoryTextLangs = (elementLocation: string, node: XmlElement, errs: ErrorList, errCode: string) => {
		const elementLanguages = new Set<string>()
		node.forEachNamedChildElement(tva.e_ExplanatoryText, (child) => {
			const length = child.attrAnyNsValueOr(tva.a_length, "long")!
			const lang = mlLanguage(child)
			const hash = `length=${length}/lang=${lang.toLowerCase()}`
			if (DuplicatedValue(elementLanguages, hash))
				errs.addError({
					code: `${errCode}-2`,
					message: `${lang == NO_DOCUMENT_LANGUAGE ? "default language" : `xml:lang=${lang.quote()}`} with length=${length.quote()} already specifed for ${child.name.elementize()} in ${elementLocation}`,
					fragment: child,
					key: "duplicate @xml:lang/length",
					clause: "A177r8 clause 6.10.15, table 61",
					description: "otherwise optional {0..1} per language.",
				})

			if (child.content.length == 0)
				errs.addError({
					code: `${errCode}-3`,
					clause: "A177r8 clause 6.10.15, table 61",
					description: "ExplanatoryText gives the reason for the parental rating, as its text.",
					message: `value must be specified for ${child.parent?.name.elementize()}${child.name.elementize()}`,
					fragment: child,
					key: "empty value",
				})

			// if lang is specified, validate the format and value of the attribute against BCP47 (RFC 5646)
			if (child.attrAnyNs(tva.a_lang) && lang != NO_DOCUMENT_LANGUAGE) checkLanguage(lang, child, errs, `${errCode}-4`)
		})
	}

	BasicDescription.forEachNamedChildElement(tva.e_ParentalGuidance, (ParentalGuidance) => {
		let pgCountries = UNSPECIFIED_COUNTRY
		if (ParentalGuidance.hasChild(tva.e_CountryCodes)) pgCountries = ParentalGuidance.getAnyNs(tva.e_CountryCodes)!.content

		const pgCountriesList = pgCountries.split(",")
		pgCountriesList.forEach((pgCountry: string) => {
			let thisCountry = foundCountries.find((c) => c.country == pgCountry)
			if (!thisCountry) {
				thisCountry = { country: pgCountry, pgCount: 0 }
				foundCountries.push(thisCountry)
			}

			if (pgCountry != UNSPECIFIED_COUNTRY && !refs.knownCountries.isISO3166code(pgCountry))
				errs.addError({
					code: `${errCode}-5`,
					clause: "A177r8 clause 6.10.15, table 61",
					description:
						"The country to which a parental rating applies is given by an ISO 3166 country code. When no country is defined, the rating shall apply irrespective of the country.",
					key: keys.k_ParentalGuidance,
					message: `invalid country code (${pgCountry}) specified`,
					fragment: ParentalGuidance.getAnyNs(tva.e_CountryCodes)!,
				})

			// first <ParentalGuidance> element must contain an <mpeg7:MinimumAge> element
			ParentalGuidance.forEachChildElement((pgChild) => {
				switch (pgChild.name) {
					case tva.e_MinimumAge:
						checkAttributes(pgChild, [], [], tvaEA.MinimumAge, errs, `${errCode}-10`)
						if (thisCountry.MinimumAge) {
							// only one minimum age value is permitted per country
							errs.addError({
								code: `${errCode}-11`,
								clause: "A177r8 clause 6.10.15, table 61",
								description:
									"mpeg7:MinimumAge indicates the minimum age required by the parental rating attributed to the content, in a country or, when no country is defined, irrespective of the country: so one minimum age applies in each.",
								key: keys.k_ParentalGuidance,
								message: `only a single ${tva.e_ParentalGuidance.elementize()} containing ${tva.e_MinimumAge.elementize()} can be specified per country ${
									pgCountry == UNSPECIFIED_COUNTRY ? "" : `(${pgCountry})`
								}`,
								fragment: pgChild,
							})
						}
						thisCountry.MinimumAge = pgChild
						// eslint-disable-next-line no-case-declarations
						const age = parseInt(pgChild.content)
						if ((age < 4 || age > 18) && age != 255)
							errs.addError({
								code: `${errCode}-12`,
								clause: "A177r8 clause 6.10.15, table 61",
								description:
									"To align with the parental_rating_descriptor of ETSI EN 300 468, the minimum age shall be in the range 4 to 18. In markets where age-based ratings are not used, the minimum age shall be set to a value of 255.",
								key: keys.k_ParentalGuidance,
								message: `value of ${tva.e_MinimumAge.elementize()} must be between 4 and 18 (to align with parental_rating_descriptor) or be 255`,
								fragment: pgChild,
							})
						break
					case tva.e_ParentalRating:
						checkAttributes(pgChild, [tva.a_href], [], tvaEA.ParentalRating, errs, `${errCode}-20`)
						if (thisCountry.ParentalRating) {
							// only one parental rating value is permitted per country
							errs.addError({
								code: `${errCode}-21`,
								clause: "A177r8 clause 6.10.15, table 61",
								description:
									"mpeg7:ParentalRating indicates the classification-based parental rating attributed to the content, in a country or, when no country is defined, irrespective of the country: so one rating applies in each.",
								key: keys.k_ParentalGuidance,
								message: `only a single ${tva.e_ParentalGuidance.elementize()} containing ${tva.e_ParentalRating.elementize()} can be specified per country ${
									pgCountry == UNSPECIFIED_COUNTRY ? "" : `(${pgCountry})`
								}`,
								fragment: pgChild,
							})
						}
						// eslint-disable-next-line no-case-declarations
						const rating = pgChild.attrAnyNsValueOr(tva.a_href)
						if (rating) {
							if (refs.allowedRatings.hasScheme(rating)) {
								if (!refs.allowedRatings.has(rating))
									errs.addError({
										code: `${errCode}-22`,
										clause: "A177r8 clause 6.10.15, table 61",
										description: "mpeg7:ParentalRating is a term of a content rating classification scheme, such as the ContentRatingCS or the DTGContentWarningCS.",
										key: keys.k_ParentalGuidance,
										fragment: pgChild,
										message: `invalid rating term ${rating.quote()}`,
									})
							} else
								errs.addError({
									type: WARNING,
									code: `${errCode}-23`,
									clause: "A177r8 clause 6.10.15, table 61",
									description: "mpeg7:ParentalRating is a term of a content rating classification scheme: the DVB-I client may not know one that is not of DVB or TV-Anytime.",
									key: keys.k_ParentalGuidance,
									message: "foreign (non DVB or TVA) parental rating scheme used",
									fragment: pgChild,
								})
							if (rating.startsWith(dvbi.DTG_CONTENT_WARNING_CS_SCHEME)) {
								// <ExplanatoryText> is required for DTG Content Warning CS
								if (!ParentalGuidance.hasChild(tva.e_ExplanatoryText))
									errs.addError({
										code: `${errCode}-24`,
										clause: "A177r8 clause 6.10.15, table 61",
										description: "ExplanatoryText is mandatory if the DTGContentWarningCS is used.",
										key: keys.k_ParentalGuidance,
										message: `${tva.e_ExplanatoryText.elementize()} is required for DTGContentWarningCS`,
										fragment: ParentalGuidance,
									})
							}
						}
						thisCountry.ParentalRating = pgChild
						break
					case tva.e_ExplanatoryText:
						checkAttributes(pgChild, [tva.a_length], [tva.a_lang], tvaEA.ExplanatoryText, errs, `${errCode}-30`)
						// eslint-disable-next-line no-case-declarations
						const lengthAttr = pgChild.attrAnyNsValueOr(tva.a_length)
						if (lengthAttr && lengthAttr != tva.v_lengthLong)
							errs.addError({
								code: `${errCode}-31`,
								clause: "A177r8 clause 6.10.15, table 61",
								description: "There shall only be one ExplanatoryText element, and a @length attribute shall be provided which will have the value long.",
								message: `${tva.a_length.attribute()}=${lengthAttr.quote()} is not allowed for ${tva.e_ExplanatoryText.elementize()}`,
								fragment: pgChild,
								key: keys.k_LengthError,
							})
						if (unEntity(pgChild.content).length > dvbi.MAX_EXPLANATORY_TEXT_LENGTH)
							errs.addError({
								code: `${errCode}-32`,
								clause: "A177r8 clause 6.10.15, table 61",
								description: `The length of ExplanatoryText shall not exceed ${dvbi.MAX_EXPLANATORY_TEXT_LENGTH} characters.`,
								message: `length of ${tva.e_ExplanatoryText.elementize()} cannot exceed ${dvbi.MAX_EXPLANATORY_TEXT_LENGTH} characters`,
								fragment: pgChild,
								key: keys.k_LengthError,
							})
						break
				}
			})
			CheckExploratoryTextLangs(`${BasicDescription.name}.${tva.e_ParentalGuidance}`, ParentalGuidance, errs, `${errCode}-50`)
		})
	})

	// now check that for each country, there is a MinimumAge element specified
	foundCountries.forEach((pgCountry: CountryRatingType) => {
		if (pgCountry.ParentalRating && !pgCountry.MinimumAge)
			errs.addError({
				code: `${errCode}-60`,
				key: keys.k_ParentalGuidance,
				message: `a ${tva.e_ParentalGuidance.elementize()} element contining ${tva.e_MinimumAge.elementize()} is not specified for ${
					pgCountry.country == UNSPECIFIED_COUNTRY ? "default country" : pgCountry.country
				}`,
				fragment: pgCountry.ParentalRating,
				description: "Mandatory for the first ParentalGuidance element defined",
				clause: "A177r8 clause 6.10.15, table 61",
			})
	})
}

/**
 * validate the <CreditsList> elements specified
 *
 * @param {ContentGuideReferences} refs  what the checker loads, and its rules that are not moved
 * @param {ContentGuideReferences} refs  what the checker loads, and its rules that are not moved
 * @param {XmlElement} BasicDescription   the element whose children should be checked
 * @param {ErrorList}  errs               errors found in validaton
 * @param {string}     errCode            error code prefix to be used in reports
 */
function ValidateCreditsList(refs: ContentGuideReferences, BasicDescription: XmlElement, errs: ErrorList, errCode: string): void {
	if (!parameterCheck("ValidateCreditsList", BasicDescription, tva.e_BasicDescription, errs, "CL000")) return

	/**
	 * validate a name (either PersonName of Character) to ensure a single GivenName is present with a single optional FamilyName
	 *
	 * @param {XmlElement} elem      the element whose children should be checked
	 * @param {ErrorList}  errs      errors found in validaton
	 * @param {string}     errCode   error code prefix to be used in reports
	 */
	function ValidateName(elem: XmlElement, errs: ErrorList, errCode: string) {
		if (!parameterCheck("ValidateName", elem, [tva.e_PersonName, tva.e_Character], errs, "VN000")) return

		const checkNamePart = (elem: XmlElement, errs: ErrorList, errCode: string) => {
			if (unEntity(elem.content).length > dvbi.MAX_NAME_PART_LENGTH)
				errs.addError({
					code: errCode,
					clause: "A177r8 clause 6.10.14, table 60",
					description: `The length of the text of each part of a name shall not exceed ${dvbi.MAX_NAME_PART_LENGTH} characters.`,
					fragment: elem,
					message: `${elem.name.elementize()} in ${elem.parent?.name.elementize()} is longer than ${dvbi.MAX_NAME_PART_LENGTH} characters`,
					key: keys.k_LengthError,
				})
		}

		const familyNameCount: XmlElement[] = []
		let givenNameCount = 0

		elem.forEachChildElement((child) => {
			switch (child.name) {
				case tva.e_GivenName:
					givenNameCount++
					checkNamePart(child, errs, `${errCode}-2`)
					break
				case tva.e_FamilyName:
					familyNameCount.push(child)
					checkNamePart(child, errs, `${errCode}-3`)
					break
			}
		})

		if (givenNameCount == 0)
			errs.addError({
				code: `${errCode}-4`,
				clause: "A177r8 clause 6.10.14, table 60",
				description: "GivenName is mandatory when PersonName or Character is present: it is the name used to address the person or character, typically the first name.",
				message: `${tva.e_GivenName.elementize()} is mandatory in ${elem.name.elementize()}`,
				line: elem.line,
				key: "missing element",
			})
		if (familyNameCount.length > 1)
			errs.addError({
				code: `${errCode}-5`,
				clause: "A177r8 clause 6.10.14, table 60",
				description: "FamilyName is the name of the family of the person or character, which is given at most once.",
				message: `only a single ${tva.e_FamilyName.elementize()} is permitted in ${elem.name.elementize()}`,
				multiElementError: familyNameCount,
				key: "multiple element",
			})
	}

	const CreditsList = BasicDescription.getAnyNs(tva.e_CreditsList)
	if (CreditsList) {
		let numCreditsItems = 0
		CreditsList.forEachNamedChildElement(tva.e_CreditsItem, (CreditsItem) => {
			numCreditsItems++
			checkAttributes(CreditsItem, [tva.a_role], [], tvaEA.CreditsItem, errs, `${errCode}-1`)
			const CreditsItemRole = CreditsItem.attrAnyNsValueOr(tva.a_role)
			if (CreditsItemRole) {
				if (!refs.allowedCreditItemRoles.has(CreditsItemRole))
					errs.addError({
						code: `${errCode}-6`,
						clause: "A177r8 clause 6.10.14, table 60",
						description: "The value of CreditsItem@role shall be an item from either the RoleCS or TVARoleCS classification schemes.",
						message: `${CreditsItemRole.quote()} is not valid for ${tva.a_role.attribute(tva.e_CreditsItem)}`,
						fragment: CreditsItem,
						key: keys.k_InvalidValue,
					})
			}

			const foundPersonName: XmlElement[] = [],
				foundCharacter: XmlElement[] = [],
				foundOrganizationName: XmlElement[] = []

			checkTopElementsAndCardinality(
				CreditsItem,
				[
					{ name: tva.e_PersonName, minOccurs: 0 },
					{ name: tva.e_Character, minOccurs: 0 },
					{ name: tva.e_OrganizationName, minOccurs: 0 },
				],
				tvaEC.CreditsItem,
				false,
				errs,
				`${errCode}-10`
			)

			CreditsItem.forEachChildElement((child) => {
				switch (child.name) {
					case tva.e_PersonName:
						foundPersonName.push(child)
						// required to have a GivenName optionally have a FamilyName
						ValidateName(child, errs, `${errCode}-11`)
						checkXMLLangs(tva.e_GivenName, tva.e_PersonName, child, errs, `${errCode}-12`)
						checkXMLLangs(tva.e_FamilyName, tva.e_PersonName, child, errs, `${errCode}-13`)
						break
					case tva.e_Character:
						foundCharacter.push(child)
						// required to have a GivenName optionally have a FamilyName
						ValidateName(child, errs, `${errCode}-21`)
						checkXMLLangs(tva.e_GivenName, tva.e_Character, child, errs, `${errCode}-22`)
						checkXMLLangs(tva.e_FamilyName, tva.e_Character, child, errs, `${errCode}-23`)
						break
					case tva.e_OrganizationName:
						foundOrganizationName.push(child)
						if (unEntity(child.content).length > dvbi.MAX_ORGANIZATION_NAME_LENGTH)
							errs.addError({
								code: `${errCode}-31`,
								clause: "A177r8 clause 6.10.14, table 60",
								description: `The length of the text of OrganizationName shall not exceed ${dvbi.MAX_ORGANIZATION_NAME_LENGTH} characters.`,
								message: `length of ${tva.e_OrganizationName.elementize()} in ${tva.e_CreditsItem.elementize()} exceeds ${dvbi.MAX_ORGANIZATION_NAME_LENGTH} characters`,
								fragment: child,
								key: keys.k_LengthError,
							})
						break
				}
			})
			const singleElementError = (elementName: string, parentElementName: string) => `only a single ${elementName.elementize()} is permitted in ${parentElementName.elementize()}`
			checkXMLLangs(tva.e_OrganizationName, tva.e_CreditsItem, CreditsItem, errs, `${errCode}-14`)
			if (foundPersonName.length > 1)
				errs.addError({
					code: `${errCode}-51`,
					clause: "A177r8 clause 6.10.14, table 60",
					description: "CreditsItem elements shall be specified in one of the following ways: PersonName, PersonName and Character, or OrganizationName.",
					message: singleElementError(tva.e_PersonName, tva.e_CreditsItem),
					multiElementError: foundPersonName,
					key: keys.k_InvalidElement,
				})
			if (foundCharacter.length > 1)
				errs.addError({
					code: `${errCode}-52`,
					clause: "A177r8 clause 6.10.14, table 60",
					description: "CreditsItem elements shall be specified in one of the following ways: PersonName, PersonName and Character, or OrganizationName.",
					message: singleElementError(tva.e_Character, tva.e_CreditsItem),
					multiElementError: foundCharacter,
					key: keys.k_InvalidElement,
				})
			if (foundOrganizationName.length > 1)
				errs.addError({
					code: `${errCode}-53`,
					clause: "A177r8 clause 6.10.14, table 60",
					description: "CreditsItem elements shall be specified in one of the following ways: PersonName, PersonName and Character, or OrganizationName.",
					message: singleElementError(tva.e_OrganizationName, tva.e_CreditsItem),
					multiElementError: foundOrganizationName,
					key: keys.k_InvalidElement,
				})
			if (foundCharacter.length > 0 && foundPersonName.length == 0)
				errs.addError({
					code: `${errCode}-54`,
					clause: "A177r8 clause 6.10.14, table 60",
					description: "Character shall only be supplied if PersonName is also present.",
					message: `${tva.e_Character.elementize()} in ${tva.e_CreditsItem.elementize()} requires ${tva.e_PersonName.elementize()}`,
					line: CreditsItem.line,
					key: keys.k_InvalidElement,
				})
			if (foundOrganizationName.length > 0 && (foundPersonName.length > 0 || foundCharacter.length > 0))
				errs.addError({
					code: `${errCode}-55`,
					clause: "A177r8 clause 6.10.14, table 60",
					description: "OrganizationName shall only be supplied if PersonName is not present, and PersonName shall only be supplied if OrganizationName is not present.",
					message: `${tva.e_OrganizationName.elementize()} can only be present when ${tva.e_PersonName.elementize()} and ${tva.e_OrganizationName.elementize()} are absent in ${tva.e_CreditsItem.elementize()}`,
					line: CreditsItem.line,
					key: keys.k_InvalidElement,
				})
		})
		if (numCreditsItems > dvbi.MAX_CREDITS_ITEMS)
			errs.addError({
				code: `${errCode}-16`,
				clause: "A177r8 clause 6.10.14, table 60",
				description: `A maximum of ${dvbi.MAX_CREDITS_ITEMS} CreditsItem elements shall be present within a CreditsList element.`,
				message: `a maximum of ${dvbi.MAX_CREDITS_ITEMS} ${tva.e_CreditsItem.elementize()} elements are permitted in ${tva.e_CreditsList.elementize()}`,
				line: CreditsList.line,
				key: `excess ${tva.e_CreditsItem.elementize()}`,
			})
	}
}

/**
 * validate the <Title> elements specified
 *
 * @param {XmlElement} BasicDescription  the element whose children should be checked
 * @param {boolean}    allowSecondary    indicates if  Title with @type="secondary" is permitted
 * @param {boolean}    TypeIsRequired    true is the @type is a required attribute in this use of <Title>
 * @param {ErrorList}  errs              errors found in validaton
 * @param {string}     errCode           error code prefix to be used in reports
 * @param {string}     clause              the clause and table of the BasicDescription of this response (issue #273)
 */
function ValidateTitle(
	BasicDescription: XmlElement,
	allowSecondary: boolean,
	TypeIsRequired: boolean,
	errs: ErrorList,
	errCode: string,
	clause: string = "A177r8 clause 6.10.5"
): void {
	if (!parameterCheck("ValidateTitle", BasicDescription, tva.e_BasicDescription, errs, "VT000")) return

	type TitleInfo = {
		lang: string
		elem: XmlElement
	}
	const mainTitles: TitleInfo[] = [],
		secondaryTitles: TitleInfo[] = []
	const requiredAttributes: string[] = [],
		optionalAttributes = [tva.a_lang]

	if (TypeIsRequired) requiredAttributes.push(tva.a_type)
	else optionalAttributes.push(tva.a_type)

	BasicDescription.forEachNamedChildElement(tva.e_Title, (Title) => {
		checkAttributes(Title, requiredAttributes, optionalAttributes, tvaEA.Title, errs, `${errCode}-1`)

		const titleType = Title.attrAnyNsValueOr(tva.a_type, mpeg7.DEFAULT_TITLE_TYPE)!
		const titleLang = GetNodeLanguage(Title, false, errs, `${errCode}-2`)
		const titleStr = unEntity(Title.content)

		if (titleStr.length > dvbi.MAX_TITLE_LENGTH)
			errs.addError({
				code: `${errCode}-11`,
				clause,
				message: `${tva.e_Title.elementize()} length exceeds ${dvbi.MAX_TITLE_LENGTH} characters`,
				fragment: Title,
				description: "refer clause 6.10.5 in A177",
			})
		switch (titleType) {
			case mpeg7.TITLE_TYPE_MAIN:
				if (mainTitles.find((e) => e.lang.toLowerCase() == titleLang.toLowerCase()))
					errs.addError({
						code: `${errCode}-12`,
						clause,
						description: "The main Title is mandatory, once per language.",
						message: `only a single language (${titleLang}) is permitted for ${tva.a_type.attribute(tva.e_Title)}=${mpeg7.TITLE_TYPE_MAIN.quote()}`,
					})
				else mainTitles.push({ lang: titleLang, elem: Title })
				break
			case mpeg7.TITLE_TYPE_SECONDARY:
				if (allowSecondary) {
					if (secondaryTitles.find((e) => e.lang.toLowerCase() == titleLang.toLowerCase()))
						errs.addError({
							code: `${errCode}-13`,
							clause,
							description: "The secondary Title is optional, once per language.",
							message: `only a single language (${titleLang}) is permitted for ${tva.a_type.attribute(tva.e_Title)}=${mpeg7.TITLE_TYPE_SECONDARY.quote()}`,
						})
					else secondaryTitles.push({ lang: titleLang, elem: Title })
				} else
					errs.addError({
						code: `${errCode}-14`,
						clause,
						description: "The tables of clause 6.10.5 give the Title types of each response: the @type attribute may only carry a value of main for some.",
						message: `${tva.a_type.attribute(tva.e_Title)}=${mpeg7.TITLE_TYPE_SECONDARY.quote()} is not permitted for this ${BasicDescription.name.elementize()}`,
						fragment: Title,
					})
				break
			default:
				errs.addError({
					code: `${errCode}-15`,
					clause,
					message: `${tva.a_type.attribute()} must be ${mpeg7.TITLE_TYPE_MAIN.quote()} or ${mpeg7.TITLE_TYPE_SECONDARY.quote()} for ${tva.e_Title.elementize()}`,
					fragment: Title,
					description: "refer to the relevant subsection of clause 6.10.5 in A177",
				})
				break
		}
	})
	secondaryTitles.forEach((title: TitleInfo) => {
		if (!mainTitles.find((e) => e.lang.toLowerCase() == title.lang.toLowerCase())) {
			const tLoc = title.lang != DEFAULT_LANGUAGE ? ` for @xml:${tva.a_lang}=${title.lang.quote()}` : ""
			errs.addError({
				code: `${errCode}-16`,
				clause,
				description: "A secondary Title is given in addition to the main Title of the same language.",
				message: `${tva.a_type.attribute()}=${mpeg7.TITLE_TYPE_SECONDARY.quote()} specified without ${tva.a_type.attribute()}=${mpeg7.TITLE_TYPE_MAIN.quote()}${tLoc}`,
				fragment: title.elem,
			})
		}
	})
}

/**
 * validate the <ReleaseInformation> elements specified.
 *
 * @param {XmlElement} BasicDescription  the element whose children should be checked
 * @param {ErrorList}  errs              errors found in validaton
 * @param {string}     errCode           error code prefix to be used in reports
 * @param {string}     clause            the clause and table of the BasicDescription of this response (issue #273)
 */
function ValidateReleaseInformation(BasicDescription: XmlElement, errs: ErrorList, errCode: string, clause: string = "A177r8 clause 6.10.5"): void {
	if (!parameterCheck("ValidateReleaseInformation", BasicDescription, tva.e_BasicDescription, errs, "VRI000")) return

	const defaultLocation: string = "##default##"
	const locations = new Set<string>()
	BasicDescription.forEachNamedChildElement(tva.e_ReleaseInformation, (release) => {
		if (!release.hasChild(tva.e_ReleaseDate) && !release.hasChild(tva.e_ReleaseLocation)) {
			errs.addError({
				code: `${errCode}-11`,
				clause,
				description: "ReleaseInformation gives the date and/or location of the release of the programme.",
				type: WARNING,
				message: `${tva.e_ReleaseDate.elementize()} and/or ${tva.e_ReleaseLocation.elementize()} should be specified`,
				fragment: release,
				key: "empty element",
			})
		} else {
			const location = release.getAnyNs(tva.e_ReleaseLocation)
			const ReleaseLocation = location?.content || defaultLocation
			if (DuplicatedValue(locations, ReleaseLocation))
				errs.addError({
					code: `${errCode}-21`,
					clause,
					description: "ReleaseInformation gives the date and/or location of the release of the programme, once for each location.",
					type: WARNING,
					message:
						ReleaseLocation == defaultLocation
							? `${tva.e_ReleaseInformation} for all regions already specified.`
							: `${tva.e_ReleaseInformation} for region ${ReleaseLocation.quote()} already specified.`,
					key: "duplicate release location",
					fragment: location || undefined, // addError will use @line if @fragment is null or not specified
					line: release.line,
				})
		}
	})
}

/**
 * validate the <BasicDescription> element against the profile for the given request/response type
 *
 * @param {ContentGuideReferences} refs  what the checker loads, and its rules that are not moved
 * @param {ContentGuideReferences} refs  what the checker loads, and its rules that are not moved
 * @param {XmlElement} parentElement   the element whose children should be checked
 * @param {string}     requestType     the type of content guide request being checked
 * @param {XmlElement | null} categoryGroup   the GroupInformation element that others must refer to through <MemberOf>
 * @param {ErrorList}  errs            errors found in validaton
 */
export function ValidateBasicDescription(refs: ContentGuideReferences, parentElement: XmlElement, requestType: string, categoryGroup: XmlElement | null, errs: ErrorList): void {
	if (!parameterCheck("ValidateBasicDescription", parentElement, null, errs, "BD000")) return

	const isParentGroup = categoryGroup ? parentElement.line == categoryGroup.line : null
	const clause = basicDescriptionClause(parentElement.name, requestType, isParentGroup)
	const BasicDescription = parentElement.getAnyNs(tva.e_BasicDescription)
	if (!BasicDescription) {
		// BasicDescription is mandatory in a ProgramInformation (table 41) and in the GroupInformation of each request (tables 63 to 65)
		const clause =
			parentElement.name == tva.e_ProgramInformation
				? "A177r8 clause 6.10.4, table 41"
				: requestType == CG_REQUEST_SCHEDULE_NOWNEXT
					? "A177r8 clause 6.10.17.3, table 64"
					: requestType == CG_REQUEST_MORE_EPISODES
						? "A177r8 clause 6.10.17.4, table 65"
						: "A177r8 clause 6.10.17.2, table 63"
		errs.addError(NoChildElement(tva.e_BasicDescription.elementize(), parentElement, undefined, "BD001", clause))
		return
	}

	switch (parentElement.name) {
		case tva.e_ProgramInformation:
			switch (requestType) {
				case CG_REQUEST_SCHEDULE_NOWNEXT: //6.10.5.2
				case CG_REQUEST_SCHEDULE_WINDOW:
				case CG_REQUEST_SCHEDULE_TIME:
					checkTopElementsAndCardinality(
						BasicDescription,
						[
							{ name: tva.e_Title, maxOccurs: Infinity },
							{ name: tva.e_Synopsis, maxOccurs: Infinity },
							{ name: tva.e_Genre, minOccurs: 0 },
							{ name: tva.e_ParentalGuidance, minOccurs: 0, maxOccurs: Infinity },
							{ name: tva.e_RelatedMaterial, minOccurs: 0 },
						],
						tvaEC.BasicDescription,
						false,
						errs,
						"BD010"
					)
					ValidateTitle(BasicDescription, true, true, errs, "BD011", clause)
					ValidateSynopsis(BasicDescription, [tva.SYNOPSIS_MEDIUM_LABEL], [tva.SYNOPSIS_SHORT_LABEL], errs, "BD012", clause)
					ValidateGenre(refs, BasicDescription, errs, "BD013", clause)
					ValidateParentalGuidance(refs, BasicDescription, errs, "BD014")
					ValidateRelatedMaterial_PromotionalStillImage(BasicDescription, errs)
					break
				case CG_REQUEST_PROGRAM: // 6.10.5.3
					checkTopElementsAndCardinality(
						BasicDescription,
						[
							{ name: tva.e_Title, maxOccurs: Infinity },
							{ name: tva.e_Synopsis, maxOccurs: Infinity },
							{ name: tva.e_Keyword, minOccurs: 0, maxOccurs: Infinity },
							{ name: tva.e_Genre, minOccurs: 0 },
							{ name: tva.e_ParentalGuidance, minOccurs: 0, maxOccurs: Infinity },
							{ name: tva.e_CreditsList, minOccurs: 0 },
							{ name: tva.e_RelatedMaterial, minOccurs: 0 },
							{ name: tva.e_ReleaseInformation, minOccurs: 0, maxOccurs: Infinity },
						],
						tvaEC.BasicDescription,
						false,
						errs,
						"BD020"
					)
					ValidateTitle(BasicDescription, true, true, errs, "BD021", clause)
					ValidateSynopsis(BasicDescription, [tva.SYNOPSIS_MEDIUM_LABEL], [tva.SYNOPSIS_SHORT_LABEL, tva.SYNOPSIS_LONG_LABEL], errs, "BD022", clause)
					ValidateKeyword(BasicDescription, 0, 20, errs, "BD023", clause)
					ValidateGenre(refs, BasicDescription, errs, "BD024", clause)
					ValidateParentalGuidance(refs, BasicDescription, errs, "BD025")
					ValidateCreditsList(refs, BasicDescription, errs, "BD026")
					ValidateRelatedMaterial_PromotionalStillImage(BasicDescription, errs)
					ValidateReleaseInformation(BasicDescription, errs, "BD027", clause)
					break
				case CG_REQUEST_BS_CONTENTS: // 6.10.5.4
					checkTopElementsAndCardinality(
						BasicDescription,
						[
							{ name: tva.e_Title, maxOccurs: Infinity },
							{ name: tva.e_Synopsis, minOccurs: 0, maxOccurs: Infinity },
							{ name: tva.e_ParentalGuidance, minOccurs: 0, maxOccurs: Infinity },
							{ name: tva.e_RelatedMaterial, minOccurs: 0 },
							{ name: tva.e_ReleaseInformation, minOccurs: 0, maxOccurs: Infinity },
						],
						tvaEC.BasicDescription,
						false,
						errs,
						"BD030"
					)
					ValidateTitle(BasicDescription, true, true, errs, "BD031", clause)
					ValidateSynopsis(BasicDescription, [], [tva.SYNOPSIS_MEDIUM_LABEL], errs, "BD032", clause)
					ValidateParentalGuidance(refs, BasicDescription, errs, "BD033")
					ValidateRelatedMaterial_PromotionalStillImage(BasicDescription, errs)
					ValidateRelatedMaterial_Pagination(BasicDescription, "Box Set Contents", errs)
					ValidateReleaseInformation(BasicDescription, errs, "BD034", clause)
					break
				case CG_REQUEST_MORE_EPISODES: // 6.10.5.5
					checkTopElementsAndCardinality(
						BasicDescription,
						[
							{ name: tva.e_Title, maxOccurs: Infinity },
							{ name: tva.e_RelatedMaterial, minOccurs: 0 },
						],
						tvaEC.BasicDescription,
						false,
						errs,
						"BD040"
					)
					ValidateTitle(BasicDescription, true, true, errs, "BD041", clause)
					ValidateRelatedMaterial_MoreEpisodes(BasicDescription, errs)
					break
				default:
					errs.addError({
						type: APPLICATION,
						code: "BD050a",
						message: `ValidateBasicDescription() called with invalid requestType/element (${requestType}/${parentElement.name})`,
					})
			}
			break

		case tva.e_GroupInformation:
			switch (requestType) {
				case CG_REQUEST_SCHEDULE_NOWNEXT: //6.10.17.3 - BasicDescription for NowNext should be empty
				case CG_REQUEST_SCHEDULE_WINDOW:
				case CG_REQUEST_SCHEDULE_TIME:
					checkTopElementsAndCardinality(BasicDescription, [], tvaEC.BasicDescription, false, errs, "BD050")
					break
				case CG_REQUEST_BS_CONTENTS: // clause 6.10.5.6 table 46a (47a in earlier revisions)
					checkTopElementsAndCardinality(
						BasicDescription,
						[
							{ name: tva.e_Title, minOccurs: 0, maxOccurs: Infinity },
							{ name: tva.e_Synopsis, minOccurs: 0, maxOccurs: Infinity },
							{ name: tva.e_Keyword, minOccurs: 0, maxOccurs: Infinity },
							{ name: tva.e_RelatedMaterial, minOccurs: 0, maxOccurs: Infinity },
						],
						tvaEC.BasicDescription,
						false,
						errs,
						"BD090"
					)
					ValidateTitle(BasicDescription, false, false, errs, "BD091", clause)
					// the Synopsis is optional for Box Set Contents, where it is mandatory for Box Set Lists (table 46a, issue #157)
					ValidateSynopsis(BasicDescription, [], [tva.SYNOPSIS_MEDIUM_LABEL], errs, "BD092", clause)
					ValidateKeyword(BasicDescription, 0, 20, errs, "BD093", clause)
					ValidateRelatedMaterial_BoxSetContents(BasicDescription, errs)
					break
				case CG_REQUEST_BS_LISTS: // clause 6.10.5.6 table 47
					if (isParentGroup) checkTopElementsAndCardinality(BasicDescription, [{ name: tva.e_Title, maxOccurs: Infinity }], tvaEC.BasicDescription, false, errs, "BD061")
					else
						checkTopElementsAndCardinality(
							BasicDescription,
							[
								{ name: tva.e_Title, maxOccurs: Infinity },
								{ name: tva.e_Synopsis, maxOccurs: Infinity },
								{ name: tva.e_Keyword, minOccurs: 0, maxOccurs: Infinity },
								{ name: tva.e_RelatedMaterial, minOccurs: 0, maxOccurs: Infinity },
							],
							tvaEC.BasicDescription,
							false,
							errs,
							"BD062"
						)

					ValidateTitle(BasicDescription, false, false, errs, "BD063", clause)
					if (!isParentGroup) {
						ValidateSynopsis(BasicDescription, [tva.SYNOPSIS_MEDIUM_LABEL], [], errs, "BD064", clause)
						ValidateKeyword(BasicDescription, 0, 20, errs, "BD065", clause)
						ValidateRelatedMaterial_BoxSetList(refs, BasicDescription, errs)
					}
					break
				case CG_REQUEST_MORE_EPISODES: // clause 6.10.5.7
					checkTopElementsAndCardinality(BasicDescription, [{ name: tva.e_RelatedMaterial, minOccurs: 0, maxOccurs: 4 }], tvaEC.BasicDescription, false, errs, "BD070")
					ValidateRelatedMaterial_MoreEpisodes(BasicDescription, errs)
					break
				case CG_REQUEST_BS_CATEGORIES: // clause 6.10.5.8
					if (isParentGroup)
						checkTopElementsAndCardinality(
							BasicDescription,
							[
								{ name: tva.e_Title, maxOccurs: Infinity },
								{ name: tva.e_RelatedMaterial, minOccurs: 0, maxOccurs: 4 },
							],
							tvaEC.BasicDescription,
							false,
							errs,
							"BD080"
						)
					else
						checkTopElementsAndCardinality(
							BasicDescription,
							[
								{ name: tva.e_Title, maxOccurs: Infinity },
								{ name: tva.e_Synopsis, maxOccurs: Infinity },
								{ name: tva.e_Genre, minOccurs: 0 },
								{ name: tva.e_RelatedMaterial, minOccurs: 0 },
							],
							tvaEC.BasicDescription,
							false,
							errs,
							"BD081"
						)
					ValidateTitle(BasicDescription, false, false, errs, "BD082", clause)
					if (!isParentGroup) {
						ValidateSynopsis(BasicDescription, [tva.SYNOPSIS_SHORT_LABEL], [], errs, "BD083", clause)
						ValidateGenre(refs, BasicDescription, errs, "BD084", clause)
						ValidateRelatedMaterial_PromotionalStillImage(BasicDescription, errs)
						ValidateRelatedMaterial_Pagination(BasicDescription, "Box Set Categories", errs)
					}
					break
				default:
					errs.addError({
						type: APPLICATION,
						code: "BD100",
						message: `ValidateBasicDescription() called with invalid requestType/element (${requestType}/${parentElement.name})`,
					})
			}
			break
		default:
			errs.addError({
				type: APPLICATION,
				code: "BD003",
				message: `ValidateBasicDescription() called with invalid element (${parentElement.name})`,
			})
	}
}
