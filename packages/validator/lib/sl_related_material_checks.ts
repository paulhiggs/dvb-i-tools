/**
 * sl_related_material_checks.ts
 *
 *  DVB-I-tools
 *  Copyright (c) 2021-2026, Paul Higgs
 *  BSD-2-Clause license, see LICENSE.txt file
 *
 * The rules of the <RelatedMaterial> of a service list, a service, a service instance and a content guide source (A177r8
 * clauses 5.5.1, 5.5.2, 5.5.4 and 5.5.7), and of the applications they signal (clause 5.2.3): linked and service
 * applications, their device types and their XML AITs (issue #328, from sl_check.ts)
 */

import type { XmlElement } from "libxml2-wasm"

import { tva, tvaEA } from "dvb-i-common/internal/TVA_definitions.ts"
import { slVersions, dvbi, dvbiEC, validApplicationTypes } from "dvb-i-common/internal/DVB-I_definitions.ts"
import type { A177Revision } from "dvb-i-common/internal/revisions.ts"
import { AIT_ROLE_LINKED } from "./MHP_definitions.ts"
import ErrorList, { ERROR, WARNING, INFORMATION } from "./error_list.ts"
import type { ErrorDescriptionType } from "./error_list.ts"
import { DuplicatedValue } from "dvb-i-common/internal/utils.ts"
import { isASCII, isHTTPURL } from "dvb-i-common/internal/pattern_checks.ts"
import { checkValidLogos, serviceImageKind } from "./related_material_checks.ts"
import { sl_InvalidHrefValue, parameterCheck } from "./common_errors.ts"
import { checkAttributes, checkTopElementsAndCardinality } from "./schema_checks.ts"
import CheckAccessibilityAttributes from "./accessibility_attributes_checks.ts"
import { checkInControlReference } from "./market_checks.ts"
import { SL_SchemaVersion, isContentFinishedBanner, isOutScheduleHours } from "./sl_data_versions.ts"
import { validServiceControlApplication, validServiceUnavailableApplication } from "./sl_data_versions.ts"
import {
	validOutScheduleHours,
	validContentFinishedBanner,
	validServiceListLogo,
	validServiceListAgreementApp,
	validServiceLogo,
	validServiceBanner,
	validContentGuideSourceLogo,
} from "./sl_data_versions.ts"
import { checkReferencedResource } from "./resource_checks.ts"
import { FoundDocumentItems } from "./sl_check.ts"
import { SERVICE_LIST_RM, SERVICE_RM, SERVICE_INSTANCE_RM, CONTENT_GUIDE_RM } from "./sl_common.ts"
import type { ServiceListReferences } from "./sl_common.ts"

// initialise string formatting extensions
import {} from "dvb-i-common/internal/string_extensions.ts"

const isValidApplicationType = (type: string): boolean => validApplicationTypes.includes(type)

const RMErrorDescription = (code: string, elem: string, table: string | number): ErrorDescriptionType => ({
	code: code,
	description: `The application type indicated by the specified ${dvbi.a_href.attribute()} value is not permitted in a ${elem.elementize()}. Refer to the semantic defintiion of ${dvbi.e_RelatedMaterial.elementize()} in table ${table} of A177.`,
})

// a content finished image (HowRelatedCS term 1000.2) was added in A177r1: the HowRelatedCS of A177r0 does not have it
const CONTENT_FINISHED_R0_CLAUSE = "A177r0 clause 7.3.1"
const CONTENT_FINISHED_R0_DESCRIPTION = "The HowRelatedCS of A177r0 defines the terms 1000.1, 1001.1, 1001.2 and 1002.1. The content finished image (1000.2) was added in A177r1."

/**
 * the device types an application is for: the terms of MediaUri@deviceType, a list separated by commas (TV-Anytime 2027,
 * A177r8 second edition clause 5.2.3.1, #132). Spaces also separate terms here, so that a list the XSD refuses for its spaces
 * is not reported again as an unknown term
 *
 * @param {XmlElement} MediaUri  The <MediaUri> of the application
 * @returns {string[] | undefined} the terms, or undefined when there is no @deviceType, which is for any device
 */
