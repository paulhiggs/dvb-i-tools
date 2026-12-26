/**
 * sl_service_checks.ts
 *
 *  DVB-I-tools
 *  Copyright (c) 2021-2026, Paul Higgs
 *  BSD-2-Clause license, see LICENSE.txt file
 *
 * The rules of a <Service> of a service list (A177r8 clause 5.5.2, table 15) and of the content guide source it uses
 * (clause 5.5.7), with the synopses and languages of its elements and, with traversal, the content guide documents it
 * refers to and the coverage of its schedule (issue #328, from sl_check.ts)
 */

import type { XmlElement } from "libxml2-wasm"

import { tva, tvaEA } from "dvb-i-common/internal/TVA_definitions.ts"
import { slVersions, dvbi, dvbiEC, dvbiEA, XMLdocumentType } from "dvb-i-common/internal/DVB-I_definitions.ts"
import ErrorList, { WARNING, INFORMATION } from "./error_list.ts"
import { nestedTraversal } from "./traversal.ts"
import { unEntity, DuplicatedValue, HasProperty } from "dvb-i-common/internal/utils.ts"
import { isASCII, isHTTPURL, isHTTPPathURL, isTAGURI } from "dvb-i-common/internal/pattern_checks.ts"
import { InvalidURL, keys, InvalidCountryCode, parameterCheck } from "./common_errors.ts"
import { checkLanguage, checkXMLLangs } from "./multilingual_element.ts"
import { checkAttributes, checkTopElementsAndCardinality } from "./schema_checks.ts"
import { checkServiceLogoRequired, checkServiceRequirements, marketRule } from "./market_checks.ts"
import { SL_SchemaVersion } from "./sl_data_versions.ts"
import { CheckExtension, EXTENSION_LOCATION_SERVICE_ELEMENT } from "./extension_check.ts"
import { ValidateAnySignaturePolicy } from "./related_material_checks.ts"
import { checkConnection } from "./TLS_checks.ts"
import { currentMarket, currentRequest, currentValidation, deferTask } from "./safe_fetch.ts"
import { COVERAGE_TOLERANCE_MS, DAY_STATES, scheduleCoverage } from "./schedule_coverage.ts"
import { withImageVariant } from "./image_variants.ts"
import { CG_REQUEST_SCHEDULE_NOWNEXT, CG_REQUEST_SCHEDULE_TIME, CG_REQUEST_BS_CATEGORIES } from "./request_checks.ts"
import { checkDocumentUrlLength } from "./URL_length.ts"
import type { DayCoverage, DayState, ServiceCoverage } from "./schedule_coverage.ts"
import { FoundDocumentItems } from "./sl_check.ts"
import { checkLinkedApplications, checkSingleImageRelatedMaterial, validateRelatedMaterial } from "./sl_related_material_checks.ts"
import { validateServiceInstance } from "./sl_service_instance_checks.ts"
import { validServiceIdentifier, UnspecifiedTargetRegion, SERVICE_RM, CONTENT_GUIDE_RM } from "./sl_common.ts"
import type { ServiceListReferences } from "./sl_common.ts"
import type { CG_Validator_Options } from "./cg_check.ts"

// initialise string formatting extensions
import {} from "dvb-i-common/internal/string_extensions.ts"

const synopsisLengthError = (ElementName: string, label: string, length: number): string =>
	`length of ${`${tva.a_length.attribute(ElementName)}=${label.quote()}`.elementize()} exceeds ${length} characters`

const synopsisToShortError = (ElementName: string, label: string, length: number): string =>
	`length of ${`${tva.a_length.attribute(ElementName)}=${label.quote()}`.elementize()} is less than ${length} characters`

const singleLengthLangError = (ElementName: string, length: string, lang: string): string =>
	`only a single ${ElementName.elementize()} is permitted per length (${length}) and language (${lang})`

/**
 * report the coverage of the schedule of a service (issue #122): keep it with the results, and give a warning when a day of
 * the 28 (7 for the German profile) before or after today is not fully covered. The days before today (SL201) are
 * reported apart from today and the days after (SL202), as a market can need them more strongly (#139 DE-1: the German
 * profile's "shall" for the days ahead and "should" for the days back). Indeterminate days (a traversal limit was reached)
 * are not a finding
 *
 * @param {ServiceCoverage} coverage   the coverage of each day, and the services that use the schedule
 * @param {ErrorList}       errs       the results of the service list
 */
function reportScheduleCoverage(coverage: ServiceCoverage, errs: ErrorList): void {
	errs.scheduleCoverage = [...(errs.scheduleCoverage ?? []), coverage]
	const of = `the schedule ${coverage.service.quote()} of ${coverage.services.length == 1 ? "service" : "services"} ${coverage.services.map((s) => s.quote()).join(", ")}`
	const tolerance = `A day is fully covered when its programme events leave no gap longer than ${COVERAGE_TOLERANCE_MS / 60000} minutes`
	const report = (code: string, days: DayCoverage[], which: string, range: string, description: string) => {
		const count = (state: DayState) => days.filter((d) => d.state == state).length
		const [full, partial, none, indeterminate] = DAY_STATES.map(count)
		if (partial + none == 0) return
		const listed = (state: DayState, label: string) => {
			const found = days.filter((d) => d.state == state).map((d) => d.date)
			return found.length == 0 ? [] : [`${label} ${found.slice(0, 10).join(", ")}${found.length > 10 ? ` and ${found.length - 10} more` : ""}`]
		}
		errs.addError({
			type: WARNING,
			code,
			message: `${of} does not cover every day ${which}: of the ${days.length} ${days.length == 1 ? "day" : "days"} ${range}, ${full} fully covered, ${partial} partly, ${none} not at all${indeterminate > 0 ? `, and ${indeterminate} indeterminate because a traversal limit was reached` : ""}. ${[...listed("none", "Not covered:"), ...listed("partial", "Partly covered:")].join(". ")}`,
			key: "schedule coverage",
			clause: "A177r8 clause 6.1",
			description: `${description}. ${tolerance}`,
		})
	}
	const { daysBefore, daysAfter } = coverage
	report(
		"SL201",
		coverage.days.filter((d) => d.offset < 0),
		"before today",
		`from ${daysBefore} ${daysBefore == 1 ? "day" : "days"} before today to yesterday`,
		`The content guide should hold the schedule of each service for the ${daysBefore} days before today`
	)
	report(
		"SL202",
		coverage.days.filter((d) => d.offset >= 0),
		"from today",
		`from today to ${daysAfter} ${daysAfter == 1 ? "day" : "days"} after today`,
		`The content guide should hold the schedule of each service for today and the ${daysAfter} days after`
	)
}

/**
 * perform any validation on a ContentTypeSourceType element
 *
 * @param {ServiceListReferences} refs  what the checker loads, and its rules that are not moved
 * @param {XmlElement} source        The <ContentGuideSource> element to be checked
 * @param {string} loc           The 'location' in the XML document of the element being checked, if unspecified then this is set to be the name of the parent element
 * @param  {FoundDocumentItems} documentInfo
 *                signaturePolicies Signature Verification policies defined in this service list
 * @param {ErrorList}  errs          Errors found in validaton
 * @param {string}     errCode       Error code prefix to be used in reports
 */
