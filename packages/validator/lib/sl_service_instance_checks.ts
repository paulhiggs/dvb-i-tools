/**
 * sl_service_instance_checks.ts
 *
 *  DVB-I-tools
 *  Copyright (c) 2021-2026, Paul Higgs
 *  BSD-2-Clause license, see LICENSE.txt file
 *
 * The rules of a <ServiceInstance> of a service list (A177r8 clause 5.5.4, tables 16 and 17): its content attributes,
 * content protection, availability, subscription packages, and the delivery parameters of each source (DVB-T, DVB-S, DVB-C,
 * DVB-DASH, IP multicast, other delivery and the extensions). Issue #328, from sl_check.ts
 */

import type { XmlElement } from "libxml2-wasm"

import { tva } from "dvb-i-common/internal/TVA_definitions.ts"
import { sats } from "dvb-i-common/internal/DVB_definitions.ts"
import { slVersions, dvbi, dvbiEC, dvbiEA } from "dvb-i-common/internal/DVB-I_definitions.ts"
import ErrorList, { WARNING, APPLICATION } from "./error_list.ts"
import { nestedTraversal, PLAYLIST_TYPE } from "./traversal.ts"
import type { ReportedErrorType } from "./error_list.ts"
import { DuplicatedValue, HexOrDecValue } from "dvb-i-common/internal/utils.ts"
import { isHTTPURL, isRTSPURL, isUUIDformat, isDomainName } from "dvb-i-common/internal/pattern_checks.ts"
import { InvalidURL, DeprecatedElement, keys, InvalidCountryCode, CStermUsage, parameterCheck } from "./common_errors.ts"
import { mlLanguage, checkLanguage, checkXMLLangs } from "./multilingual_element.ts"
import { checkAttributes, checkTopElementsAndCardinality } from "./schema_checks.ts"
import CheckAccessibilityAttributes from "./accessibility_attributes_checks.ts"
import { DASH_IF_Content_Protection_List, UUID_type, CA_SYSTEM_ID_REGISTRY, KnownDRMScheme, KnownCASystemID } from "./identifiers.ts"
import { checkDirectTuning, checkDisplayNameRequired, checkIcecastContentType, checkOriginalNetworkId, checkTerrestrialBroadcastOnly } from "./market_checks.ts"
import { SL_SchemaVersion, SL_SchemaSpecVersion } from "./sl_data_versions.ts"
import { validServiceInstanceControlApplication, validDASHcontentType } from "./sl_data_versions.ts"
import { ValidateCMCDinDASH } from "./CMCDv2.ts"
import { CheckExtension, EXTENSION_LOCATION_DASH_INSTANCE, EXTENSION_LOCATION_OTHER_DELIVERY } from "./extension_check.ts"
import { checkReferencedResource } from "./resource_checks.ts"
import { currentFetchPolicy, currentRequest, currentValidation, deferRetrieval } from "./safe_fetch.ts"
import { checkManifestRatings, retrieveManifestRatings } from "./manifest_ratings.ts"
import { FoundDocumentItems } from "./sl_check.ts"
import { checkLinkedApplications, checkSingleImageRelatedMaterial, validateRelatedMaterial, hasSignalledApplication, hasServiceApplication } from "./sl_related_material_checks.ts"
import { localizedSubscriptionPackage, SERVICE_INSTANCE_RM } from "./sl_common.ts"
import type { ServiceListReferences } from "./sl_common.ts"

// initialise string formatting extensions
import {} from "dvb-i-common/internal/string_extensions.ts"

/**
 * Construct an error message for missing <xxxDeliveryParameters>
 *
 * @param {string}     source     The missing source type
 * @param {string}     serviceId  The serviceId whose instance is missing delivery parameters
 * @param {XmlElement} element    The <SourceType> element for which delivery parameters are not specified
 * @param {string}     errCode    The error code to be reported
 */
const NoDeliveryParams = (source: string, serviceId: string, element: XmlElement, errCode: string): ReportedErrorType => ({
	code: errCode,
	clause: "A177r8 clause 5.5.4, table 17",
	description: "The delivery parameters required for each SourceType of a service instance.",
	message: `${source} delivery parameters not specified for service instance in service ${serviceId.quote()}`,
	fragment: element,
	key: "no delivery params",
})

// HDR DMI terms are in the 2.3 series
const isHDRDMISystem = (CSterm: string): boolean => CSterm.substring(CSterm.lastIndexOf(":") + 1).startsWith("2.3.")

const ZuluIfNeeded = (dt: string): string => (dt.endsWith("Z") || dt.lastIndexOf("+") > 12 || dt.lastIndexOf("-") > 12 ? dt : `${dt}Z`)

const unzone = (time: string): string => (time.includes("Z") ? time.substring(0, time.indexOf("Z")) : time)

const checkElement = (element: XmlElement | null, elementName: string, allowed: string[], modulation: string, key: string, errs: ErrorList, errCode: string): void => {
	if (element && !allowed.includes(element.content))
		errs.addError({
			code: errCode,
			key: key,
			message: `${elementName}=${element.content.quote()} is not permitted for ${modulation} modulation system`,
			fragment: element,
			clause: "A177r8 clause 5.5.18.2, table 28",
			description: "Table 28 gives the values of the DVB-S delivery parameters that apply to each modulation system (DVB-S, DVB-S2 and DVB-S2X).",
		})
}

const DisallowedElement = (element: XmlElement, childElementName: string, modulation: string, key: string, errs: ErrorList, suffix: string = "-0"): void => {
	if (element.hasChild(childElementName))
		errs.addError({
			code: `SI204${suffix}`,
			key: key,
			message: `${childElementName.elementize()} is not permitted for ${dvbi.e_ModulationSystem}=${modulation.quote()}`,
			fragment: element.getAnyNs(childElementName) as XmlElement,
			clause: "A177r8 clause 5.5.18.2, table 28",
			description: "Table 28 gives the DVB-S delivery parameters that apply to each modulation system: some are only used for DVB-S2X, and are not used for DVB-S and DVB-S2.",
		})
}

/**
 * Check is any media specific delivery parameters are specified on the service instance
 *
 * @param {XmlElement} instance  the service instance to check
 * @returns {Boolean} true if at least one media delivery system is specified on the instance
 */
const deliveryParameters = (instance: XmlElement): XmlElement | null =>
	instance.getAnyNs(dvbi.e_DVBTDeliveryParameters) ||
	instance.getAnyNs(dvbi.e_DVBSDeliveryParameters) ||
	instance.getAnyNs(dvbi.e_DVBCDeliveryParameters) ||
	instance.getAnyNs(dvbi.e_DASHDeliveryParameters) ||
	instance.getAnyNs(dvbi.e_SATIPDeliveryParameters) ||
	instance.getAnyNs(dvbi.e_MulticastTSDeliveryParameters) ||
	instance.getAnyNs(dvbi.e_RTSPDeliveryParameters) ||
	instance.getAnyNs(dvbi.e_IdentifierBasedDeliveryParameters) ||
	instance.getAnyNs(dvbi.e_OtherDeliveryParameters)

/**
 * the first linked application of a type signalled in the <RelatedMaterial> elements of a service or service instance
 *
 * @param {XmlElement} node  the service or service instance
 * @param {string}     href  the HowRelated@href of the application
 * @returns {XmlElement | null} the <RelatedMaterial> element of the application, if there is one
 */
const linkedApplication = (node: XmlElement | null, href: string): XmlElement | null => {
	let found: XmlElement | null = null
	node?.forEachNamedChildElement(dvbi.e_RelatedMaterial, (RelatedMaterial) => {
		if (!found && RelatedMaterial.getAnyNs(tva.e_HowRelated)?.attrAnyNsValueOr(tva.a_href) == href) found = RelatedMaterial
	})
	return found
}

/**
 * Verify the MulticastTSDeliveryParameters
 *
 * @param {XmlElement} params  the MulticastTSDeliveryParameters element
 * @param {ErrorList} errs  errors found in validaton
 * @param {string} errCode  error code prefix to be used in reports
 */