const deviceTypesOf = (MediaUri: XmlElement): string[] | undefined =>
	MediaUri.attrAnyNsValueOr(tva.a_deviceType)
		?.split(/[\s,]+/)
		.map((term) => term.trim())
		.filter((term) => term.length > 0)

/**
 * checks the device types an application is for (MediaUri@deviceType, A177r8 second edition clause 5.2.3.1, #132): each
 * is a term of DeviceTypeCS (clause D.7) or of another scheme, and none is given twice
 *
 * @param {ServiceListReferences} refs  what the checker loads, and its rules that are not moved
 * @param {XmlElement} MediaUri  The <MediaUri> of the application
 * @param {ErrorList}  errs      The class where errors and warnings relating to the service list processing are stored
 */
function checkDeviceTypes(refs: ServiceListReferences, MediaUri: XmlElement, errs: ErrorList): void {
	const deviceTypes = deviceTypesOf(MediaUri)
	if (!deviceTypes) return
	const found = new Set<string>()
	deviceTypes.forEach((deviceType) => {
		if (DuplicatedValue(found, deviceType))
			errs.addError({
				code: "SA042",
				message: `${deviceType.quote()} is given more than once in ${tva.a_deviceType.attribute(tva.e_MediaUri)}`,
				fragment: MediaUri,
				key: "device type",
				clause: "A177r8 clause 5.2.3.1",
				description: "MediaUri@deviceType lists the device types, from the DeviceTypeCS, that the application is for: each is given once.",
			})
		else if (refs.allowedDeviceTypes.has(deviceType)) return
		else if (refs.allowedDeviceTypes.hasScheme(deviceType))
			errs.addError({
				code: "SA041",
				message: `${deviceType.quote()} in ${tva.a_deviceType.attribute(tva.e_MediaUri)} is not a term of ${dvbi.DEVICE_TYPE_CS.quote()}`,
				fragment: MediaUri,
				key: "device type",
				clause: "A177r8 clause D.7",
				description: "MediaUri@deviceType carries values from the urn:dvb:metadata:cs:DeviceTypeCS:2026 classification scheme, defined in clause D.7.",
			})
		else
			errs.addError({
				type: INFORMATION,
				code: "SA040",
				message: `third party device type ${deviceType.quote()} in ${tva.a_deviceType.attribute(tva.e_MediaUri)}`,
				fragment: MediaUri,
				key: "device type",
				clause: "A177r8 clause 5.2.3.1",
				description:
					"MediaUri@deviceType carries values from the urn:dvb:metadata:cs:DeviceTypeCS:2026 classification scheme. The DVB-I client shall ignore any signalled application when none of the values specified in MediaUri@deviceType correspond to the DVB-I client.",
			})
	})
}

/**
 * checks the linked applications of a service or a service instance (A177 clause 5.2.3.1, #132): for one MediaUri@contentType
 * and device type, at most one <RelatedMaterial> has an application of type 1.1 or 1.2. A <MediaUri> without @deviceType is for
 * any device, which is a value of its own. An XML AIT referred to by several of these applications is reported, as one <MediaUri>
 * can give all their device types
 *
 * @param {XmlElement} parent    The <Service> or <ServiceInstance> whose <RelatedMaterial> elements are checked
 * @param {string}     Location  The printable name of the parent, for error reporting
 * @param {ErrorList}  errs      The class where errors and warnings relating to the service list processing are stored
 */