export function validateAContentGuideSource(
	refs: ServiceListReferences,
	source: XmlElement,
	loc: string,
	documentInfo: FoundDocumentItems,
	errs: ErrorList,
	errCode: string
): void {
	if (!parameterCheck("validateAContentGuideSource", source, dvbi.e_ContentGuideSource, errs, `${errCode}-a`)) return

	const CheckEndpoint = (elementName: string, suffix: number, MustEndWithSlash: boolean = false): void => {
		const ep = source.getAnyNs(elementName)
		if (!ep) return
		const epURL = ep.getAnyNs(dvbi.e_URI)
		if (epURL) {
			if (!MustEndWithSlash && !isHTTPURL(epURL.content))
				errs.addError(InvalidURL(epURL.content, ep, elementName.elementize(), `${errCode}-${suffix}a`, "A177r8 clause 5.5.7, table 20"))

			if (MustEndWithSlash && !isHTTPPathURL(epURL.content))
				errs.addError({
					type: WARNING,
					code: `${errCode}-${suffix}b`,
					message: `${epURL.content.quote()} should end with a slash '/' for ${elementName.elementize()}`,
					fragment: ep,
					key: "not URL path",
					clause: "A177r8 clause 5.5.7, table 20",
					description:
						"An endpoint is the scheme, authority and path syntax components of a URL, to which the client adds the path and query of its request, such as <GroupInfoEndpoint>categories?…, so the path ends with '/'.",
				})
			checkDocumentUrlLength(epURL.content.trim(), ep, elementName.elementize(), errs)
			const policy = ValidateAnySignaturePolicy(epURL, documentInfo, errs, `${errCode}-${suffix}c`)
			// the endpoint's server is checked against the policy even when the endpoint is not traversed into
			if (policy) checkConnection(epURL, epURL.content.trim(), policy, errs)
		}
		const ep_contentType = ep.attrAnyNsValueOr(dvbi.a_contentType)
		if (ep_contentType && ep_contentType != XMLdocumentType)
			errs.addError({
				type: WARNING,
				code: `${errCode}-${suffix}d`,
				message: `${dvbi.a_contentType.attribute(elementName).elementize()} should contain ${XMLdocumentType}`,
				fragment: ep,
				key: `invalid @${dvbi.a_contentType}`,
				clause: "A177r8 clause 5.5.7, table 20",
				description: "The @contentType attribute of an endpoint should be set to application/xml, denoting that the endpoint will provide an XML document.",
			})
	}
	loc = loc ? loc : source.parent ? source.parent.name.elementize() : "unknown"

	checkXMLLangs(dvbi.e_Name, loc, source, errs, `${errCode}-1`)
	checkXMLLangs(dvbi.e_ProviderName, loc, source, errs, `${errCode}-2`)

	source.forEachNamedChildElement(tva.e_RelatedMaterial, (RelatedMaterial) =>
		validateRelatedMaterial(refs, RelatedMaterial, loc, CONTENT_GUIDE_RM, documentInfo, errs, `${errCode}-3`)
	)
	checkSingleImageRelatedMaterial(source, loc, errs, `${errCode}-3-60`)

	// ContentGuideSourceType::ScheduleInfoEndpoint - should be a URL
	CheckEndpoint(dvbi.e_ScheduleInfoEndpoint, 14)

	// ContentGuideSourceType::ProgramInfoEndpoint - should be a URL
	CheckEndpoint(dvbi.e_ProgramInfoEndpoint, 16)

	// ContentGuideSourceType::GroupInfoEndpoint - should be a URL and should end with a /
	CheckEndpoint(dvbi.e_GroupInfoEndpoint, 18, SL_SchemaVersion(source.documentNamespace()) >= slVersions.r5)

	// ContentGuideSourceType::MoreEpisodesEndpoint - should be a URL
	CheckEndpoint(dvbi.e_MoreEpisodesEndpoint, 20)
}

/**
 * validate the language specified record any errors
 *
 * @param {XmlElement} node       the XML node whose @lang attribute should be checked
 * @param {string}     parentLang the language of the XML element which is the parent of node
 * @param {boolean}    isRequired report an error if @lang is not explicitly stated
 * @param {ErrorList}  errs       errors found in validaton
 * @param {string}     errCode    error number to use instead of local values
 * @returns {string | null} the @lang attribute of the node element of the parentLang if it does not exist of is not specified
 */
function GetLanguage(node: XmlElement | null, parentLang: string, isRequired: boolean, errs: ErrorList, errCode: string): string | null {
	if (!node) return parentLang
	if (!node.attrAnyNs(tva.a_lang) && isRequired) {
		errs.addError({
			code: errCode,
			message: `${tva.a_lang.attribute()} is required for ${node.name.quote()}`,
			key: keys.k_UnspecifiedLanguage,
			line: node.line,
			clause: "A177r8 clause 5.2.10",
			description: "If more than one language is provided for an element, each such element shall include the @xml:lang attribute.",
		})
		return parentLang
	}

	if (!node.attrAnyNs(tva.a_lang)) return parentLang

	const localLang = node.attrAnyNsValueOr(tva.a_lang)
	if (localLang) checkLanguage(localLang, node, errs, errCode)
	return localLang
}

/**
 * validate the SynopsisType elements
 *
 * @param {XmlElement} Element            the element whose children should be checked
 * @param {string}     ElementName        the name of the child element to be checked
 * @param {string[]}   permittedLengths   @length attributes that can be present
 * @param {string}     parentLanguage	    the xml:lang of the parent element
 * @param {ErrorList}  errs               errors found in validaton
 * @param {string}     errCode            error code prefix to be used in reports
 */