const checkMulticastDeliveryParams = (params: XmlElement, errs: ErrorList, errCode: string): void => {
	const IPMulticastAddress = params.getAnyNs(dvbi.e_IPMulticastAddress)
	if (IPMulticastAddress) {
		const CNAME = IPMulticastAddress.getAnyNs(dvbi.e_CNAME)
		if (CNAME && !isDomainName(CNAME.content))
			errs.addError({
				code: `${errCode}-1`,
				message: `${dvbi.e_IPMulticastAddress.elementize()}${dvbi.e_CNAME.elementize()} is not a valid domain name for use as a CNAME`,
				fragment: CNAME,
				key: "invalid CNAME",
				clause: "A177r8 clause 5.5.18.5, table 31",
			})
	}
}

/**
 * Verify the IdentifierBasedDeliveryParameters
 *
 * @param {XmlElement} params  the IdentifierBasedDeliveryParameters element
 * @param {ErrorList} errs  errors found in validaton
 * @param {string} errCode  error code prefix to be used in reports
 */
const checkIdDelivery = (params: XmlElement, errs: ErrorList, errCode: string): void => {
	if (params.content.startsWith(dvbi.ICECAST_V1_IDENTIFIER)) {
		const IcecastURL = params.content.substring(dvbi.ICECAST_V1_IDENTIFIER.length + 1)

		if (!isHTTPURL(IcecastURL))
			errs.addError({
				code: `${errCode}a`,
				message: "The <service_url> specified is not a valid HTTP URL",
				fragment: params,
				key: keys.k_Icecast,
				clause: "A177r8 annex K.2.1",
				description: "service_url contains the percent-encoded URL of the service endpoint",
			})
	}
}

/**
 * validate a ServiceInstance element
 *
 * @param {ServiceListReferences} refs  what the checker loads, and its rules that are not moved
 * @param {XmlElement} ServiceInstance               the service instance element to check
 * @param {string}     thisServiceId                 the identifier of the service
 * @param {FoundDocumentItems} documentInfo
 *                     declaredSubscriptionPackages  subscription packages that are declared in the service list
 *                     declaredAudioLanguages        audio langiages defined as being used in the service list
 * @param {ErrorList}  errs                          errors found in validaton
 */