export function checkLinkedApplications(parent: XmlElement, Location: string, errs: ErrorList): void {
	const ANY_DEVICE = "any device"
	const applications = new Map<string, XmlElement>(),
		aits = new Map<string, { MediaUri: XmlElement; deviceTypes: string }>()
	parent.forEachNamedChildElement(tva.e_RelatedMaterial, (RelatedMaterial) => {
		const href = RelatedMaterial.getAnyNs(tva.e_HowRelated)?.attrAnyNsValueOr(dvbi.a_href)
		if (href != dvbi.APP_IN_PARALLEL && href != dvbi.APP_IN_CONTROL) return
		const thisElement = new Set<string>()
		RelatedMaterial.forEachNamedChildElement(tva.e_MediaLocator, (MediaLocator) =>
			MediaLocator.forEachNamedChildElement(tva.e_MediaUri, (MediaUri) => {
				const contentType = MediaUri.attrAnyNsValueOr(tva.a_contentType) ?? "",
					deviceTypes = deviceTypesOf(MediaUri)
				;(deviceTypes ?? [ANY_DEVICE]).forEach((deviceType) => {
					const key = `${contentType}\n${deviceType}`
					if (thisElement.has(key)) return
					thisElement.add(key)
					const other = applications.get(key)
					if (other)
						errs.addError({
							code: "SA044",
							message: `more than one application of type 1.1 or 1.2 with ${tva.a_contentType.attribute()} ${contentType.quote()} for ${deviceType == ANY_DEVICE ? ANY_DEVICE : deviceType.quote()} in ${Location}`,
							fragments: [other, MediaUri],
							key: "duplicate application",
							clause: "A177r8 clause 5.2.3.1",
							description: `for a particular ${tva.a_contentType.attribute(tva.e_MediaUri)} and ${tva.a_deviceType.attribute(tva.e_MediaUri)} combination, there shall be at most one ${tva.e_RelatedMaterial.elementize()} element referencing an application with ${tva.a_href.attribute(tva.e_HowRelated)} set to either ${dvbi.APP_IN_PARALLEL.quote()} or ${dvbi.APP_IN_CONTROL.quote()}`,
						})
					else applications.set(key, MediaUri)
				})
				if (contentType != dvbi.XML_AIT_CONTENT_TYPE || !deviceTypes) return
				const url = `${href}\n${MediaUri.content.trim()}`,
					other = aits.get(url)
				if (!other) aits.set(url, { MediaUri, deviceTypes: deviceTypes.join(",") })
				else if (other.deviceTypes != deviceTypes.join(","))
					errs.addError({
						type: WARNING,
						code: "SA045",
						message: `the XML AIT ${MediaUri.content.trim().quote()} is referred to by more than one application for different device types in ${Location}, one ${tva.e_MediaUri.elementize()} can list all the device types in its ${tva.a_deviceType.attribute()}`,
						fragments: [other.MediaUri, MediaUri],
						key: "device type",
						clause: "A177r8 clause 5.2.3.1",
						description:
							"Multiple applications may be present with distinct combinations of MediaUri@contentType and MediaUri@deviceType values. All applications signalled within a single XML AIT are expected to be suitable for the same type of device.",
					})
			})
		)
	})
}

/**
 * verifies if the specified application is valid according to specification
 *
 * @param {ServiceListReferences} refs  what the checker loads, and its rules that are not moved
 * @param {XmlElement} MediaLocator  The <MediaLocator> subelement (a libxmls object tree) of the <RelatedMaterial> element
 * @param {string}     Location      The printable name used to indicate the location of the <RelatedMaterial> element being checked. used for error reporting
 * @param {string}     AppType       The type of application being checked, from HowRelated@href
 * @param {FoundDocumentItems} documentInfo
 *              signaturePolicies    Signature Verification policies defined in this service list
 * @param {ErrorList}  errs          The class where errors and warnings relating to the service list processing are stored
 */