function ValidateSynopsisType(Element: XmlElement, ElementName: string, permittedLengths: string[], parentLanguage: string, errs: ErrorList, errCode: string) {
	// the descriptions of a Service or a TestService, which has the same type (issue #235)
	if (!parameterCheck("ValidateSynopsisType", Element, [dvbi.e_Service, dvbi.e_TestService], errs, `${errCode}-a`)) return

	const briefLangs = new Set<string>(),
		shortLangs = new Set<string>(),
		mediumLangs = new Set<string>(),
		longLangs = new Set<string>(),
		extendedLangs = new Set<string>()
	const ERROR_KEY = "synopsis"
	Element.forEachNamedChildElement(ElementName, (ste) => {
		const synopsisLang = GetLanguage(ste, parentLanguage, false, errs, `${errCode}-2`)
		const synopsisLength = ste.attrAnyNsValueOr(tva.a_length)

		if (synopsisLength) {
			const cleanSynopsisLength = unEntity(ste.content).length // replace ENTITY strings with a generic character
			if (permittedLengths.includes(synopsisLength)) {
				switch (synopsisLength) {
					case tva.SYNOPSIS_BRIEF_LABEL:
						if (cleanSynopsisLength > tva.SYNOPSIS_BRIEF_LENGTH)
							errs.addError({
								code: `${errCode}-10`,
								clause: "ETSI TS 102 822-3-1 clause 6.3.4",
								description: "TV-Anytime: a brief synopsis will not exceed 30 characters.",
								message: synopsisLengthError(ElementName, tva.SYNOPSIS_BRIEF_LABEL, tva.SYNOPSIS_BRIEF_LENGTH),
								fragment: ste,
								key: ERROR_KEY,
							})
						break
					case tva.SYNOPSIS_SHORT_LABEL:
						if (cleanSynopsisLength > tva.SYNOPSIS_SHORT_LENGTH)
							errs.addError({
								code: `${errCode}-11`,
								clause: "ETSI TS 102 822-3-1 clause 6.3.4",
								description: "TV-Anytime: a short synopsis will not exceed 90 characters.",
								message: synopsisLengthError(ElementName, tva.SYNOPSIS_SHORT_LABEL, tva.SYNOPSIS_SHORT_LENGTH),
								fragment: ste,
								key: ERROR_KEY,
							})
						break
					case tva.SYNOPSIS_MEDIUM_LABEL:
						if (cleanSynopsisLength > tva.SYNOPSIS_MEDIUM_LENGTH)
							errs.addError({
								code: `${errCode}-12`,
								// TV-Anytime allows 210 characters, but A177 sets 250 for a medium synopsis (issue #242)
								clause: "A177r8 clause 6.10.5.2, table 42",
								description: "A177: the length of a medium synopsis shall not exceed 250 characters.",
								message: synopsisLengthError(ElementName, tva.SYNOPSIS_MEDIUM_LABEL, tva.SYNOPSIS_MEDIUM_LENGTH),
								fragment: ste,
								key: ERROR_KEY,
							})
						break
					case tva.SYNOPSIS_LONG_LABEL:
						if (cleanSynopsisLength > tva.SYNOPSIS_LONG_LENGTH)
							errs.addError({
								code: `${errCode}-13`,
								clause: "ETSI TS 102 822-3-1 clause 6.3.4",
								description: "TV-Anytime: a long synopsis will not exceed 1 200 characters.",
								message: synopsisLengthError(ElementName, tva.SYNOPSIS_LONG_LABEL, tva.SYNOPSIS_LONG_LENGTH),
								fragment: ste,
								key: ERROR_KEY,
							})
						break
					case tva.SYNOPSIS_EXTENDED_LABEL:
						if (cleanSynopsisLength < tva.SYNOPSIS_EXTENDED_MIN_LENGTH)
							errs.addError({
								code: `${errCode}-14`,
								clause: "ETSI TS 102 822-3-1 clause 6.3.4",
								description: "TV-Anytime: an extended synopsis has a length in excess of 1 200 characters.",
								message: synopsisToShortError(ElementName, tva.SYNOPSIS_EXTENDED_LABEL, tva.SYNOPSIS_EXTENDED_MIN_LENGTH),
								fragment: ste,
								key: ERROR_KEY,
							})
						break
				}
			} else
				errs.addError({
					code: `${errCode}-15`,
					message: `${tva.a_length.attribute()}=${synopsisLength.quote()} is not permitted in ${ElementName.elementize()}`,
					fragment: ste,
					key: ERROR_KEY,
					clause: "ETSI TS 102 822-3-1 clause 6.3.4",
					description: "TV-Anytime: a synopsis is brief, short, medium, long or extended.",
				})
		}

		if (synopsisLang && synopsisLength)
			switch (synopsisLength) {
				case tva.SYNOPSIS_BRIEF_LABEL:
					if (DuplicatedValue(briefLangs, synopsisLang))
						errs.addError({
							code: `${errCode}-21`,
							message: singleLengthLangError(ElementName, synopsisLength, synopsisLang),
							fragment: ste,
							key: ERROR_KEY,
							clause: "A177r8 clause 5.5.2, table 15",
							description: "Multiple descriptions can be specified as long as they have different @xml:lang and @length values.",
						})
					break
				case tva.SYNOPSIS_SHORT_LABEL:
					if (DuplicatedValue(shortLangs, synopsisLang))
						errs.addError({
							code: `${errCode}-22`,
							message: singleLengthLangError(ElementName, synopsisLength, synopsisLang),
							fragment: ste,
							key: ERROR_KEY,
							clause: "A177r8 clause 5.5.2, table 15",
							description: "Multiple descriptions can be specified as long as they have different @xml:lang and @length values.",
						})
					break
				case tva.SYNOPSIS_MEDIUM_LABEL:
					if (DuplicatedValue(mediumLangs, synopsisLang))
						errs.addError({
							code: `${errCode}-23`,
							message: singleLengthLangError(ElementName, synopsisLength, synopsisLang),
							fragment: ste,
							key: ERROR_KEY,
							clause: "A177r8 clause 5.5.2, table 15",
							description: "Multiple descriptions can be specified as long as they have different @xml:lang and @length values.",
						})
					break
				case tva.SYNOPSIS_LONG_LABEL:
					if (DuplicatedValue(longLangs, synopsisLang))
						errs.addError({
							code: `${errCode}-24`,
							message: singleLengthLangError(ElementName, synopsisLength, synopsisLang),
							fragment: ste,
							key: ERROR_KEY,
							clause: "A177r8 clause 5.5.2, table 15",
							description: "Multiple descriptions can be specified as long as they have different @xml:lang and @length values.",
						})
					break
				case tva.SYNOPSIS_EXTENDED_LABEL:
					if (DuplicatedValue(extendedLangs, synopsisLang))
						errs.addError({
							code: `${errCode}-25`,
							message: singleLengthLangError(ElementName, synopsisLength, synopsisLang),
							fragment: ste,
							key: ERROR_KEY,
							clause: "A177r8 clause 5.5.2, table 15",
							description: "Multiple descriptions can be specified as long as they have different @xml:lang and @length values.",
						})
					break
			}
	})
}

function getContentGuideById(ServiceList: XmlElement | null, CGid: string | undefined): XmlElement | null {
	if (ServiceList == null || CGid == null) return null
	const CGsources = ServiceList.getAnyNs(dvbi.e_ContentGuideSourceList)
	let ret = null
	if (CGsources) {
		CGsources.forEachNamedChildElement(dvbi.e_ContentGuideSource, (cgs) => {
			if (cgs.attrAnyNsValueOr(dvbi.a_CGSID) == CGid) ret = cgs
		})
	}
	return ret
}

function getDefaultContentGuide(ServiceList: XmlElement): XmlElement | null {
	return ServiceList == null ? null : ServiceList.getAnyNs(dvbi.e_ContentGuideSource)
}