export function validateServiceInstance(refs: ServiceListReferences, ServiceInstance: XmlElement, thisServiceId: string, documentInfo: FoundDocumentItems, errs: ErrorList) {
	if (!parameterCheck("validateServiceInstance", ServiceInstance, dvbi.e_ServiceInstance, errs, "SI000a")) return

	const documentNamespace = ServiceInstance.documentNamespace()

	checkAttributes(ServiceInstance, [], [dvbi.a_priority, dvbi.a_id, tva.a_lang], dvbiEA.ServiceInstanceType, errs, "SI005")
	// a market can require a <DisplayName> (#139)
	checkDisplayNameRequired(ServiceInstance, thisServiceId, errs)
	checkTopElementsAndCardinality(
		ServiceInstance,
		[
			{ name: dvbi.e_DisplayName, minOccurs: 0, maxOccurs: Infinity },
			{ name: dvbi.e_RelatedMaterial, minOccurs: 0, maxOccurs: Infinity },
			{ name: dvbi.e_ContentProtection, minOccurs: 0, maxOccurs: Infinity },
			{ name: dvbi.e_ContentAttributes, minOccurs: 0 },
			{ name: dvbi.e_Availability, minOccurs: 0 },
			{ name: dvbi.e_SubscriptionPackage, minOccurs: 0, maxOccurs: Infinity },
			{ name: dvbi.e_FTAContentManagement, minOccurs: 0 },
			{ name: dvbi.e_SourceType, minOccurs: 0 },
			SL_SchemaVersion(documentNamespace) >= slVersions.r3 ? { name: dvbi.e_AltServiceName, minOccurs: 0, maxOccurs: Infinity } : {},
			{ name: dvbi.e_DVBTDeliveryParameters, minOccurs: 0 }, // TODO: these are wrapped in an xsd:choice that is currently not implemented
			{ name: dvbi.e_DVBSDeliveryParameters, minOccurs: 0 },
			{ name: dvbi.e_DVBCDeliveryParameters, minOccurs: 0 },
			{ name: dvbi.e_RTSPDeliveryParameters, minOccurs: 0 },
			{ name: dvbi.e_MulticastTSDeliveryParameters, minOccurs: 0 },
			{ name: dvbi.e_DASHDeliveryParameters, minOccurs: 0 },
			{ name: dvbi.e_OtherDeliveryParameters, minOccurs: 0 },
			SL_SchemaVersion(documentNamespace) >= slVersions.r6 ? { name: dvbi.e_IdentifierBasedDeliveryParameters, minOccurs: 0 } : {},
			{ name: dvbi.e_SATIPDeliveryParameters, minOccurs: 0, maxOccurs: Infinity },
		],
		dvbiEC.ServiceInstanceType,
		false,
		errs,
		"SI006"
	)

	//<ServiceInstance@priority>
	if (SL_SchemaVersion(documentNamespace) <= slVersions.r4) {
		const ServiceInstance_prior = ServiceInstance.attrAnyNs(dvbi.a_priority)
		if (ServiceInstance_prior && parseInt(ServiceInstance_prior.value) < 0)
			errs.addError({
				code: "SI011",
				message: `${dvbi.a_priority.attribute(dvbi.e_ServiceInstance)} should not be negative`,
				line: ServiceInstance_prior.line,
				key: `negative ${dvbi.a_priority.attribute()}`,
				clause: "A177r8 clause 5.5.4, table 16",
				description:
					"ServiceInstance@priority gives the priority of this service instance relative to the other service instances of the service. Lower values of this attribute indicate a higher priority.",
			})
	}

	//<ServiceInstance@id>
	const ServiceInstance_id = ServiceInstance.attrAnyNs(dvbi.a_id)
	if (ServiceInstance_id && ServiceInstance_id.value.trim().length == 0)
		errs.addError({
			code: "SI012",
			message: `${dvbi.a_id.attribute()} should not be empty if specified`,
			line: ServiceInstance.line,
			key: "empty ID",
			clause: "A177r8 clause 5.5.4, table 16",
			description: "ServiceInstance@id is an identifier of this service instance, primarily used to link with program metadata defined in ETSI TS 102 822-3-1.",
		})

	//<ServiceInstance@xml:lang>
	const ServiceInstance_lang = ServiceInstance.attrAnyNsValueOr(tva.a_lang)
	if (ServiceInstance_lang) checkLanguage(ServiceInstance_lang, ServiceInstance, errs, "SI013")

	//<ServiceInstance><DisplayName>
	checkXMLLangs(dvbi.e_DisplayName, `service instance in service=${thisServiceId.quote()}`, ServiceInstance, errs, "SI010")

	// check @href of <ServiceInstance><RelatedMaterial>
	const controlApps: XmlElement[] = []
	ServiceInstance.forEachNamedChildElement(dvbi.e_RelatedMaterial, (RelatedMaterial) => {
		const foundHref = validateRelatedMaterial(refs, RelatedMaterial, `service instance of ${thisServiceId.quote()}`, SERVICE_INSTANCE_RM, documentInfo, errs, "SI020")
		if (foundHref != "" && validServiceInstanceControlApplication(foundHref, SL_SchemaVersion(documentNamespace))) controlApps.push(RelatedMaterial)
		if (foundHref == dvbi.APP_IN_CONTROL) {
			// Application controlling playback SHOULD NOT have any service delivery parameters
			const foundDeliveryParams = deliveryParameters(ServiceInstance)
			if (SL_SchemaVersion(documentNamespace) >= slVersions.r5 && foundDeliveryParams != null)
				errs.addError({
					type: WARNING,
					code: "SI022",
					message: "Delivery parameters are ignored when application controls media playback",
					fragments: [RelatedMaterial, foundDeliveryParams],
					key: "unnecessary delivery",
					clause: "A177r8 clause 5.2.3.2.2",
					description:
						"When an application controls the media presentation, no media stream shall be presented by the DVB-I client when the service is selected. A service instance containing one of these applications should not include any delivery parameters elements.",
				})
		} else if (foundHref == dvbi.APP_SERVICE_PROVIDER)
			errs.addError({
				code: "SI023",
				message: "Service Provider app not permitted for Service Instance",
				fragment: RelatedMaterial,
				key: "disallowed app",
				clause: "A177r8 clause 5.2.3.1, table 7a",
				description:
					"Table 7a gives where each linked application is signalled: the service provider home page (urn:dvb:metadata:cs:LinkedApplicationCS:2019:3) is signalled for a Service, not a ServiceInstance.",
			})
		if ([dvbi.APP_IN_PARALLEL, dvbi.APP_IN_CONTROL, dvbi.APP_IN_SERIES].includes(foundHref)) {
			// since:r8 these apps can only be signalled in a service instance if it is not signalled at the service level or
			// if signalled at the service level with a different @contentType
			// see Table 7a and note 3
			// TODO:: find MediaLocator.MediaUri@contentType and check that parent <Service> does not have the same
			RelatedMaterial.forEachNamedChildElement(tva.e_MediaLocator, (MediaLocator) => {
				const MediaUri = MediaLocator.getAnyNs(tva.e_MediaUri)
				if (MediaUri) {
					const contentType = MediaUri.attrAnyNsValueOr(tva.a_contentType)
					if (contentType && hasServiceApplication(ServiceInstance.parent as XmlElement, foundHref, contentType))
						errs.addError({
							code: "SI024",
							message: "same application type can only be signalled at the service or service instance level, not both",
							fragment: RelatedMaterial,
							key: "app signalling",
							clause: "A177r8 clause 5.2.3.1, table 7a, note 3",
							description: `Applications that are allowed to be signalled at either the service or service instance level shall be signalled at either one or the other but not both unless ${tva.a_contentType.attribute(tva.e_MediaUri)} is different`,
						})
					checkReferencedResource(MediaUri, documentInfo, errs, { digest: "SI025", policy: "SI026" })
				}
			})
		}
	})
	checkSingleImageRelatedMaterial(ServiceInstance, `service instance of ${thisServiceId.quote()}`, errs, "SI020-60")
	// an application in series with media is run before the media of the instance is presented, so the instance needs
	// delivery parameters, unless an application controlling media presentation is also in scope, which runs after it
	// (A177r7 and later, clause 5.2.3.2.4, issue #234)
	const inSeries = linkedApplication(ServiceInstance, dvbi.APP_IN_SERIES)
	if (
		inSeries &&
		SL_SchemaVersion(documentNamespace) >= slVersions.r7 &&
		!deliveryParameters(ServiceInstance) &&
		!linkedApplication(ServiceInstance, dvbi.APP_IN_CONTROL) &&
		!linkedApplication(ServiceInstance.parent as XmlElement, dvbi.APP_IN_CONTROL)
	)
		errs.addError({
			code: "SI027",
			message: `service instance of ${thisServiceId.quote()} with an application in series with media has no delivery parameters, and no application controlling media presentation`,
			fragment: inSeries,
			key: "no delivery",
			clause: "A177r8 clause 5.2.3.2.4",
			description:
				'Media presentation happens after an "Application in series with media" has run, so a service instance containing one shall include at least one delivery parameters element. Instead of the media, an "Application controlling media presentation" in scope for the same service instance can run once it has finished.',
		})

	// from A177r8, several are allowed for different MediaUri@contentType and @deviceType (clause 5.2.3.1, #132)
	if (SL_SchemaVersion(documentNamespace) >= slVersions.r8) checkLinkedApplications(ServiceInstance, `service instance of ${thisServiceId.quote()}`, errs)
	else {
		// before A177r8, at most one for each MediaUri@contentType (A177r1 and A177r2 clause 5.2.3, #132)
		const byContentType = new Map<string, XmlElement[]>()
		controlApps.forEach((app) =>
			app.forEachNamedChildElement(tva.e_MediaLocator, (MediaLocator) =>
				MediaLocator.forEachNamedChildElement(tva.e_MediaUri, (MediaUri) => {
					const contentType = MediaUri.attrAnyNsValueOr(tva.a_contentType)
					if (contentType) byContentType.set(contentType, [...(byContentType.get(contentType) ?? []), app])
				})
			)
		)
		byContentType.forEach((apps, contentType) => {
			if (apps.length > 1)
				apps.forEach((app) =>
					errs.addError({
						code: "SI021",
						message: `only a single service control application can be signalled in a service instance for ${tva.a_contentType.attribute(tva.e_MediaUri)} ${contentType.quote()}`,
						fragment: app,
						key: "multi apps",
						clause: "A177r2 clause 5.2.3",
						description:
							"For a particular MediaURI@contentType, there shall be at most one RelatedMaterial element referencing an application with a HowRelated@href attribute set to urn:dvb:metadata:cs:LinkedApplicationCS:2019:1.1 or urn:dvb:metadata:cs:LinkedApplicationCS:2019:1.2.",
					})
				)
		})
	}

	// <ServiceInstance><ContentProtection>
	ServiceInstance.forEachNamedChildElement(dvbi.e_ContentProtection, (ContentProtection) => {
		checkTopElementsAndCardinality(
			ContentProtection,
			[
				{ name: dvbi.e_CASystemId, minOccurs: 0, maxOccurs: Infinity },
				{ name: dvbi.e_DRMSystemId, minOccurs: 0, maxOccurs: Infinity },
			],
			dvbiEC.ContentProtectionType,
			false,
			errs,
			"SI031"
		)
		ContentProtection.forEachNamedChildElement(dvbi.e_CASystemId, (CASystemID) => {
			checkAttributes(CASystemID, [], [dvbi.a_cpsIndex], [dvbi.a_cpsIndex], errs, "SI035")
			let CASystemID_value = null
			if (SL_SchemaVersion(documentNamespace) <= slVersions.r1) {
				// first two versions of the schema were 'incorrect' - has nested <CASystemId> elements.
				const nestedCAsystemid = CASystemID.getAnyNs(dvbi.e_CASystemId)
				if (nestedCAsystemid) {
					CASystemID_value = nestedCAsystemid.content
				}
			} else CASystemID_value = CASystemID.content
			if (CASystemID_value) {
				const CASid_value = HexOrDecValue(CASystemID_value)

				if (isNaN(CASid_value)) {
					errs.addError({
						code: "SI032",
						message: `${dvbi.e_CASystemId.elementize()} value (${CASystemID_value}) must me expressed in decimal or hexadecimal`,
						fragment: CASystemID,
						key: keys.k_InvalidIdentifier,
						clause: "A177r8 clause 5.5.20, table 35",
						description:
							"CASystemId denotes the Conditional Access system(s) being used for this service instance. The value(s) shall consist of CA System ID(s) as defined in clause 5.2 of ETSI TS 101 162.",
					})
				} else {
					if (!KnownCASystemID(CASid_value)) {
						errs.addError({
							code: "SI033",
							message: `${dvbi.e_CASystemId.elementize()} value "${CASystemID_value}" is not found in ${CA_SYSTEM_ID_REGISTRY}`,
							fragment: CASystemID,
							key: keys.k_InvalidIdentifier,
							description: "The value shall consist of CA System ID as defined in clause 5.2 of ETSI TS 101 162",
							clause: "A177r8 clause 5.5.20, table 35",
						})
					}
				}
				const CASid_Regexp = /^0x[0-9a-fA-F]{4}$/
				if (!CASid_Regexp.test(CASystemID_value.trim()))
					errs.addError({
						code: "SI034",
						type: WARNING,
						message: `format of ${dvbi.e_CASystemId.elementize()} should be "0xHHHH"`,
						fragment: CASystemID,
						clause: "A177r8 clause 5.5.20, table 35",
						description:
							"CASystemId denotes the Conditional Access system(s) being used for this service instance. The value(s) shall consist of CA System ID(s) as defined in clause 5.2 of ETSI TS 101 162, which are 16-bit values.",
					})
			}
		})
		ContentProtection.forEachNamedChildElement(dvbi.e_DRMSystemId, (DRMSystemID) => {
			const DRM_attributes = [dvbi.a_encryptionScheme, dvbi.a_cpsIndex].concat(SL_SchemaVersion(documentNamespace) >= slVersions.r8 ? [dvbi.a_LAURL, dvbi.a_certificateURL] : [])
			checkAttributes(DRMSystemID, [], DRM_attributes, DRM_attributes, errs, "SI041")
			let DRMSystemID_value = null
			if (SL_SchemaVersion(documentNamespace) <= slVersions.r1) {
				// first two versions of the schema were 'incorrect' - has nested <DRMSystemId> elements.
				const nestedDRMsystemid = DRMSystemID.getAnyNs(dvbi.e_DRMSystemId)
				if (nestedDRMsystemid) {
					DRMSystemID_value = nestedDRMsystemid.content.toLowerCase()
				}
			} else DRMSystemID_value = DRMSystemID.content.toLowerCase()
			if (DRMSystemID_value && DRMSystemID_value.length != 0) {
				const systemID = DRMSystemID_value.startsWith(UUID_type) ? DRMSystemID_value.substring(UUID_type.length) : DRMSystemID_value
				if (!isUUIDformat(systemID))
					errs.addError({
						code: "SI043",
						message: "specified UUID is not in the correct format",
						fragment: DRMSystemID,
						key: keys.k_InvalidIdentifier,
						clause: "A177r8 clause 5.5.20, table 35",
						description:
							"DRMSystemId denotes the content protection scheme(s) being used for this service instance. The value(s) shall consist of DRM System ID values as described in clause 8.2 of ETSI TS 103 285, which are UUIDs.",
					})
				if (!KnownDRMScheme(DRMSystemID_value))
					errs.addError({
						code: "SI042",
						message: `${dvbi.e_DRMSystemId.elementize()} value (${DRMSystemID_value}) is not found in ${DASH_IF_Content_Protection_List}`,
						fragment: DRMSystemID,
						key: keys.k_InvalidIdentifier,
						description: "The value shall consist of DRM System ID values as described in clause 8.2 of ETSI TS 103 285",
						clause: "A177r8 clause 5.5.20, table 35",
					})
				const DRMSystemID_LAurl = DRMSystemID.attrAnyNsValueOr(dvbi.a_LAURL),
					DRMSystemID_Certificateurl = DRMSystemID.attrAnyNsValueOr(dvbi.a_certificateURL)
				if (DRMSystemID_LAurl && !isHTTPURL(DRMSystemID_LAurl))
					errs.addError({
						code: "SI044",
						message: `${dvbi.a_LAURL.attribute(dvbi.e_DRMSystemId)} value (${DRMSystemID_LAurl}) is not a valid URL`,
						fragment: DRMSystemID,
						key: "invalid license acquisition URL",
						clause: "A177r8 clause 5.5.20, table 35",
						description:
							"DRMSystemId@LAURL denotes the License Acquisition URL used as an override for any license acquisition URLs found in the DVB-DASH manifest and related to this DRMSystemId element.",
					})
				if (DRMSystemID_Certificateurl && !isHTTPURL(DRMSystemID_Certificateurl))
					errs.addError({
						code: "SI045",
						message: `${dvbi.a_certificateURL.attribute(dvbi.e_DRMSystemId)} value (${DRMSystemID_Certificateurl}) is not a valid URL`,
						fragment: DRMSystemID,
						key: "invalid certificate URL",
						clause: "A177r8 clause 5.5.20, table 35",
						description: "DRMSystemId@certificateURL denotes the URL of a certificate to be used when obtaining the LAURL, if required by the DRM system.",
					})
				if (DRMSystemID_Certificateurl && !DRMSystemID_LAurl)
					errs.addError({
						type: WARNING,
						code: "SI046",
						message: `${dvbi.a_certificateURL.attribute(dvbi.e_DRMSystemId)} is specified without a corresponding ${dvbi.a_LAURL.attribute(dvbi.e_DRMSystemId)} value`,
						fragment: DRMSystemID,
						key: "unnecessary certificate URL",
						clause: "A177r8 clause 5.5.20, table 35",
						description: "DRMSystemId@certificateURL denotes the URL of a certificate to be used when obtaining the LAURL, so it is used with a @LAURL.",
					})
			}
		})
	})

	// <ServiceInstance><ContentAttributes>
	const ContentAttributes = ServiceInstance.getAnyNs(dvbi.e_ContentAttributes)
	if (ContentAttributes) {
		// Check ContentAttributes/AudioAttributes - other subelements are checked with schema based validation
		ContentAttributes.forEachNamedChildElement(tva.e_AudioAttributes, (audio_attrs) => {
			checkTopElementsAndCardinality(
				audio_attrs,
				[
					{ name: tva.e_Coding, minOccurs: 0 },
					{ name: tva.e_MixType, minOccurs: 0 },
					{ name: tva.e_AudioLanguage, minOccurs: 0 },
				],
				dvbiEC.AudioAttributes,
				false,
				errs,
				"SI051"
			)
			audio_attrs.forEachChildElement((child) => {
				const child_href = child.attrAnyNsValueOr(dvbi.a_href)
				switch (child.name) {
					case tva.e_Coding:
						if (child_href) {
							const found = refs.allowedAudioSchemes.has(child_href)
							if (!found)
								errs.addError({
									code: "SI052",
									message: `invalid ${dvbi.a_href.attribute(child.name)} value (${child_href}) -only leaf nodes are used from the CS`,
									fragment: child,
									key: "audio codec",
									description: `The value specified for ${dvbi.a_href.attribute(child.name)} is constrained in DVB-I.`,
									clause: "A177r8 clause 6.10.10, table 56",
								})
						}
						break
					case tva.e_MixType:
						// taken from MPEG-7 AudioPresentationCS
						if (child_href && !refs.audioPresentations.has(child_href))
							errs.addError({
								code: "SI055",
								message: `invalid ${dvbi.a_href.attribute(child.name)} value (${child_href}) all nodes in the CS are used`,
								fragment: child,
								key: "audio codec",
								clause: "A177r8 clause 6.10.10, table 56",
								description: "The coding format of the audio should be taken from the leaf terms of its classification schemes.",
							})
						break
					case tva.e_AudioLanguage:
						// check if the specificed audio language is included in the LanguageList for the Service List
						if (documentInfo.declaredAudioLanguages.length != 0) {
							const audioLanguage = child.content.toLowerCase()
							const found = documentInfo.declaredAudioLanguages.find((el) => el.language == audioLanguage)
							if (found == undefined) {
								errs.addError({
									type: WARNING,
									code: "SI053",
									message: `audio language ${child.content.quote()} is not defined in ${dvbi.e_LanguageList.elementize()}`,
									fragment: child,
									key: "audio language",
									clause: "A177r8 clause 5.5.1, table 14",
									description: "LanguageList is a list of audio languages related to the Service List's services.",
								})
							} else found.used = true
						}
						// eslint-disable-next-line no-case-declarations
						const AudioLanguage_purpose = child.attrAnyNsValueOr(tva.a_purpose)
						if (AudioLanguage_purpose) {
							// Since A177r6, only AudioLanguage@purpose=main is premitted in the Content Guide metadata. Language os accessibility services is signned
							// in explicitly in each service definition
							const profiledAudioPurposeCS = [dvbi.AUDIO_PURPOSE_MAIN]
							if (SL_SchemaVersion(child.documentNamespace()) < slVersions.r6)
								profiledAudioPurposeCS.push(dvbi.AUDIO_PURPOSE_VISUAL_IMPAIRED, dvbi.AUDIO_PURPOSE_HEARING_IMPAIRED, dvbi.AUDIO_PURPOSE_DIALOGUE_ENHANCEMENT)
							if (!profiledAudioPurposeCS.includes(AudioLanguage_purpose)) {
								errs.addError({
									code: "SI054",
									message: `the value ${AudioLanguage_purpose.quote()} is not permitted for ${tva.a_purpose.attribute(tva.e_AudioLanguage)}.`,
									fragment: child,
									key: "audio purpose",
									clause: "A177r8 clause 6.11.3, table 67",
									description: `The allowed set of values for ${tva.a_purpose.attribute(tva.e_AudioLanguage)} was reduced wih the introduction of ${tva.e_AccessibilityAttributes.elementize()} in A177r${slVersions.r6}`,
								})
							}
						}
						break
				}
			})
		})
		// Check @href of ContentAttributes/AudioConformancePoints
		ContentAttributes.forEachNamedChildElement(dvbi.e_AudioConformancePoint, (conf) => {
			if (SL_SchemaVersion(documentNamespace) > slVersions.r4) errs.addError(DeprecatedElement(conf, SL_SchemaSpecVersion(slVersions.r4), "SI062", "A177r8 clause 5.5.5, table 18"))
			const conf_href = conf.attrAnyNsValueOr(dvbi.a_href)
			if (conf_href && !refs.allowedAudioConformancePoints.isLeaf(conf_href))
				errs.addError({
					code: "SI061",
					message: CStermUsage(conf_href, dvbi.a_href.attribute(dvbi.e_AudioConformancePoint), true),
					fragment: conf,
					key: "audio conf point",
					clause: "A177r8 clause 5.5.5, table 18",
					description:
						"AudioConformancePoint is a conformance point according to urn:dvb:metadata:cs:AudioConformancePointsCS:2017 or :2024, as defined in ETSI TS 101 154. Its use is deprecated in favour of AudioAttributes.",
				})
		})

		// Check ContentAttributes/VideoAttributes - other subelements are checked with schema based validation
		ContentAttributes.forEachNamedChildElement(tva.e_VideoAttributes, (video_attrs) => {
			checkTopElementsAndCardinality(
				video_attrs,
				[
					{ name: tva.e_Coding, minOccurs: 0, maxOccurs: 1 },
					{ name: tva.e_HorizontalSize, minOccurs: 0, maxOccurs: 1 },
					{ name: tva.e_VerticalSize, minOccurs: 0, maxOccurs: 1 },
					{ name: tva.e_AspectRatio, minOccurs: 0, maxOccurs: 1 },
					{ name: tva.e_PictureFormat, minOccurs: 0, maxOccurs: 1 },
					{ name: dvbi.e_Colorimetry, minOccurs: 0, maxOccurs: 1 },
				],
				dvbiEC.VideoAttributes,
				false,
				errs,
				"SI071"
			)
			video_attrs.forEachChildElement((child) => {
				const child_href = child.attrAnyNsValueOr(dvbi.a_href)
				switch (child.name) {
					case tva.e_Coding:
						if (child_href && !refs.allowedVideoSchemes.has(child_href))
							errs.addError({
								code: "SI072",
								message: `invalid ${dvbi.a_href.attribute(tva.e_Coding)} (${child_href}). All nodes in the CS are used`,
								fragment: child,
								key: "video codec",
								clause: "A177r8 clause 5.5.5, table 18",
								description: "The coding format should be taken from the leaf terms of its classification schemes.",
							})
						break
					case tva.e_PictureFormat:
						if (child_href && !refs.allowedPictureFormats.has(child_href))
							errs.addError({
								code: "SI082",
								message: `invalid ${dvbi.a_href.attribute(tva.e_PictureFormat)} value (${child_href}). All nodes in the CS are used`,
								fragment: child,
								key: tva.e_PictureFormat,
								clause: "A177r8 clause 5.5.5, table 18",
								description: "The picture format is a term of the PictureFormatCS classification scheme.",
							})
						break
					case dvbi.e_Colorimetry:
						if (child_href && !refs.allowedColorimetry.isLeaf(child_href))
							errs.addError({
								code: "SI084",
								message: CStermUsage(child_href, dvbi.a_href.attribute(dvbi.e_Colorimetry), true),
								fragment: child,
								key: dvbi.e_Colorimetry,
								clause: "A177r8 clause 5.5.24, table 37a",
								description: "The colorimetry of the video image should be taken from the ColorimetryCS classification scheme defined in clause D.6.",
							})
						break
					case tva.e_AspectRatio:
						// value space checked by schema
						break
				}
			})
		})

		// Check @href of ContentAttributes/VideoConformancePoints
		let codec_count = 0
		const conf_points = new Set<string>()
		ContentAttributes.forEachNamedChildElement(dvbi.e_VideoConformancePoint, (conf) => {
			const conformanceVal = conf.attrAnyNsValueOr(dvbi.a_href)
			if (conformanceVal) {
				if (!refs.allowedVideoConformancePoints.isLeaf(conformanceVal))
					errs.addError({
						code: "SI091",
						message: CStermUsage(conformanceVal, dvbi.a_href.attribute(dvbi.e_VideoConformancePoint), true),
						fragment: conf,
						key: "video conf point",
						clause: "A177r8 clause 5.5.5, table 18",
						description:
							"VideoConformancePoint is a conformance point according to the leaf term values of urn:dvb:metadata:cs:VideoConformancePointsCS:2017 or :2021, as defined in ETSI TS 101 154.",
					})
				else if (!isHDRDMISystem(conformanceVal)) {
					codec_count++
					if (codec_count > 1)
						errs.addError({
							code: "SI092",
							message: "only a single conformance point for the codec can be specified",
							fragment: conf,
							key: "video conf point",
							clause: "A177r8 clause 5.5.5, table 18",
							description: "VideoConformancePoint denotes the video format that may be used in the service, as a conformance point of ETSI TS 101 154 for its codec.",
						})
				}
				if (DuplicatedValue(conf_points, conformanceVal))
					errs.addError({
						code: "SI093",
						message: `duplicated value for ${dvbi.e_VideoConformancePoint.elementize()}`,
						fragment: conf,
						key: "duplicate conformance point",
						clause: "A177r8 clause 5.5.5, table 18",
						description: "VideoConformancePoint denotes the video formats that may be used in the service: each is given once.",
					})
			}
		})

		// Check ContentAttributes/CaptionLanguage
		ContentAttributes.forEachNamedChildElement(tva.e_CaptionLanguage, (conf) => {
			checkLanguage(conf.content, conf, errs, "SI101", `the ${conf.name.elementize()} value`)
		})
		// Check ContentAttributes/SignLanguage
		ContentAttributes.forEachNamedChildElement(tva.e_SignLanguage, (conf) => {
			checkLanguage(conf.content, conf, errs, "SI111", `the ${conf.name.elementize()} value`)
		})

		// Check ContentAttributes/AccessibilityAttributes
		const aa = ContentAttributes.getAnyNs(tva.e_AccessibilityAttributes)
		if (aa) {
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
				"SI112"
			)
		}
	}

	// <ServiceInstance><Availability>
	const Availability = ServiceInstance.getAnyNs(dvbi.e_Availability)
	if (Availability) {
		Availability.forEachNamedChildElement(dvbi.e_Period, (Period) => {
			const Period_from = Period.attrAnyNsValueOr(dvbi.a_validFrom),
				Period_to = Period.attrAnyNsValueOr(dvbi.a_validTo)
			if (Period_from && Period_to) {
				// validTo should be >= validFrom
				try {
					const fr = Temporal.Instant.from(ZuluIfNeeded(Period_from)),
						to = Temporal.Instant.from(ZuluIfNeeded(Period_to))
					if (Temporal.Instant.compare(fr, to) == 1)
						errs.addError({
							code: "SI124",
							message: `invalid availability period for service ${thisServiceId.quote()}. ${fr} > ${to}`,
							fragment: Period,
							key: "period start>end",
							clause: "A177r8 clause 5.5.15, table 26",
							description: "A Period of availability starts at its @validFrom and ends at its @validTo, so it does not end before it starts.",
						})
				} catch (err) {
					const err_message = err instanceof TypeError || err instanceof RangeError ? err.message : "no message"
					errs.addError({
						type: APPLICATION,
						code: "SI124bis",
						message: `exception parsing ${dvbi.a_validFrom.attribute()} and/or ${dvbi.a_validTo.attribute()}, message="${err_message}"`,
						fragment: Period,
					})
				}
			}
			Period.forEachNamedChildElement(dvbi.e_Interval, (Interval) => {
				const startTime = unzone(Interval.attrAnyNsValueOr(dvbi.a_startTime, "00:00:00Z")!),
					endTime = unzone(Interval.attrAnyNsValueOr(dvbi.a_endTime, "23:59:59.999Z")!)
				try {
					if (Temporal.PlainTime.compare(Temporal.PlainTime.from(startTime), Temporal.PlainTime.from(endTime)) == 1)
						errs.addError({
							code: "SI125",
							message: `invalid availability interval for service ${thisServiceId.quote()}. ${startTime} > ${endTime}`,
							fragment: Interval,
							key: "interval start>end",
							clause: "A177r8 clause 5.5.15, table 26",
							description: "An Interval of availability starts at its @startTime and ends at its @endTime, so it does not end before it starts.",
						})
				} catch (err) {
					const err_message = err instanceof TypeError || err instanceof RangeError ? err.message : "no message"
					errs.addError({
						type: APPLICATION,
						code: "SI125bis",
						message: `exception parsing ${dvbi.a_startTime.attribute()} and/or ${dvbi.a_endTime.attribute()}, message="${err_message}"`,
						fragment: Interval,
					})
				}
			})
		})
	}

	// <ServiceInstance><SubscriptionPackage>
	const packages_found = new Set<string>()
	ServiceInstance.forEachNamedChildElement(dvbi.e_SubscriptionPackage, (SubscriptionPackage) => {
		const pkg_lang = mlLanguage(SubscriptionPackage)
		const pkg = localizedSubscriptionPackage(SubscriptionPackage, pkg_lang)
		if (SL_SchemaVersion(documentNamespace) >= slVersions.r3) {
			if (!documentInfo.declaredSubscriptionPackages.has(pkg))
				errs.addError({
					code: "SI130",
					message: `${dvbi.e_SubscriptionPackage.elementize()} ${SubscriptionPackage.content.quote()} with language ${pkg_lang.quote()} is not declared in ${dvbi.e_SubscriptionPackageList.elementize()}`,
					fragment: SubscriptionPackage,
					key: `undeclared ${dvbi.e_SubscriptionPackage}`,
					clause: "A177r8 clause 5.1.5",
					description:
						"When SubscriptionPackage elements are used in a Service List, a SubscriptionPackageList element shall be defined, containing a list of all unique SubscriptionPackage elements present in the LCN tables and/or Service Instances within the Service List.",
				})
		}
		if (DuplicatedValue(packages_found, pkg))
			errs.addError({
				type: WARNING,
				code: "SI131",
				message: `${dvbi.e_SubscriptionPackage.elementize()} ${SubscriptionPackage.content.quote()}" with language ${pkg_lang.quote()} is already defined in this service instance`,
				fragment: SubscriptionPackage,
				key: `duplicate ${dvbi.e_SubscriptionPackage}`,
				clause: "A177r8 clause 5.1.5",
				description:
					"To describe a Service Instance with several DRM system identifiers and subscription packages, several ServiceInstance elements shall be used with their respective SubscriptionPackage elements.",
			})
	})

	// <ServiceInstance><FTAContentManagement>

	// note that the <SourceType> element becomes optional and in A177r1, but if specified then the relevant
	// delivery parameters also need to be specified
	const SourceType = ServiceInstance.getAnyNs(dvbi.e_SourceType)
	if (SourceType) {
		let v1Params = false
		switch (SourceType.content) {
			case dvbi.DVBT_SOURCE_TYPE:
				if (!ServiceInstance.hasChild(dvbi.e_DVBTDeliveryParameters)) errs.addError(NoDeliveryParams("DVB-T", thisServiceId, SourceType, "SI151"))
				v1Params = true
				break
			case dvbi.DVBS_SOURCE_TYPE:
				if (!ServiceInstance.hasChild(dvbi.e_DVBSDeliveryParameters)) errs.addError(NoDeliveryParams("DVB-S", thisServiceId, SourceType, "SI152"))
				v1Params = true
				break
			case dvbi.DVBC_SOURCE_TYPE:
				if (!ServiceInstance.hasChild(dvbi.e_DVBCDeliveryParameters)) errs.addError(NoDeliveryParams("DVB-C", thisServiceId, SourceType, "SI153"))
				v1Params = true
				break
			case dvbi.DVBDASH_SOURCE_TYPE:
				if (!ServiceInstance.hasChild(dvbi.e_DASHDeliveryParameters)) errs.addError(NoDeliveryParams("DVB-DASH", thisServiceId, SourceType, "SI154"))
				v1Params = true
				break
			case dvbi.DVBIPTV_SOURCE_TYPE:
				if (!ServiceInstance.hasChild(dvbi.e_MulticastTSDeliveryParameters) && !ServiceInstance.hasChild(dvbi.e_RTSPDeliveryParameters))
					errs.addError(NoDeliveryParams("Multicast or RTSP", thisServiceId, SourceType, "SI155"))
				v1Params = true
				break
			case dvbi.DVBAPPLICATION_SOURCE_TYPE:
				// there should not be any <xxxxDeliveryParameters> elements and there should be either a Service.RelatedMaterial or Service.ServiceInstance.RelatedMaterial signalling a service related application
				// eslint-disable-next-line no-case-declarations
				const foundDeliveryParameters = deliveryParameters(ServiceInstance)
				if (foundDeliveryParameters) {
					errs.addError({
						code: "SI156",
						message: `Delivery parameters are not permitted for Application service instance in Service ${thisServiceId.quote()}`,
						fragments: [SourceType, foundDeliveryParameters],
						key: "invalid application",
						clause: "A177r8 clause 5.5.4, table 17",
						description:
							"Table 17: a service instance with the source type urn:dvb:metadata:source:application has no delivery parameters, as the application is signalled by means of a RelatedMaterial element.",
					})
					v1Params = true
				} else {
					// no xxxxDeliveryParameters is signalled
					// check for appropriate Service.RelatedMaterial or Service.ServiceInstance.RelatedMaterial
					const service = ServiceInstance.parent
					if (service && !hasSignalledApplication(service as XmlElement) && !hasSignalledApplication(ServiceInstance)) {
						errs.addError({
							code: "SI157a",
							message: `No Application is signalled for ${dvbi.e_SourceType}=${dvbi.DVBAPPLICATION_SOURCE_TYPE.quote()} in Service ${thisServiceId.quote()}`,
							line: service.line,
							key: "no application",
							clause: "A177r8 clause 5.5.4, table 17",
							description: "Table 17: for the source type urn:dvb:metadata:source:application, the application is signalled by means of a RelatedMaterial element.",
						})
						errs.addError({
							code: "SI157b",
							message: `No Application is signalled for ${dvbi.e_SourceType}=${dvbi.DVBAPPLICATION_SOURCE_TYPE.quote()} in ServiceInstance ${thisServiceId.quote()}`,
							line: ServiceInstance.line,
							key: "no application",
							clause: "A177r8 clause 5.5.4, table 17",
							description: "Table 17: for the source type urn:dvb:metadata:source:application, the application is signalled by means of a RelatedMaterial element.",
						})
					}
				}
				break
			default:
				switch (SL_SchemaVersion(documentNamespace)) {
					case slVersions.r0:
						errs.addError({
							code: "SI158",
							message: `${dvbi.e_SourceType.elementize()} ${SourceType.content.quote()} is not valid in Service ${thisServiceId.quote()}`,
							fragment: SourceType,
							key: `invalid ${dvbi.e_SourceType}`,
							clause: "A177r8 clause 5.5.4, table 16",
							description:
								"SourceType identifies the primary delivery source for this service instance with one of the values of table 17, and thus determines the required delivery parameters. Its use is deprecated.",
						})
						break
					case slVersions.r1:
					case slVersions.r2:
					case slVersions.r3:
					case slVersions.r4:
					case slVersions.r5:
						if (!ServiceInstance.hasChild(dvbi.e_OtherDeliveryParameters))
							errs.addError({
								code: "SI159",
								message: `${dvbi.e_OtherDeliveryParameters.elementize()} must be specified with user-defined ${dvbi.e_SourceType} ${SourceType.content.quote()}`,
								line: ServiceInstance.line,
								key: `no ${dvbi.e_OtherDeliveryParameters}`,
								clause: "A177r8 clause 5.5.4, table 17",
								description:
									"SourceType determines the required delivery parameters: a source type other than those of table 17 has its delivery parameters in OtherDeliveryParameters.",
							})
						break
				}
		}
		if (v1Params && SL_SchemaVersion(documentNamespace) >= slVersions.r1)
			errs.addError(DeprecatedElement(SourceType, SL_SchemaSpecVersion(slVersions.r1), "SI160", "A177r8 clause 5.5.4, table 16"))
	} else {
		if (SL_SchemaVersion(documentNamespace) == slVersions.r0)
			errs.addError({
				code: "SI161",
				message: `${dvbi.e_SourceType.elementize()} not specified in ${dvbi.e_ServiceInstance.elementize()} of service ${thisServiceId.quote()}`,
				key: `no ${dvbi.e_SourceType}`,
				clause: "A177r8 clause 5.5.4, table 16",
				description: "SourceType identifies the primary delivery source for this service instance and thus determines the required delivery parameters according to table 17.",
			})
	}

	// <ServiceInstance><AltServiceName>
	const alternateNames = new Set<string>()
	ServiceInstance.forEachNamedChildElement(dvbi.e_AltServiceName, (altSN) => {
		if (DuplicatedValue(alternateNames, altSN.content))
			errs.addError({
				type: WARNING,
				code: "SI165",
				fragment: altSN,
				message: `${dvbi.e_AltServiceName}=${altSN.content.quote()} already specified in ${dvbi.e_ServiceInstance.elementize()} of service ${thisServiceId.quote()}`,
				key: "duplicate name",
				clause: "A177r8 clause 5.5.4, table 16",
				description:
					"AltServiceName gives names to use in combination with ServiceName when matching this service instance with a service from a broadcast signal. Multiple alternative names can be specified, each once.",
			})
	})

	// <ServiceInstance><DASHDeliveryParameters>
	const DASHDeliveryParameters = ServiceInstance.getAnyNs(dvbi.e_DASHDeliveryParameters)
	if (DASHDeliveryParameters) {
		const URIBasedLocation = DASHDeliveryParameters.getAnyNs(dvbi.e_UriBasedLocation)
		if (URIBasedLocation) {
			const uriContentType = URIBasedLocation.attrAnyNsValueOr(dvbi.a_contentType)
			if (uriContentType && !validDASHcontentType(uriContentType, SL_SchemaVersion(documentNamespace)))
				errs.addError({
					code: "SI173",
					fragment: URIBasedLocation,
					message: `${dvbi.a_contentType.attribute()}=${uriContentType.quote()} in service ${thisServiceId.quote()} is not valid`,
					key: `not ${dvbi.a_contentType.attribute()} for DASH`,
					clause: "A177r8 clause 5.2.7.2",
					description: `${dvbi.a_contentType.attribute()} indicates if the URL is for a DASH MPD or a Playlist`,
				})

			const uri = URIBasedLocation.getAnyNs(dvbi.e_URI)
			if (uri) {
				if (!isHTTPURL(uri.content))
					errs.addError({
						code: "SI174",
						message: `invalid URL ${uri.content.quote()} specified for ${dvbi.e_URI.elementize()} of service ${thisServiceId.quote()}`,
						fragment: uri,
						key: "invalid resource URL",
						clause: "A177r8 clause 5.5.18.6, table 32",
						description: "UriBasedLocation provides the URI where the service is located, where the target of the URI has the MIME type provided in the @contentType attribute.",
					})
				checkReferencedResource(uri, documentInfo, errs, { digest: "SI176", policy: "SI177" })
				// a playlist (A177r8bis clause 5.2.7.2) is validated as a traversed document (issue #174)
				const playlistType = SL_SchemaVersion(documentNamespace) >= slVersions.r8 ? dvbi.CONTENT_TYPE_DVB_PLAYLIST : dvbi.old_CONTENT_TYPE_DVB_PLAYLIST
				if (uriContentType == playlistType && currentRequest().traverse && refs.playlistCheck && isHTTPURL(uri.content)) {
					const playlistURL = uri.content.trim()
					const plErrs = nestedTraversal(errs, playlistURL, PLAYLIST_TYPE, `Playlist of service ${thisServiceId}`)
					if (plErrs) refs.playlistCheck.validatePlaylist(uri, playlistURL, uriContentType, plErrs)
				}
				// the parental ratings of the manifest, compared with the service (A177r5 and later, clause 4.4, issue #238). The manifest
				// is retrieved, like a playlist, when the validation traverses
				if (
					uriContentType == dvbi.CONTENT_TYPE_DASH_MPD &&
					SL_SchemaVersion(documentNamespace) >= slVersions.r5 &&
					currentRequest().traverse &&
					currentFetchPolicy().retrieveReferencedResources &&
					isHTTPURL(uri.content)
				) {
					const manifestURL = uri.content.trim(),
						validation = currentValidation(),
						Service = ServiceInstance.parent as XmlElement
					deferRetrieval(
						() => retrieveManifestRatings(manifestURL, validation),
						async (ratings) => checkManifestRatings(ratings, Service, uri, errs)
					)
				}
			}
		}

		// <DASHDeliveryParameters><CMCD>
		ValidateCMCDinDASH(DASHDeliveryParameters, errs)

		// <DASHDeliveryParameters><Extension>
		DASHDeliveryParameters.forEachNamedChildElement(dvbi.e_Extension, (Extension) => {
			CheckExtension(Extension, EXTENSION_LOCATION_DASH_INSTANCE, errs, "SI179")
		})
	}

	checkTerrestrialBroadcastOnly(ServiceInstance, thisServiceId, errs)

	// the DVB Triplet of a DVB-T/C/S service instance: ONID and TSID are wildcards when they are not given, so either or both
	// should be given with the SID for the instance to be matched reliably (A177r8 clause 5.2.1, issue #236)
	ServiceInstance.forEachNamedChildElement([dvbi.e_DVBTDeliveryParameters, dvbi.e_DVBSDeliveryParameters, dvbi.e_DVBCDeliveryParameters], (DeliveryParameters) => {
		const DVBTriplet = DeliveryParameters.getAnyNs(dvbi.e_DVBTriplet)
		if (DVBTriplet && DVBTriplet.attrAnyNs(dvbi.a_serviceId) && !DVBTriplet.attrAnyNs(dvbi.a_origNetId) && !DVBTriplet.attrAnyNs(dvbi.a_tsId))
			errs.addError({
				type: WARNING,
				code: "SI184",
				message: `${dvbi.e_DVBTriplet.elementize()} of ${DeliveryParameters.name.elementize()} in service ${thisServiceId.quote()} has neither ${dvbi.a_origNetId.attribute()} nor ${dvbi.a_tsId.attribute()}`,
				fragment: DVBTriplet,
				key: "service instance matching",
				clause: "A177r8 clause 5.2.1",
				description:
					"ONID and TSID are interpreted as wildcards when no value is specified. Either one or both of these attributes should be provided together with the SID to ensure the Service Instance can be matched reliably with a DVB-T/C/S service. Matching may not be valid if both are omitted.",
			})
	})

	// <ServiceInstance><DVBTDeliveryParameters>
	const DVBTDeliveryParameters = ServiceInstance.getAnyNs(dvbi.e_DVBTDeliveryParameters)
	if (DVBTDeliveryParameters) {
		const DVBTtargetCountry = DVBTDeliveryParameters.getAnyNs(dvbi.e_TargetCountry)
		if (DVBTtargetCountry) {
			if (!refs.knownCountries.isISO3166code(DVBTtargetCountry.content))
				errs.addError({
					code: "SI182",
					message: InvalidCountryCode(DVBTtargetCountry.content, "DVB-T", `service ${thisServiceId.quote()}`),
					fragment: DVBTtargetCountry,
					key: keys.k_InvalidCountryCode,
					clause: "A177r8 clause 5.5.18.1, table 27",
					description:
						"TargetCountry is the country where the broadcast service is delivered. Its use is deprecated, as receivers depend on the ONID to determine the provenance of a terrestrial broadcast signal.",
				})
			if (SL_SchemaVersion(documentNamespace) >= slVersions.r6)
				errs.addError(DeprecatedElement(DVBTtargetCountry, SL_SchemaSpecVersion(slVersions.r6), "SI183", "A177r8 clause 5.5.18.1, table 27"))
		}
		checkOriginalNetworkId(DVBTDeliveryParameters, errs)
	}

	// <ServiceInstance><DVBCDeliveryParameters>
	const DVBCDeliveryParameters = ServiceInstance.getAnyNs(dvbi.e_DVBCDeliveryParameters)
	if (DVBCDeliveryParameters) {
		const DVBCtargetCountry = DVBCDeliveryParameters.getAnyNs(dvbi.e_TargetCountry)
		if (DVBCtargetCountry) {
			if (!refs.knownCountries.isISO3166code(DVBCtargetCountry.content))
				errs.addError({
					code: "SI191",
					message: InvalidCountryCode(DVBCtargetCountry.content, "DVB-C", `service ${thisServiceId.quote()}`),
					fragment: DVBCtargetCountry,
					key: keys.k_InvalidCountryCode,
					clause: "A177r8 clause 5.5.18.3, table 29",
					description:
						"TargetCountry is the country identifier where the broadcast service is delivered. Its use is deprecated, as receivers depend on the Network ID to determine the provenance of a cable broadcast signal.",
				})
			if (SL_SchemaVersion(documentNamespace) >= slVersions.r6)
				errs.addError(DeprecatedElement(DVBCtargetCountry, SL_SchemaSpecVersion(slVersions.r6), "SI192", "A177r8 clause 5.5.18.3, table 29"))
		}
		if (SL_SchemaVersion(documentNamespace) >= slVersions.r7) {
			// prior to A177r7 only a single value for <DVBCDeliveryParameters><NetworkID> was specified
			const knownIDs = new Set<number>()
			DVBCDeliveryParameters.forEachNamedChildElement(dvbi.e_NetworkID, (NetworkID) => {
				const nid = HexOrDecValue(NetworkID.content)
				if (!Number.isNaN(nid) && DuplicatedValue(knownIDs, nid))
					errs.addError({
						code: "SI193",
						type: WARNING,
						key: keys.k_DuplicateValue,
						fragment: NetworkID,
						message: `duplicated Network ID value "${NetworkID.content}"`,
						clause: "A177r8 clause 5.5.18.3, table 29",
						description:
							"NetworkID identifies the cable network that supports the service. Service instance matching is valid if the scanned Network ID matches any of the specified NetworkID values, so each is given once.",
					})
			})
		}
	}

	// <ServiceInstance><DVBSDeliveryParameters>
	const DVBSDeliveryParameters = ServiceInstance.getAnyNs(dvbi.e_DVBSDeliveryParameters)
	if (DVBSDeliveryParameters) {
		const ERROR_KEY = "satellite tuning"
		const ModulationSystem = DVBSDeliveryParameters.getAnyNs(dvbi.e_ModulationSystem)
		const RollOff = DVBSDeliveryParameters.getAnyNs(dvbi.e_RollOff)
		const ModulationType = DVBSDeliveryParameters.getAnyNs(dvbi.e_ModulationType)
		const FEC = DVBSDeliveryParameters.getAnyNs(dvbi.e_FEC)

		if (ModulationSystem) {
			switch (ModulationSystem.content) {
				case sats.MODULATION_S:
					checkElement(RollOff, dvbi.e_RollOff, sats.S_RollOff, sats.MODULATION_S, ERROR_KEY, errs, "SI201a")
					checkElement(ModulationType, dvbi.e_ModulationType, sats.S_Modulation, sats.MODULATION_S, ERROR_KEY, errs, "SI202a")
					checkElement(FEC, dvbi.e_FEC, sats.S_FEC, sats.MODULATION_S, ERROR_KEY, errs, "SI203a")
					DisallowedElement(DVBSDeliveryParameters, dvbi.e_ModcodMode, sats.MODULATION_S, ERROR_KEY, errs, "a")
					DisallowedElement(DVBSDeliveryParameters, dvbi.e_InputStreamIdentifier, sats.MODULATION_S, ERROR_KEY, errs, "b")
					DisallowedElement(DVBSDeliveryParameters, dvbi.e_ChannelBonding, sats.MODULATION_S, ERROR_KEY, errs, "c")
					break
				case sats.MODULATION_S2:
					checkElement(RollOff, dvbi.e_RollOff, sats.S2_RollOff, sats.MODULATION_S2, ERROR_KEY, errs, "SI201b")
					checkElement(ModulationType, dvbi.e_ModulationType, sats.S2_Modulation, sats.MODULATION_S2, ERROR_KEY, errs, "SI202b")
					checkElement(FEC, dvbi.e_FEC, sats.S2_FEC, sats.MODULATION_S2, ERROR_KEY, errs, "SI203b")
					DisallowedElement(DVBSDeliveryParameters, dvbi.e_ModcodMode, sats.MODULATION_S2, ERROR_KEY, errs, "k")
					DisallowedElement(DVBSDeliveryParameters, dvbi.e_InputStreamIdentifier, sats.MODULATION_S2, ERROR_KEY, errs, "l")
					DisallowedElement(DVBSDeliveryParameters, dvbi.e_ChannelBonding, sats.MODULATION_S2, ERROR_KEY, errs, "m")
					break
				case sats.MODULATION_S2X:
					checkElement(RollOff, dvbi.e_RollOff, sats.S2X_RollOff, sats.MODULATION_S2X, ERROR_KEY, errs, "SI201c")
					checkElement(ModulationType, dvbi.e_ModulationType, sats.S2X_Modulation, sats.MODULATION_S2X, ERROR_KEY, errs, "SI202c")
					checkElement(FEC, dvbi.e_FEC, sats.S2X_FEC, sats.MODULATION_S2X, ERROR_KEY, errs, "SI203c")
					// <ModcodMode> is value checked in schema verification
					// <InputStreamIdentifier> is ranfe checked in schema verification
					// eslint-disable-next-line no-case-declarations
					const ChannelBonding = DVBSDeliveryParameters.getAnyNs(dvbi.e_ChannelBonding)
					if (ChannelBonding) {
						const freqs = new Set<string>()
						let primarySpecified = false
						ChannelBonding.forEachNamedChildElement(dvbi.e_Frequency, (Frequency) => {
							if (DuplicatedValue(freqs, Frequency.content))
								errs.addError({
									code: "SI205",
									key: ERROR_KEY,
									message: `${dvbi.e_Frequency.elementize()} value ${Frequency.content.quote()} already specified`,
									fragment: Frequency,
									clause: "A177r8 clause 5.5.18.2, table 28",
									description: "For a DVB-S2X delivery system part of a channel bond, the centre frequencies of the bonded transponders shall be listed: each transponder once.",
								})
							const Frequency_primary = Frequency.attrAnyNsValueOr(dvbi.a_primary)
							if (Frequency_primary && Frequency_primary.toLowerCase() == "true") {
								if (primarySpecified)
									errs.addError({
										code: "SI206",
										key: ERROR_KEY,
										message: `${dvbi.e_Frequency.elementize()} already specified with ${dvbi.a_primary.attribute()}=true`,
										fragment: Frequency,
										clause: "A177r8 clause 5.5.18.2, table 28",
										description:
											"For a DVB-S2X delivery system part of a channel bond, the @primary attribute indicates the role of each frequency in the channel bond, and one of them is the primary.",
									})
								else primarySpecified = true
							}
						})
					}
					break
			}
		}

		// a market can require the parameters for direct tuning (#139)
		checkDirectTuning(DVBSDeliveryParameters, errs)
		if (
			DVBSDeliveryParameters.hasChild(dvbi.e_DVBTriplet) &&
			DVBSDeliveryParameters.hasChild(dvbi.e_OrbitalPosition) &&
			DVBSDeliveryParameters.hasChild(dvbi.e_Frequency) &&
			DVBSDeliveryParameters.hasChild(dvbi.e_Polarization) &&
			DVBSDeliveryParameters.hasChild(dvbi.e_SymbolRate)
		)
			documentInfo.directSatScan.provisionedInstances.push(DVBSDeliveryParameters)
		else documentInfo.directSatScan.unprovisionedInstances.push(DVBSDeliveryParameters)
	}

	// <ServiceInstance><SATIPDeliveryParameters>
	// SAT-IP Delivery Parameters can only exist if DVB-T or DVB-S delivery parameters are specified
	// checked by schema validation

	// <ServiceInstance><RTSPDeliveryParameters>
	const RTSPDeliveryParameters = ServiceInstance.getAnyNs(dvbi.e_RTSPDeliveryParameters)
	if (RTSPDeliveryParameters) {
		const RTSPURL = RTSPDeliveryParameters.getAnyNs(dvbi.e_RTSPURL)
		if (RTSPURL && !isRTSPURL(RTSPURL.content)) errs.addError(InvalidURL(RTSPURL.content, RTSPURL, dvbi.e_RTSPURL.elementize(), "SI223", "A177r8 clause 5.5.18.4, table 30"))
	}

	// <ServiceInstance><MulticastTSDeliveryParameters>
	const MulticastTSDeliveryParameters = ServiceInstance.getAnyNs(dvbi.e_MulticastTSDeliveryParameters)
	if (MulticastTSDeliveryParameters) checkMulticastDeliveryParams(MulticastTSDeliveryParameters, errs, "SI235")

	// <ServiceInstance><OtherDeliveryParameters>
	const OtherDeliveryParameters = ServiceInstance.getAnyNs(dvbi.e_OtherDeliveryParameters)
	if (OtherDeliveryParameters) CheckExtension(OtherDeliveryParameters, EXTENSION_LOCATION_OTHER_DELIVERY, errs, "SI237")

	// <ServiceInstance><IdentifierDeliveryParameters>
	const IdentifierBasedDeliveryParameters = ServiceInstance.getAnyNs(dvbi.e_IdentifierBasedDeliveryParameters)
	if (IdentifierBasedDeliveryParameters) {
		checkIdDelivery(IdentifierBasedDeliveryParameters, errs, "SI239")
		checkIcecastContentType(IdentifierBasedDeliveryParameters, errs)
	}
}