function checkSignalledApplication(refs: ServiceListReferences, MediaLocator: XmlElement, Location: string, AppType: string, documentInfo: FoundDocumentItems, errs: ErrorList) {
	let hasMediaURI = false
	MediaLocator.forEachNamedChildElement(tva.e_MediaUri, (MediaUri) => {
		hasMediaURI = true
		const MediaUri_contentType = MediaUri.attrAnyNsValueOr(tva.a_contentType)
		if (MediaUri_contentType && !isValidApplicationType(MediaUri_contentType))
			errs.addError({
				code: "SA003",
				message: `${tva.a_contentType.attribute()} ${MediaUri_contentType.quote()} is not supported application type for ${tva.e_RelatedMaterial.elementize()}${tva.e_MediaLocator.elementize()} in ${Location}`,
				fragment: MediaUri,
				key: `invalid ${tva.a_contentType.attribute(tva.e_MediaUri)}`,
				clause: "A177r8 clause 5.2.3.1, table 7",
				description:
					"The MediaUri@contentType of an application describes the type of application being referenced, with one of the values of table 7: application/vnd.dvb.ait+xml for an XML AIT, or text/html or application/xhtml+xml for an HTML5 webpage.",
			})
		if (!isASCII(MediaUri.content))
			errs.addError({
				code: "SA014",
				message: `URL ${MediaUri.content.quote()} contains non-ASCII characters in ${MediaUri.name.elementize()}`,
				fragment: MediaUri,
				key: "invalid resource URL",
				clause: "IETF RFC 3986 section 2",
				description: "A URI is made of a limited set of ASCII characters: any other character is percent-encoded.",
			})
		if (!isHTTPURL(MediaUri.content))
			errs.addError({
				code: "SA004",
				message: `invalid URL ${MediaUri.content.quote()} specified for ${MediaUri.name.elementize()}`,
				fragment: MediaUri,
				key: "invalid resource URL",
				clause: "A177r8 clause 5.2.3.1, table 7",
			})
		if (AppType == dvbi.APP_SERVICE_PROVIDER && MediaUri_contentType && MediaUri_contentType != dvbi.XML_AIT_CONTENT_TYPE)
			errs.addError({
				code: "SA006",
				message: `invalid application type ${MediaUri_contentType.quote()} for Serivce Provider Application (only XMLAIT allowed)`,
				fragment: MediaUri,
				key: "invalid app type",
				clause: "A177r8 clause 5.2.3.1, table 7",
			})
		if (SL_SchemaVersion(MediaUri.documentNamespace()) >= slVersions.r8) checkDeviceTypes(refs, MediaUri, errs)
		checkReferencedResource(MediaUri, documentInfo, errs, { digest: "SA015", policy: "SA021" })
		checkInControlReference(MediaUri, AppType, errs)
		if (MediaUri_contentType == dvbi.XML_AIT_CONTENT_TYPE) refs.validateReferencedAit(MediaUri, AIT_ROLE_LINKED, errs, { linkedApplicationType: AppType })
	})
	if (!hasMediaURI)
		errs.addError({
			code: "SA005",
			message: `${tva.e_MediaUri.elementize()} not specified for application ${tva.e_MediaLocator.elementize()} in ${Location}`,
			fragment: MediaLocator,
			key: `no ${tva.e_MediaUri}`,
			clause: "A177r8 clause 5.2.3.1",
			description:
				"A RelatedMaterial element that signals an application shall contain a HowRelated element and a MediaUri element whose value contains a URI for the application.",
		})
}

/**
 * determines if the identifer provided refers to a valid application launching method signalled in a service
 *
 * @param {XmlElement} HowRelated     The service identifier
 * @param {number}    schemaVersion  The schema version of the XML document
 * @returns {boolean} true if this is a valid application launching method else false
 */
function validServiceApplication(HowRelated: XmlElement, schemaVersion: A177Revision): boolean {
	// return true if the HowRelated element has a valid CS value for Service Related Applications (A177 5.2.3)
	// urn:dvb:metadata:cs:LinkedApplicationCS:2019
	if (!HowRelated) return false
	const val = HowRelated.attrAnyNsValueOr(dvbi.a_href)
	return val ? validServiceControlApplication(val, schemaVersion) || validServiceUnavailableApplication(val) : false
}

/**
 * determines if the identifer provided refers to a valid application launching method signalled in a service instance
 *
 * @param {XmlElement} HowRelated     The service identifier
 * @param {number}    schemaVersion  The schema version of the XML document
 * @returns {boolean} true if this is a valid application launching method else false
 */