/**
 * validate a Service or TestService element
 *
 * @param {ServiceListReferences} refs  what the checker loads, and its rules that are not moved
 * @param {XmlElement} service                       the service or testservice element to check
 * @param {string}     thisServiceId                 the identifier of the service
 * @param {FoundDocumentItems} documentInfo
 *                     knownServices                 Service identifiers found and checked thus far
 *                     knownRegionIDs                regions identifiers from the RegionList
 *                     signaturePolicies             Signature Verification policies defined in this service list
 *                     declaredSubscriptionPackages  subscription packages that are declared in the service list
 *                     declaredAudioLanguages        language values declared in the <LanguageList> of the service list
 *                     ContentGuideSourceIDs         identifiers of content guide sources found in the service list
 * @param {ErrorList}  errs                          errors found in validaton
 */
export function validateService(refs: ServiceListReferences, service: XmlElement, thisServiceId: string, documentInfo: FoundDocumentItems, errs: ErrorList) {
	if (!parameterCheck("validateService", service, [dvbi.e_Service, dvbi.e_TestService], errs, "SL100")) return
	checkAttributes(service, [], [dvbi.a_dynamic, dvbi.a_version, dvbi.a_replayAvailable, tva.a_lang], dvbiEA.ServiceType, errs, "SL104")
	checkTopElementsAndCardinality(
		service,
		[
			{ name: dvbi.e_UniqueIdentifier },
			{ name: dvbi.e_ServiceInstance, minOccurs: 0, maxOccurs: Infinity },
			{ name: dvbi.e_TargetRegion, minOccurs: 0, maxOccurs: Infinity },
			{ name: dvbi.e_ServiceName, maxOccurs: Infinity },
			{ name: dvbi.e_ProviderName, maxOccurs: Infinity },
			{ name: dvbi.e_RelatedMaterial, minOccurs: 0, maxOccurs: Infinity },
			{ name: dvbi.e_ServiceGenre, minOccurs: 0, maxOccurs: Infinity },
			{ name: dvbi.e_ServiceType, minOccurs: 0 },
			{ name: dvbi.e_ServiceDescription, minOccurs: 0, maxOccurs: Infinity },
			{ name: dvbi.e_RecordingInfo, minOccurs: 0 },
			{ name: dvbi.e_ContentGuideSource, minOccurs: 0 }, // TODO it is a choice of ContentGuideSource or ContentGuideSourceRef. Fix this later
			{ name: dvbi.e_ContentGuideSourceRef, minOccurs: 0 },
			{ name: dvbi.e_ContentGuideServiceRef, minOccurs: 0 },
			{ name: dvbi.e_AdditionalServiceParameters, minOccurs: 0, maxOccurs: Infinity },
			{ name: dvbi.e_NVOD, minOccurs: 0 },
			{ name: dvbi.e_ProminenceList, minOccurs: 0 },
			{ name: dvbi.e_ParentalRating, minOccurs: 0 },
		],
		dvbiEC.ServiceType,
		false,
		errs,
		"SL105"
	)

	const Service_lang = service.attrAnyNsValueOr(tva.a_lang)
	if (Service_lang) checkLanguage(Service_lang, service, errs, "SL108")

	// check <UniqueIdentifier>
	const uID = service.getAnyNs(dvbi.e_UniqueIdentifier)
	if (uID) {
		thisServiceId = uID.content
		if (!validServiceIdentifier(thisServiceId))
			// a tag: URI is suitable, but any registered URI scheme that ensures global uniqueness may be used (A177r8 clause 5.2.2)
			errs.addError({
				type: WARNING,
				code: "SL110",
				message: `the service identifier ${thisServiceId.quote()} is not a tag: URI`,
				fragment: uID,
				key: keys.k_InvalidTag,
				description:
					'Service identifiers shall use a registered URI scheme that allows independent allocation and ensures global uniqueness. Suitable URI schemes include the "tag" URI scheme as defined in IETF RFC 4151.',
				clause: "A177r8 clause 5.2.2",
			})
		if (DuplicatedValue(documentInfo.knownServices, thisServiceId))
			errs.addError({
				code: "SL111",
				message: `${thisServiceId.quote()} is not unique`,
				key: "non unique id",
				fragment: uID,
				clause: "A177r8 clause 5.1.4",
				description: "A Service shall only be defined once in a Service List, but may be referenced multiple times with different logical channel numbers.",
			})
	}

	//check <ServiceInstance>
	service.forEachNamedChildElement(dvbi.e_ServiceInstance, (ServiceInstance) => validateServiceInstance(refs, ServiceInstance, thisServiceId, documentInfo, errs))

	//check <TargetRegion>
	const rBuf = new Set<string>()
	service.forEachNamedChildElement(dvbi.e_TargetRegion, (TargetRegion) => {
		const found = documentInfo.knownRegionIDs.find((r) => r.region == TargetRegion.content)
		if (found == undefined) errs.addError(UnspecifiedTargetRegion(TargetRegion.content, `service ${thisServiceId.quote()}`, "SL130", TargetRegion, "A177r8 clause 5.5.2, table 15"))
		else {
			if (!found.selectable)
				errs.addError({
					code: "SL132",
					message: `target region ${TargetRegion.content.quote()} for service ${thisServiceId.quote()} is not selectable`,
					fragment: TargetRegion,
					key: "unselectable target region",
					clause: "A177r8 clause 5.6.2.1",
					description:
						"When a region is only used to structure the region list, and no services or LCN tables are targeted at that region, then @selectable=false shall be specified for the region. A region that a service targets is selectable.",
				})
			found.used = true
		}
		if (DuplicatedValue(rBuf, TargetRegion.content)) {
			errs.addError({
				type: WARNING,
				code: "SL131",
				key: "duplicate value",
				message: `duplicate value ${TargetRegion.content.quote()} specified for ${dvbi.e_TargetRegion.elementize()}`,
				fragment: TargetRegion,
				clause: "A177r8 clause 5.5.2, table 15",
				description: "TargetRegion gives the region identifiers of the regions where the service is intended to be received: each is given once.",
			})
		}
	})

	//check <ServiceName>
	checkXMLLangs(dvbi.e_ServiceName, `service ${thisServiceId.quote()}`, service, errs, "SL140")

	//check <ProviderName>
	checkXMLLangs(dvbi.e_ProviderName, `service ${thisServiceId.quote()}`, service, errs, "SL141")

	//check <RelatedMaterial>
	// a market can require a service logo in the <Service> itself (issue #119)
	checkServiceLogoRequired(service, thisServiceId, errs)
	// and an out-of-service banner, a <ServiceType>, a content guide source and a <ServiceInstance> (#139)
	checkServiceRequirements(service, thisServiceId, errs)
	service.forEachNamedChildElement(tva.e_RelatedMaterial, (RelatedMaterial) =>
		validateRelatedMaterial(refs, RelatedMaterial, `service ${thisServiceId.quote()}`, SERVICE_RM, documentInfo, errs, "SL150")
	)
	checkSingleImageRelatedMaterial(service, `service ${thisServiceId.quote()}`, errs, "SL150-60")
	// @deviceType and the rule for several applications are from A177r8 (clause 5.2.3.1, #132)
	if (SL_SchemaVersion(service.documentNamespace()) >= slVersions.r8) checkLinkedApplications(service, `service ${thisServiceId.quote()}`, errs)
	//check <ServiceGenre>
	service.forEachNamedChildElement(dvbi.e_ServiceGenre, (ServiceGenre) => {
		checkAttributes(ServiceGenre, [tva.a_href], [tva.a_type], tvaEA.Genre, errs, "SL160")
		const Genre_type = ServiceGenre.attrAnyNsValueOr(tva.a_type)
		if (Genre_type && !tva.ALL_GENRE_TYPES.includes(Genre_type))
			errs.addError({
				code: "SL161",
				message: `service ${thisServiceId.quote()} has an invalid ${tva.a_type.attribute(dvbi.e_ServiceGenre)} type ${Genre_type.quote()}`,
				fragment: ServiceGenre,
				key: `invalid ${tva.a_type.attribute(dvbi.e_ServiceGenre)}`,
				clause: "A177r8 clause 5.5.2, table 15",
				description: "A ServiceGenre is a genre that characterizes the programming on the service, whose @type is one of those of TV-Anytime (main, secondary or other).",
			})

		const Genre_value = ServiceGenre.attrAnyNsValueOr(dvbi.a_href)
		if (Genre_value == dvbi.ONDEMAND_AVAILABLE || Genre_value == dvbi.ONDEMAND_UNAVAILABLE) {
			// the More Episodes available genre (A177r8 clause 6.11.13, table 77), profiled from Freeview Play. Since A177r3,
			// DVB-I signals the on demand playback of previously aired programmes with Service@replayAvailable (DVB Bug 2962)
			if (SL_SchemaVersion(service.documentNamespace()) >= slVersions.r3) {
				const replayAvailable = ["true", "1"].includes(service.attrAnyNsValueOr(dvbi.a_replayAvailable, "false")!.trim())
				const available = Genre_value == dvbi.ONDEMAND_AVAILABLE
				errs.addError({
					type: available == replayAvailable ? INFORMATION : WARNING,
					code: "SL163",
					message:
						available == replayAvailable
							? `${dvbi.e_ServiceGenre.elementize()} ${Genre_value.quote()} of service ${thisServiceId.quote()} is also signalled by ${dvbi.a_replayAvailable.attribute(service.name)}`
							: `${dvbi.e_ServiceGenre.elementize()} ${Genre_value.quote()} of service ${thisServiceId.quote()} does not agree with ${dvbi.a_replayAvailable.attribute(service.name)}${service.attrAnyNs(dvbi.a_replayAvailable) ? "" : " (false when it is not given)"}`,
					fragment: ServiceGenre,
					key: available == replayAvailable ? "more episodes genre" : "more episodes genre disagrees",
					clause: "A177r8 clause 5.5.2, table 15 and clause 6.11.13, table 77",
					description:
						"A ServiceGenre may indicate whether more on-demand episodes are available, from the MoreEpisodesAvailabilityCS of Freeview Play. DVB-I signals that the service provides on demand playback of one or more previously aired programs with @replayAvailable, which is false when it is not given.",
				})
			}
		} else if (Genre_value && !refs.allowedGenres.has(Genre_value))
			errs.addError({
				code: "SL162",
				message: `service ${thisServiceId.quote()} has an invalid ${dvbi.a_href.attribute(dvbi.e_ServiceGenre)} value ${Genre_value.quote()} (must be content genre)`,
				fragment: ServiceGenre,
				key: `invalid ${dvbi.a_href.attribute(dvbi.e_ServiceGenre)}`,
				clause: "A177r8 clause 5.5.2, table 15",
				description: "A genre that characterizes the programming on the service.",
			})
	})

	//check <ServiceType>
	const ServiceType = service.getAnyNs(dvbi.e_ServiceType)
	if (ServiceType) {
		const ServiceType_href = ServiceType.attrAnyNsValueOr(dvbi.a_href)
		if (ServiceType_href && !refs.allowedServiceTypes.has(ServiceType_href))
			errs.addError({
				code: "SL164",
				message: `service ${thisServiceId.quote()} has an invalid ${dvbi.e_ServiceType.elementize()} (${ServiceType_href})`,
				fragment: ServiceType,
				key: `invalid ${dvbi.a_href.attribute(dvbi.e_ServiceType)}`,
				clause: "A177r8 clause 5.5.2, table 15",
				description: "ServiceType identifies the representation of the service, selected from the values available in the ServiceTypeCS classification scheme (see clause D.4).",
			})
	}

	// a linear or on-demand service has at least one service instance (A177r8 clause 5.5.2, table 15, note 3, from DVB Bug
	// 3244, issue #235). A service without ServiceType contains linear television. The rule is in A177r8: a service of an
	// earlier revision without a service instance is a warning. A market that requires a service instance in every service
	// reports MKT012 instead, an error for every service type and revision
	const serviceType = ServiceType?.attrAnyNsValueOr(dvbi.a_href)?.trim() ?? dvbi.SERVICE_TYPE_LINEAR
	if (
		[dvbi.SERVICE_TYPE_LINEAR, dvbi.SERVICE_TYPE_LINEAR_RADIO, dvbi.SERVICE_TYPE_ONDEMAND, dvbi.SERVICE_TYPE_ONDEMAND_RADIO].includes(serviceType) &&
		!service.hasChild(dvbi.e_ServiceInstance) &&
		!marketRule("serviceInstanceRequired")
	)
		errs.addError({
			...(SL_SchemaVersion(service.documentNamespace()) >= slVersions.r8 ? {} : { type: WARNING }),
			code: "SL165",
			message: `${service.name.elementize()} ${thisServiceId.quote()} has no ${dvbi.e_ServiceInstance.elementize()}, but ${ServiceType ? `its ${dvbi.e_ServiceType.elementize()} is ${serviceType.split(":").pop()!.quote()}` : `it has no ${dvbi.e_ServiceType.elementize()}, so it contains linear television`}`,
			fragment: ServiceType ?? service,
			key: "no service instance",
			clause: "A177r8 clause 5.5.2, table 15",
			description:
				'If ServiceType depicts "linear" or "linear-radio" or "ondemand" or "ondemand-radio" then there shall be at least one service instance present. A service without ServiceType contains linear television. If ServiceType depicts "data", "mosaic" or "other" and there is a linked application signalled at the service level then it is permitted for there to be no service instances present.',
		})

	// check <ServiceDescription>
	ValidateSynopsisType(
		service,
		dvbi.e_ServiceDescription,
		[tva.SYNOPSIS_BRIEF_LABEL, tva.SYNOPSIS_SHORT_LABEL, tva.SYNOPSIS_MEDIUM_LABEL, tva.SYNOPSIS_LONG_LABEL, tva.SYNOPSIS_EXTENDED_LABEL],
		"***",
		errs,
		"SL170"
	)

	// check <RecordingInfo>
	const RecordingInfo = service.getAnyNs(dvbi.e_RecordingInfo)
	if (RecordingInfo) {
		const RI_href = RecordingInfo.attrAnyNsValueOr(dvbi.a_href)
		if (RI_href && !refs.RecordingInfoCSvalues.has(RI_href))
			errs.addError({
				code: "SL180",
				message: `invalid ${dvbi.e_RecordingInfo.elementize()} value ${RI_href.quote()} for service ${thisServiceId} all nodes in the CS are used`,
				fragment: RecordingInfo,
				key: `invalid ${dvbi.a_href.attribute(dvbi.e_RecordingInfo)}`,
				clause: "A177r8 clause 5.5.2, table 15",
				description: "The value for RecordingInfo should be taken from the RecordingInfoCS defined in clause D.3.",
			})
	}

	// check <ContentGuideSource>
	const sCG = service.getAnyNs(dvbi.e_ContentGuideSource)
	if (sCG) validateAContentGuideSource(refs, sCG, `${dvbi.e_ContentGuideSource.elementize()} in service ${thisServiceId}`, documentInfo, errs, "SL190")

	//check <ContentGuideSourceRef>
	const sCGref = service.getAnyNs(dvbi.e_ContentGuideSourceRef)
	if (sCGref && !documentInfo.ContentGuideSourceIDs.has(sCGref.content))
		errs.addError({
			code: "SL200",
			message: `content guide reference ${sCGref.content.quote()} for service ${thisServiceId.quote()} not specified`,
			fragment: sCGref,
			key: "unspecified content guide source",
			clause: "A177r8 clause 5.5.2, table 15",
			description: "ContentGuideSourceRef is the ID referencing a ContentGuideSource defined in the ContentGuideSourceList.",
		})

	if (refs.contentGuideCheck != undefined && currentRequest().traverse) {
		const myContentGuide = sCG ?? getContentGuideById(service.parent as XmlElement, sCGref?.content) ?? getDefaultContentGuide(service.parent as XmlElement)
		if (myContentGuide != null) {
			// this is the content guide source for the service
			const siEpURL = myContentGuide.getAnyNs(dvbi.e_ScheduleInfoEndpoint)?.getAnyNs(dvbi.e_URI)?.content
			const giEpURL = myContentGuide.getAnyNs(dvbi.e_GroupInfoEndpoint)?.getAnyNs(dvbi.e_URI)?.content
			const dpiEpURL = myContentGuide.getAnyNs(dvbi.e_ProgramInfoEndpoint)?.getAnyNs(dvbi.e_URI)?.content
			const meEpURL = myContentGuide.getAnyNs(dvbi.e_MoreEpisodesEndpoint)?.getAnyNs(dvbi.e_URI)?.content

			// the endpoints the content guide responses' references are built from (a copy is passed to each validation). The
			// other choices, such as traversal, are those of the whole validation (currentRequest())
			const cgOptions: CG_Validator_Options = {
				progInfo_ep: dpiEpURL,
				grpInfo_ep: giEpURL,
				mEpisodes_ep: meEpURL,
				// and the @contentType of each endpoint, which its responses are checked against (issue #172)
				scheduleInfo_type: myContentGuide.getAnyNs(dvbi.e_ScheduleInfoEndpoint)?.attrAnyNsValueOr(dvbi.a_contentType) ?? undefined,
				grpInfo_type: myContentGuide.getAnyNs(dvbi.e_GroupInfoEndpoint)?.attrAnyNsValueOr(dvbi.a_contentType) ?? undefined,
				progInfo_type: myContentGuide.getAnyNs(dvbi.e_ProgramInfoEndpoint)?.attrAnyNsValueOr(dvbi.a_contentType) ?? undefined,
				mEpisodes_type: myContentGuide.getAnyNs(dvbi.e_MoreEpisodesEndpoint)?.attrAnyNsValueOr(dvbi.a_contentType) ?? undefined,
			}

			const useRef = uID && uID.parent ? (uID.parent as XmlElement).getAnyNs(dvbi.e_ContentGuideServiceRef)?.content : null
			const serviceID = useRef || (uID ? uID.content : null)

			// check now/next via ScheduleInfoEndpoint
			if (siEpURL && serviceID) {
				const NowNextURL = withImageVariant(`${siEpURL}?sid=${serviceID}&now_next=true`)
				const cg_errors = nestedTraversal(errs, NowNextURL, CG_REQUEST_SCHEDULE_NOWNEXT, "Now/Next")
				if (cg_errors)
					refs.contentGuideCheck.validateContentGuide(
						myContentGuide.getAnyNs(dvbi.e_ScheduleInfoEndpoint)!.getAnyNs(dvbi.e_URI)!,
						NowNextURL,
						CG_REQUEST_SCHEDULE_NOWNEXT,
						cg_errors,
						{ ...cgOptions }
					)
			}

			// check timestamp filtered schedule via ScheduleInfoEndpoint
			if (siEpURL) {
				const today = Temporal.Now.plainDateISO()
				const start_of_today = Temporal.ZonedDateTime.from({ day: today.day, month: today.month, year: today.year, timeZone: "UTC" })

				// A177r8 - the programme guide should be available for 28 days before and 28 days after today.
				// a market can need fewer (or more): German service lists only need 7 days before and 7 days after today (issue #119, #139 DE-1)
				const { daysBefore, daysAfter } = currentMarket(SL_SchemaVersion(service.documentNamespace())).parameters.schedule
				// the events of all the windows give the coverage of each day of the service's schedule (issue #122). A
				// service with the same service ID and endpoint as an earlier one shares its coverage, as its windows are
				// only requested once
				const { coverage, first } = scheduleCoverage(currentValidation() ?? {}, siEpURL, serviceID ?? "", start_of_today.epochMilliseconds, daysBefore, daysAfter)
				coverage.usedBy(thisServiceId)
				for (let test_day = -daysBefore; test_day <= daysAfter; test_day++) {
					const start_of_day = start_of_today.add({ days: test_day })
					for (let start_hour = 0; start_hour < 24; start_hour += 6) {
						const start = start_of_day.add({ hours: start_hour })
						const end = start_of_day.add({ hours: start_hour + 6 })
						const start_sec = start.epochMilliseconds / 1000
						const end_sec = end.epochMilliseconds / 1000

						// inclusive=true also asks for the events that started before the window (A177r8 clause 6.5.2.2)
						const TimestampInterval = withImageVariant(`${siEpURL}?sid=${serviceID}&start=${start_sec}&end=${end_sec}&inclusive=true`)
						const cg_errors = nestedTraversal(errs, TimestampInterval, CG_REQUEST_SCHEDULE_TIME, `Timestamp filtered schedule: ${start}-${end}`)
						if (cg_errors)
							refs.contentGuideCheck.validateContentGuide(
								myContentGuide.getAnyNs(dvbi.e_ScheduleInfoEndpoint)!.getAnyNs(dvbi.e_URI)!,
								TimestampInterval,
								CG_REQUEST_SCHEDULE_TIME,
								cg_errors,
								{ ...cgOptions, scheduleWindow: first ? coverage.window(start.epochMilliseconds, end.epochMilliseconds) : undefined }
							)
					}
				}
				// once the windows have been validated (deferred work completes in the order it is registered). A schedule
				// shared by several services is reported once, for all of them
				if (serviceID && first) deferTask(async () => reportScheduleCoverage(coverage.evaluate(), errs))
			}
			// valudate boxset categories via GroupInfoEndpoint, either global or with service id specified
			if (giEpURL) {
				if (serviceID) {
					//						const BSCategoriesSvcURL = `${giEpURL}categories?sid=${serviceID}&page_size=all`
					const BSCategoriesSvcURL = withImageVariant(`${giEpURL}categories?sid=${serviceID}`)
					const cg_errors = nestedTraversal(errs, BSCategoriesSvcURL, CG_REQUEST_BS_CATEGORIES, `Boxset Categories for ${serviceID}`)
					if (cg_errors)
						refs.contentGuideCheck.validateContentGuide(
							myContentGuide.getAnyNs(dvbi.e_GroupInfoEndpoint)!.getAnyNs(dvbi.e_URI)!,
							BSCategoriesSvcURL,
							CG_REQUEST_BS_CATEGORIES,
							cg_errors,
							{ ...cgOptions }
						)
				}

				//					const BSCategoriesAllURL = `${giEpURL}categories&page_size=all`
				const BSCategoriesAllURL = withImageVariant(`${giEpURL}categories`)
				const cg_errors = nestedTraversal(errs, BSCategoriesAllURL, CG_REQUEST_BS_CATEGORIES, "Boxset Categories for all services")
				if (cg_errors)
					refs.contentGuideCheck.validateContentGuide(
						myContentGuide.getAnyNs(dvbi.e_GroupInfoEndpoint)!.getAnyNs(dvbi.e_URI)!,
						BSCategoriesAllURL,
						CG_REQUEST_BS_CATEGORIES,
						cg_errors,
						{ ...cgOptions }
					)
			}
		}
	}

	// check <AdditionalServiceParameters>
	service.forEachNamedChildElement(dvbi.e_AdditionalServiceParameters, (AdditionalParams) => CheckExtension(AdditionalParams, EXTENSION_LOCATION_SERVICE_ELEMENT, errs, "SL211"))

	// check <NVOD>
	const NVOD = service.getAnyNs(dvbi.e_NVOD)
	if (NVOD) {
		const NVOD_mode = NVOD.attrAnyNsValueOr(dvbi.a_mode)
		if (NVOD_mode && NVOD_mode == dvbi.NVOD_MODE_REFERENCE) {
			if (NVOD.attrAnyNs(dvbi.a_reference))
				errs.addError({
					code: "SL221",
					message: `${dvbi.a_reference.attribute()} is not permitted for ${dvbi.a_mode.attribute(dvbi.e_NVOD)}=${dvbi.NVOD_MODE_REFERENCE.quote()}`,
					fragment: NVOD,
					key: "unallowed attribute",
					clause: "A177r8 clause 5.5.26, table 37c",
					description: 'NVOD@reference applies only when @mode="timeshifted": it is the unique identifier of the reference service in the service list.',
				})
			if (NVOD.attrAnyNs(dvbi.a_offset))
				errs.addError({
					code: "SL222",
					message: `${dvbi.a_offset.attribute()} is not permitted for ${dvbi.a_mode.attribute(dvbi.e_NVOD)}=${dvbi.NVOD_MODE_REFERENCE.quote()}`,
					fragment: NVOD,
					key: "unallowed attribute",
					clause: "A177r8 clause 5.5.26, table 37c",
					description:
						'NVOD@offset applies only when @mode="timeshifted": it specifies the time difference of programs shown on the time-shifted service in relation to the reference service.',
				})
		}
		if (NVOD_mode && NVOD_mode == dvbi.NVOD_MODE_TIMESHIFTED) {
			checkAttributes(NVOD, [dvbi.a_mode, dvbi.a_reference], [dvbi.a_offset], dvbiEA.NVOD, errs, "SL223")

			const ServiceList = (service as XmlElement).parent

			const NVOD_reference = NVOD.attrAnyNsValueOr(dvbi.a_reference)
			if (NVOD_reference) {
				if (!isTAGURI(NVOD_reference)) {
					errs.addError({
						code: "SL224a",
						message: `${NVOD_reference.quote()} is not a TAG URI`,
						fragment: NVOD,
						key: "NVOD timeshift",
						clause: "A177r8 clause 5.5.26, table 37c",
						description: "NVOD@reference is the unique identifier of the reference service in the service list, and the unique identifier of a service is a TAG URI.",
					})
				}
				if (!isASCII(NVOD_reference)) {
					errs.addError({
						code: "SL224b",
						message: `${dvbi.a_reference.attribute(NVOD.name)} contains non-ASCII characters`,
						fragment: NVOD,
						key: "NVOD timeshift",
						clause: "A177r8 clause 5.5.26, table 37c",
						description:
							"NVOD@reference is the unique identifier of the reference service in the service list, and the unique identifier of a service is a TAG URI, which has only ASCII characters.",
					})
				}

				// check to see if there is a service whose <UniqueIdentifier> equals NVOD@reference and has a NVOD@mode==reference
				let s2 = 0,
					service2,
					referredService = null

				while (ServiceList && (service2 = (ServiceList as XmlElement).getAnyNs(dvbi.e_Service, ++s2)) != null && !referredService) {
					const ui = service2.getAnyNs(dvbi.e_UniqueIdentifier)
					if (ui?.content == NVOD_reference) {
						referredService = service2
					}
				}
				if (!referredService)
					errs.addError({
						code: "SL225a",
						message: `no service found with ${dvbi.e_UniqueIdentifier.elementize()}=${NVOD_reference.quote()}`,
						fragment: NVOD,
						key: "NVOD timeshift",
						clause: "A177r8 clause 5.5.26, table 37c",
						description: "NVOD@reference is the unique identifier of the reference service in the service list.",
					})
				else {
					const refNVOD = referredService.getAnyNs(dvbi.e_NVOD)
					if (!refNVOD)
						errs.addError({
							code: "SL225b",
							message: `service ${NVOD_reference} has no ${dvbi.e_NVOD.elementize()} information`,
							fragment: NVOD,
							key: "not NVOD",
							clause: "A177r8 clause 5.5.26, table 37c",
							description:
								"NVOD@reference is the unique identifier of the reference service of a time-shifted service, which is itself identified as an NVOD reference service by its NVOD element.",
						})
					else {
						const refNVOD_mode = refNVOD.attrAnyNsValueOr(dvbi.a_mode)
						if (refNVOD_mode && refNVOD_mode != dvbi.NVOD_MODE_REFERENCE)
							errs.addError({
								code: "SL225c",
								message: `service ${NVOD_reference} is not defined as an NVOD reference`,
								fragment: NVOD,
								key: "not NVOD",
								clause: "A177r8 clause 5.5.26, table 37c",
								description:
									"NVOD@reference is the unique identifier of the reference service of a time-shifted service, which is itself identified as an NVOD reference service by its NVOD@mode.",
							})
					}
				}
			}
		}
		const svcType = service.getAnyNs(dvbi.e_ServiceType)
		const svcType_href = svcType?.attrAnyNsValueOr(dvbi.a_href)
		if (svcType && svcType_href && !svcType_href.endsWith("linear") && !svcType_href.endsWith("linear-radio"))
			// this is a but of a hack, but sufficient to determine linear service type
			errs.addError({
				code: "SL227",
				message: `${dvbi.a_href.attribute(dvbi.e_ServiceType)} must be linear for NVOD reference or timeshifted services`,
				fragments: [NVOD, svcType],
				key: `invalid ${dvbi.e_ServiceType}`,
				clause: "A177r8 clause 5.5.26, table 37c",
			})
	}

	// check <Prominence>
	const ProminenceList = service.getAnyNs(dvbi.e_ProminenceList)
	if (ProminenceList) {
		const known: string[] = []
		ProminenceList.forEachNamedChildElement(dvbi.e_Prominence, (PE) => {
			// if @region is used, it must be in the RegionList
			const PE_region = PE.attrAnyNsValueOr(dvbi.a_region)
			if (PE_region) {
				const found = documentInfo.knownRegionIDs.find((r) => r.region == PE_region)
				if (found === undefined)
					errs.addError({
						code: "SL230",
						message: `regionID ${PE_region.quote()} not specified in ${dvbi.e_RegionList.elementize()}`,
						fragment: PE,
						key: keys.k_InvalidRegion,
						clause: "A177r8 clause 5.5.27, table 37e",
						description: "Prominence@region is the region identifier (@regionID as defined in clause 5.6.2.1) for the region where this prominence entry applies.",
					})
				else found.used = true
			}
			// if @country and @region are used, they must be per the region list

			const PE_country = PE.attrAnyNsValueOr(dvbi.a_country)
			if (PE_country && PE_region) {
				const found = documentInfo.knownRegionIDs.find((r) => r.region == PE_region)
				if (found !== undefined && HasProperty(found, "countries")) {
					if (found.countries.length) {
						if (found.countries.find((c) => c == PE_country) === undefined)
							errs.addError({
								code: "SL231",
								message: `regionID ${PE_region.quote()} not specified for country ${PE_country.quote()} in ${dvbi.e_RegionList.elementize()}`,
								fragment: PE,
								key: keys.k_InvalidRegion,
								clause: "A177r8 clause 5.5.27, table 37e",
								description: "Prominence@region is the region identifier for the region where this prominence entry applies, within the country given by Prominence@country.",
							})
						else found.used = true
					}
				}
			}
			// if @country is specified, it must be valid
			if (PE_country && !refs.knownCountries.isISO3166code(PE_country)) {
				errs.addError({
					code: "SL232",
					message: InvalidCountryCode(PE_country, null, `service ${thisServiceId.quote()}`),
					fragment: PE,
					key: keys.k_InvalidCountryCode,
					clause: "A177r8 clause 5.5.27, table 37e",
					description: "Prominence@country is the code for the country where this prominence entry applies.",
				})
			}
			// for exact match
			const PE_ranking = PE.attrAnyNsValueOr(dvbi.a_ranking)
			const hash1 = `c:${PE_country || "**"} re:${PE_region || "**"}  ra:${PE_ranking || "**"}`
			if (!known.includes(hash1)) known.push(hash1)
			else {
				const country = `${PE_country ? `country:${PE_country}` : ""}`,
					region = `${PE_region ? `region:${PE_region}` : ""}`,
					ranking = `${PE_ranking ? `ranking:${PE_ranking}` : ""}`
				errs.addError({
					code: "SL233",
					message: `duplicate ${dvbi.e_Prominence.elementize()} ${country.length || region.length || ranking.length ? "for" : ""} ${country} ${region} ${ranking}`,
					fragment: PE,
					key: `duplicate ${dvbi.e_Prominence}`,
					clause: "A177r8 clause 5.5.27, table 37e",
					description: "Each prominence entry gives the prominence of the service within a country or region, so the same entry is given once.",
				})
			}
			// for multiple @ranking in same country/region pair
			if (PE_ranking) {
				const hash2 = `c:${PE_country || "**"} re:${PE_region || "**"}`
				if (!known.includes(hash2)) known.push(hash2)
				else {
					const country = `${PE_country ? `country:${PE_country}` : ""}`,
						region = `${PE_region ? `region:${PE_region}` : ""}`
					errs.addError({
						code: "SL234",
						message: `multiple ${dvbi.a_ranking.attribute()} ${country.length || region.length ? "for" : ""} ${country} ${region}`,
						fragment: PE,
						key: `duplicate ${dvbi.e_Prominence}`,
						clause: "A177r8 clause 5.5.27, table 37e",
						description:
							"Prominence@ranking indicates the relative prominence to be attributed to the service within the specified country or region, so a country or region has one ranking.",
					})
				}
			}
		})
	}

	// check <ParentalRating>
	const ParentalRating = service.getAnyNs(dvbi.e_ParentalRating)
	if (ParentalRating) {
		const foundCountries = new Set<string>()
		let noCountrySpecified = false
		ParentalRating.forEachNamedChildElement(dvbi.e_MinimumAge, (MinimumAge) => {
			const MinimumAge_countryCodes = MinimumAge.attrAnyNsValueOr(dvbi.a_countryCodes)
			if (MinimumAge_countryCodes) {
				MinimumAge_countryCodes.toUpperCase()
					.split(",")
					.forEach((country) => {
						if (!refs.knownCountries.isISO3166code(country))
							errs.addError({
								code: "SL251",
								message: `invalid country code (${country}) specified`,
								key: keys.k_InvalidCountryCode,
								fragment: MinimumAge,
								clause: "A177r8 clause 5.5.28, table 37f",
								description:
									"The country or countries to which the associated minimum age rating applies may be defined, by specifying one or more ISO 3166 country codes as a comma-separated list.",
							})
						if (DuplicatedValue(foundCountries, country))
							errs.addError({
								code: "SL252",
								message: `duplicate country code (${country}) specified`,
								key: "duplicate country",
								fragment: MinimumAge,
								clause: "A177r8 clause 5.5.28, table 37f",
								description: `A maximum of one ${dvbi.e_MinimumAge} shall be defined per country`,
							})
					})
			} else {
				if (noCountrySpecified)
					errs.addError({
						code: "SL253",
						key: "duplicated country",
						fragment: MinimumAge,
						message: "a default minimum age is already specified for this service",
						clause: "A177r8 clause 5.5.28, table 37f",
						description:
							"When no country is defined, the minimum age rating shall apply irrespective of the country, so only one such rating is given. Different minimum age ratings may be defined for different countries.",
					})
				else noCountrySpecified = true
			}
		})
	}
}