function validServiceInstanceApplication(HowRelated: XmlElement, schemaVersion: A177Revision): boolean {
	// return true if the HowRelated element has a valid CS value for Service Related Applications (A177 5.2.3)
	// urn:dvb:metadata:cs:LinkedApplicationCS:2019
	if (!HowRelated) return false
	const val = HowRelated.attrAnyNsValueOr(dvbi.a_href)
	return val ? validServiceControlApplication(val, schemaVersion) : false
}

/**
 * checks that each kind of image of an element (a logo, a banner, an out of service or a content finished image) is signalled
 * in a single RelatedMaterial element, with a MediaLocator for each of its images (A177r8 clauses 5.2.5.3, 5.2.6 and 5.2.7.3,
 * issue #78). A177r8 says "a single RelatedMaterial element", which is an error. Earlier revisions say "a RelatedMaterial
 * element", which is a warning
 *
 * @param {XmlElement} parent    the element with the <RelatedMaterial> elements: a <ServiceList>, <Service>, <ServiceInstance>
 *                               or <ContentGuideSource>
 * @param {string}     Location  the printable name of the parent, for the message
 * @param {ErrorList}  errs      where findings are reported
 * @param {string}     errCode   the error code
 */
export function checkSingleImageRelatedMaterial(parent: XmlElement, Location: string, errs: ErrorList, errCode: string): void {
	const first = new Map<string, XmlElement>()
	const fromA177r8 = SL_SchemaVersion(parent.documentNamespace()) >= slVersions.r8
	parent.forEachNamedChildElement(tva.e_RelatedMaterial, (RelatedMaterial) => {
		const href = RelatedMaterial.getAnyNs(tva.e_HowRelated)?.attrAnyNsValueOr(dvbi.a_href)
		const image = serviceImageKind(href)
		if (!href || !image) return
		const earlier = first.get(href)
		if (!earlier) {
			first.set(href, RelatedMaterial)
			return
		}
		errs.addError({
			type: fromA177r8 ? ERROR : WARNING,
			code: errCode,
			message: `the ${image.name} of ${Location} is signalled in more than one ${tva.e_RelatedMaterial.elementize()}: each of its images is a ${tva.e_MediaLocator.elementize()} of one ${tva.e_RelatedMaterial.elementize()}`,
			fragments: [earlier, RelatedMaterial],
			key: `repeated ${tva.e_RelatedMaterial}`,
			clause: image.clause,
			description: `Each kind of image (${image.name}) is signalled in a single RelatedMaterial element with its HowRelated@href, and multiple images of that kind each have a MediaLocator element in it.`,
		})
	})
}

/**
 * checks that a service list with an application for the renewal of user agreement (LinkedApplicationCS 4.3) or for the
 * withdrawal of user agreement or consent (4.2) also has the service list installation application (4.1) that they act on
 * (A177r8 clauses 5.2.3.6.2 to 5.2.3.6.4, issue #273). A renewal application is only run when the installation application
 * has given a renewurl, and both are launched with the installationtoken that it gives. A177 does not require them to be
 * signalled together, so this is a warning
 *
 * @param {XmlElement} ServiceList  the <ServiceList> element
 * @param {ErrorList}  errs         where findings are reported
 * @param {string}     errCode      the error code
 */
export function checkAgreementApplications(ServiceList: XmlElement, errs: ErrorList, errCode: string): void {
	const applications: { href: string; RelatedMaterial: XmlElement }[] = []
	ServiceList.forEachNamedChildElement(tva.e_RelatedMaterial, (RelatedMaterial) => {
		const HowRelated = RelatedMaterial.getAnyNs(tva.e_HowRelated)
		if (HowRelated && validServiceListAgreementApp(HowRelated)) applications.push({ href: HowRelated.attrAnyNsValueOr(dvbi.a_href)!, RelatedMaterial })
	})
	if (applications.some((app) => app.href == dvbi.APP_LIST_INSTALLATION)) return
	applications.forEach(({ href, RelatedMaterial }) => {
		const renewal = href == dvbi.APP_RENEW_AGREEMENT
		errs.addError({
			type: WARNING,
			code: errCode,
			message: `the application for ${renewal ? "renewal of user agreement" : "withdrawal of user agreement or consent"} (${href.quote()}) has no service list installation application (${dvbi.APP_LIST_INSTALLATION.quote()}) in the service list`,
			fragment: RelatedMaterial,
			key: "no installation application",
			clause: renewal ? "A177r8 clause 5.2.3.6.2" : "A177r8 clause 5.2.3.6.3",
			description:
				"The applications for renewal and for withdrawal of user agreement or consent act on the agreement or consent given to the service list installation application. A renewal application is run when the renewurl given by the installation application says so, and both are launched with the installationtoken that it gives (clause 5.2.3.6.4).",
		})
	})
}

/**
 * verifies if the specified RelatedMaterial element is valid according to specification (contents and location)
 *
 * @param {ServiceListReferences} refs  what the checker loads, and its rules that are not moved
 * @param {XmlElement} RelatedMaterial   The <RelatedMaterial> element (a libxmls object tree) to be checked
 * @param {string}     Location          The printable name used to indicate the location of the <RelatedMaterial> element being checked. used for error reporting
 * @param {string}     LocationType      The type of element containing the <RelatedMaterial> element. Different validation rules apply to different location types
 * @param {FoundDocumentItems} documentInfo
 *                  signaturePolicies    Signature Verification policies defined in this service list
 * @param {ErrorList}  errs              The class where errors and warnings relating to the service list processing are stored
 * @param {string}     errCode           The prefix to use for any errors found
 * @returns {string} an href value if valid, else ""
 */
export function validateRelatedMaterial(
	refs: ServiceListReferences,
	RelatedMaterial: XmlElement,
	Location: string,
	LocationType: string,
	documentInfo: FoundDocumentItems,
	errs: ErrorList,
	errCode: string
): string {
	if (!parameterCheck("validateRelatedMaterial", RelatedMaterial, dvbi.e_RelatedMaterial, errs, `${errCode}-a`)) return ""

	let rc = ""
	const documentNamespace = RelatedMaterial.documentNamespace()
	checkTopElementsAndCardinality(
		RelatedMaterial,
		[{ name: tva.e_HowRelated }, { name: tva.e_MediaLocator, maxOccurs: Infinity }, { name: tva.e_AccessibilityAttributes, minOccurs: 0 }],
		dvbiEC.RelatedMaterial,
		false,
		errs,
		`${errCode}-1`
	)

	let HowRelated: XmlElement | null = null
	const MediaLocators: XmlElement[] = [],
		AccessibilityAttributes: XmlElement[] = []
	RelatedMaterial.forEachChildElement((child) => {
		switch (child.name) {
			case tva.e_HowRelated:
				HowRelated = child
				break
			case tva.e_MediaLocator:
				MediaLocators.push(child)
				break
			case tva.e_AccessibilityAttributes:
				AccessibilityAttributes.push(child)
				break
		}
	})

	if (!HowRelated) {
		errs.addError({
			code: `${errCode}-2`,
			message: `${tva.e_HowRelated.elementize()} not specified for ${tva.e_RelatedMaterial.elementize()} in ${Location}`,
			line: RelatedMaterial.line,
			key: `no ${tva.e_HowRelated}`,
			clause: "A177r8 clause 6.10.13, table 59",
			description:
				"HowRelated is mandatory in a RelatedMaterial element, and describes the type of related material with an item from the HowRelatedCS vocabulary in its @href attribute.",
		})
		return rc
	}

	checkAttributes(HowRelated, [dvbi.a_href], [], tvaEA.HowRelated, errs, `${errCode}-5`)

	const HowRelated_href = (HowRelated as XmlElement).attrAnyNsValueOr(dvbi.a_href)
	if (HowRelated_href) {
		switch (LocationType) {
			case SERVICE_LIST_RM:
				if (validServiceListLogo(HowRelated)) {
					rc = HowRelated_href
					checkValidLogos(RelatedMaterial, Location, documentInfo, errs, `${errCode}-10`, "serviceListLogo")
				} else if (validServiceListAgreementApp(HowRelated)) {
					rc = HowRelated_href
					MediaLocators.forEach((locator) => checkSignalledApplication(refs, locator, Location, rc, documentInfo, errs))
				} else {
					errs.addError(sl_InvalidHrefValue(HowRelated_href, HowRelated, tva.e_RelatedMaterial.elementize(), Location, `${errCode}-11`, "A177r8 clause 5.5.1, table 14"))
					errs.errorDescription(RMErrorDescription(`${errCode}-11`, dvbi.e_ServiceList, 14))
				}
				break

			case SERVICE_RM:
				if (isContentFinishedBanner(HowRelated) && SL_SchemaVersion(documentNamespace) == slVersions.r0)
					errs.addError({
						code: `${errCode}-21`,
						message: `${HowRelated_href.quote()} not permitted for ${documentNamespace.quote()} in ${Location}`,
						key: "invalid CS value",
						fragment: HowRelated,
						clause: CONTENT_FINISHED_R0_CLAUSE,
						description: CONTENT_FINISHED_R0_DESCRIPTION,
					})
				else if (validOutScheduleHours(HowRelated) || validContentFinishedBanner(HowRelated) || validServiceLogo(HowRelated) || validServiceBanner(HowRelated)) {
					rc = HowRelated_href
					checkValidLogos(RelatedMaterial, Location, documentInfo, errs, `${errCode}-22`, validServiceLogo(HowRelated) ? "serviceLogo" : undefined)
				} else if (validServiceApplication(HowRelated, SL_SchemaVersion(documentNamespace))) {
					rc = HowRelated_href
					MediaLocators.forEach((locator) => checkSignalledApplication(refs, locator, Location, rc, documentInfo, errs))
				} else {
					errs.addError(sl_InvalidHrefValue(HowRelated_href, HowRelated, tva.e_RelatedMaterial.elementize(), Location, `${errCode}-24`, "A177r8 clause 5.5.2, table 15"))
					errs.errorDescription(RMErrorDescription(`${errCode}-24`, dvbi.e_Service, 15))
				}
				break

			case SERVICE_INSTANCE_RM:
				if (isContentFinishedBanner(HowRelated) && SL_SchemaVersion(documentNamespace) == slVersions.r0)
					errs.addError({
						code: `${errCode}-31`,
						message: `${HowRelated_href.quote()} not permitted for ${documentNamespace.quote()} in ${Location}`,
						key: "invalid CS value",
						fragment: HowRelated,
						clause: CONTENT_FINISHED_R0_CLAUSE,
						description: CONTENT_FINISHED_R0_DESCRIPTION,
					})
				else if (validContentFinishedBanner(HowRelated) || validServiceLogo(HowRelated)) {
					rc = HowRelated_href
					checkValidLogos(RelatedMaterial, Location, documentInfo, errs, `${errCode}-32`, validServiceLogo(HowRelated) ? "serviceLogo" : undefined)
				} else if (isOutScheduleHours(HowRelated) && SL_SchemaVersion(documentNamespace) >= slVersions.r6)
					errs.addError({
						code: `${errCode}-35`,
						message: "Out of Service Banner is not permitted in a Service Instance from A177r6",
						key: "misplaced image type",
						fragment: HowRelated,
						clause: "A177r8 clause 5.5.4, table 16",
						description: `Out of Service banner is not permitted in the ${tva.e_RelatedMaterial.elementize()} element of a ${dvbi.e_ServiceInstance.elementize()}`,
					})
				else if (validServiceBanner(HowRelated))
					errs.addError({
						code: `${errCode}-33`,
						message: "Service Banner is not permitted in a Service Instance",
						key: "misplaced image type",
						fragment: HowRelated,
						clause: "A177r8 clause 5.5.4, table 16",
						description: `Service banner is not permitted in the ${tva.e_RelatedMaterial.elementize()} element of a ${dvbi.e_ServiceInstance.elementize()}`,
					})
				else if (validServiceInstanceApplication(HowRelated, SL_SchemaVersion(documentNamespace))) {
					rc = HowRelated_href
					MediaLocators.forEach((locator) => checkSignalledApplication(refs, locator, Location, rc, documentInfo, errs))
				} else {
					errs.addError(sl_InvalidHrefValue(HowRelated_href, HowRelated, tva.e_RelatedMaterial.elementize(), Location, `${errCode}-34`, "A177r8 clause 5.5.4, table 16"))
					errs.errorDescription(RMErrorDescription(`${errCode}-34`, dvbi.e_ServiceInstance, 16))
				}
				break

			case CONTENT_GUIDE_RM:
				if (validContentGuideSourceLogo(HowRelated)) {
					rc = HowRelated_href
					checkValidLogos(RelatedMaterial, Location, documentInfo, errs, `${errCode}-41`, "contentGuideSourceLogo")
				} else {
					errs.addError(sl_InvalidHrefValue(HowRelated_href, HowRelated, tva.e_RelatedMaterial.elementize(), Location, `${errCode}-42`, "A177r8 clause 5.5.7, table 20"))
					errs.errorDescription(RMErrorDescription(`${errCode}-42`, dvbi.e_ContentGuideSource, 20))
				}
				break
		}
	}

	AccessibilityAttributes.forEach((aa) => {
		CheckAccessibilityAttributes(
			aa,
			{
				AccessibilityPurposeCS: refs.accessibilityPurposes,
				VideoCodecCS: refs.allowedVideoSchemes,
				AudioCodecCS: refs.allowedAudioSchemes,
				SubtitleCarriageCS: refs.subtitleCarriages,
				SubtitleCodingFormatCS: refs.subtitleCodings,
				SubtitlePurposeTypeCS: refs.subtitlePurposes,
				AudioPresentationCS: refs.audioPresentations,
				KnownLanguages: refs.knownLanguages,
			},
			errs,
			`${errCode}-51`
		)
	})
	return rc
}

/**
 * check if the node provided contains an RelatedMaterial element for a signalled application
 *
 * @param {XmlElement} node      The XML tree node (either a <Service>, <TestService> or a <ServiceInstance>) to be checked
 * @returns {boolean} true if the node contains a <RelatedMaterial> element which signals an application else false
 */
export function hasSignalledApplication(node: XmlElement): boolean {
	if (!node) return false
	const schemaVersion = SL_SchemaVersion(node.documentNamespace())
	let found = false
	node.forEachNamedChildElement(tva.e_RelatedMaterial, (elem) => {
		const hr = elem.getAnyNs(tva.e_HowRelated)
		if (!found && hr && validServiceApplication(hr, schemaVersion)) found = true
	})
	return found
}

/**
 * Determine if the specified node includes a RelatedMaterial element with the provided application type and format
 * @param {XmlElement} node         The elements whose <RelatedMaterial> elements are to be checked
 * @param {string}     href         The type of application to look for
 * @param {string}     contentType  The format of the application to look for
 * @returns {boolean} true if the node contains an application with the indicated type, otherwise false
 */
export function hasServiceApplication(node: XmlElement, href: string, contentType: string): boolean {
	let rc = false
	let rm = 0,
		RelatedMaterial
	while (!rc && (RelatedMaterial = node.getAnyNs(tva.e_RelatedMaterial, ++rm)) != null) {
		const HowRelated = RelatedMaterial.getAnyNs(tva.e_HowRelated)
		if (HowRelated && HowRelated.attrAnyNsValueOr(tva.a_href) == href) {
			let ml = 0,
				MediaLocator
			while (!rc && (MediaLocator = RelatedMaterial.getAnyNs(tva.e_MediaLocator, ++ml)) != null) {
				const MediaUri = MediaLocator.getAnyNs(tva.e_MediaUri)
				if (MediaUri && MediaUri.attrAnyNsValueOr(tva.a_contentType) == contentType) rc = true
			}
		}
	}
	return rc
}
