/**
 * sl_check.mts
 *
 *  DVB-I-tools
 *  Copyright (c) 2021-2026, Paul Higgs
 *  BSD-2-Clause license, see LICENSE.txt file
 *
 * Check a service list
 */

import chalk from "chalk"

import { tva, tvaEA } from "./TVA_definitions.mts"
import { sats } from "./DVB_definitions.mts"
import { slVersions, dvbi, dvbisld, dvbiEC, dvbiEA, XMLdocumentType, validApplicationTypes } from "./DVB-I_definitions.mts"
import type { A177Revision } from "./revisions.mts"
import type XmlAitCheck from "./ait_check.mts"
import type PlaylistCheck from "./playlist_check.mts"
import type { AIT_Reference } from "./ait_check.mts"
import { AIT_ROLE_LINKED } from "./MHP_definitions.mts"

import ErrorList, { ERROR, WARNING, APPLICATION, INFORMATION } from "./error_list.mts"
import { nestedTraversal, PLAYLIST_TYPE, traversalFinished, traversalSkipped, traversalStarted } from "./traversal.mts"
import type { ReportedErrorType, ErrorDescriptionType } from "./error_list.mts"
import { unEntity, DuplicatedValue, parameterCheck, HexOrDecValue, DefaultProperty, HasProperty } from "./utils.mts"
import { isDataURI, isPostcode, isASCII, isHTTPURL, isHTTPPathURL, isRTSPURL, isTAGURI, isUUIDformat, isDomainName } from "./pattern_checks.mts"
import { checkValidLogos, serviceImageKind } from "./related_material_checks.mts"
import { sl_InvalidHrefValue, InvalidURL, DeprecatedElement, keys, InvalidCountryCode, CStermUsage } from "./common_errors.mts"
import { mlLanguage, checkLanguage, checkXMLLangs, GetNodeLanguage } from "./multilingual_element.mts"
import { checkAttributes, checkTopElementsAndCardinality, SchemaCheck, SchemaVersionCheck, SchemaLoad } from "./schema_checks.mts"
import document_logger from "./logger.mts"
import { ValidateLanguage } from "./IANA_languages.mts"
import {
	LoadGenres,
	LoadVideoCodecCS,
	LoadAudioCodecCS,
	LoadAccessibilityPurpose,
	LoadAudioPurpose,
	LoadSubtitleCarriages,
	LoadSubtitleCodings,
	LoadSubtitlePurposes,
	LoadAudioConformanceCS,
	LoadVideoConformanceCS,
	LoadAudioPresentationCS,
	LoadRecordingInfoCS,
	LoadPictureFormatCS,
	LoadColorimetryCS,
	LoadServiceTypeCS,
	LoadLanguages,
	LoadCountries,
	LoadLinkedApplicationCS,
	LoadDeviceTypes,
} from "./classification_scheme_loaders.mts"
import CheckAccessibilityAttributes from "./accessibility_attributes_checks.mts"
import { DASH_IF_Content_Protection_List, UUID_type, CA_SYSTEM_ID_REGISTRY, KnownDRMScheme, KnownCASystemID } from "./identifiers.mts"
import { CheckDelivery } from "./slr_check.mts"
import { LoadMarkets, MARKET_DEFAULTS } from "./markets.mts"
import {
	checkLCNRangeRequired,
	checkDirectTuning,
	checkDisplayNameRequired,
	checkIcecastContentType,
	checkInControlReference,
	checkMarketPostcodes,
	checkOriginalNetworkId,
	checkServiceLogoRequired,
	checkServiceRequirements,
	checkTerrestrialBroadcastOnly,
	marketRule,
	marketSummary,
	newestPermitted,
	refusedRevision,
} from "./market_checks.mts"
import { LoadSLschemas, SL_GetSchema, SL_SchemaVersion, SL_SchemaSpecVersion, isA177specification_URN, isContentFinishedBanner, isOutScheduleHours } from "./sl_data_versions.mts"
import { validServiceControlApplication, validServiceInstanceControlApplication, validServiceUnavailableApplication, validDASHcontentType } from "./sl_data_versions.mts"
import {
	validOutScheduleHours,
	validContentFinishedBanner,
	validServiceListLogo,
	validServiceListAgreementApp,
	validServiceLogo,
	validServiceBanner,
	validContentGuideSourceLogo,
} from "./sl_data_versions.mts"
import { ValidateCMCDinDASH } from "./CMCDv2.mts"
import { CMCD_custom_stats, LoadKnownCustomKeysRegistry } from "./CMCD_custom_keys.mts"
import { CheckExtension, EXTENSION_LOCATION_SERVICE_ELEMENT, EXTENSION_LOCATION_DASH_INSTANCE, EXTENSION_LOCATION_OTHER_DELIVERY } from "./extension_check.mts"
import { ValidateAnySignaturePolicy } from "./related_material_checks.mts"
import { checkReferencedResource, checkSignedResponse, digestsOf, retrieveResource, signaturePolicyOf } from "./resource_checks.mts"
import { recordImage, recordInlineImage } from "./image_details.mts"
import { readImageInfo } from "./image_format.mts"
import { measurePixels } from "./image_pixels.mts"
import { checkConnection } from "./TLS_checks.mts"
import type { ValidationOptions } from "./safe_fetch.mts"
import { ValidateSignaturePolicies } from "./signature_policies.mts"
import type { SignaturePolicy } from "./certificate_utils.mts"

import ContentGuideCheck, { CG_REQUEST_SCHEDULE_NOWNEXT, CG_REQUEST_SCHEDULE_TIME, CG_REQUEST_BS_CATEGORIES, type CG_Validator_Options } from "./cg_check.mts"
import {
	allowTraversal,
	currentFetchPolicy,
	currentMarket,
	currentRequest,
	currentValidation,
	setDocumentRevision,
	deferRetrieval,
	deferTask,
	imageColours,
	retrieveTraversal,
	safeFetch,
	setSignaturePolicies,
	ValidationScope,
} from "./safe_fetch.mts"
import { COVERAGE_TOLERANCE_MS, DAY_STATES, scheduleCoverage } from "./schedule_coverage.mts"
import { checkImageVariant, checkImageVariantRevision, refusedImageVariant, urlImageVariant, withImageVariant, withoutImageVariant } from "./image_variants.mts"
import { checkImagePixels, inlineDataOf } from "./image_checks.mts"
import { checkServiceListResponse, documentResponseOf, reportNoRequest } from "./request_checks.mts"
import type { DocumentResponse } from "./request_checks.mts"
import { checkUrlStandardVersion } from "./standard_version.mts"
import { checkManifestRatings, retrieveManifestRatings } from "./manifest_ratings.mts"
import { checkDocumentUrlLength, checkOutermostUrlLength } from "./URL_length.mts"
import { checkAgainstOffering } from "./offering_checks.mts"
import type { ServiceListOfferingValues } from "./offering_checks.mts"
import type { DayCoverage, DayState, ServiceCoverage } from "./schedule_coverage.mts"

/**
 * determines if the identifer provided complies with the requirements for a service identifier
 * at this stage only IETF RFC 4151 TAG URIs are permitted
 *
 * @param {string} identifier    The service identifier
 * @returns {boolean} true if the service identifier complies with the specification otherwise false
 */
const validServiceIdentifier = (identifier: string) => isTAGURI(identifier)
const validServiceListIdentifier = (identifier: string) => isTAGURI(identifier)

/**
 * Create a label for the optional language and value provided
 * @param {XmlElement} pkg
 * @param {string}     lang
 * @returns {string}
 */
const localizedSubscriptionPackage = (pkg: XmlElement, lang?: string): string => `${pkg.content}/lang=${lang ? lang : mlLanguage(pkg)}`

/**
 * Construct	 an error message an unspecifed target region is used
 *
 * @param {string} region      The unspecified target region
 * @param {string} loc         The location of the element
 * @param {string} errCode     The error code to be reported
 * @param {XmlElement} element The element using an undefined region if
 * @param {string} clause      The specification clause of the TargetRegion
 */
const UnspecifiedTargetRegion = (region: string, loc: string, errCode: string, element: XmlElement, clause: string): ReportedErrorType => ({
	code: errCode,
	clause,
	message: `${loc} has an unspecified ${dvbi.e_TargetRegion.elementize()} ${region.quote()}`,
	key: "target region",
	fragment: element,
})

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

const isValidApplicationType = (type: string): boolean => validApplicationTypes.includes(type)

const RMErrorDescription = (code: string, elem: string, table: string | number): ErrorDescriptionType => ({
	code: code,
	description: `The application type indicated by the specified ${dvbi.a_href.attribute()} value is not permitted in a ${elem.elementize()}. Refer to the semantic defintiion of ${dvbi.e_RelatedMaterial.elementize()} in table ${table} of A177.`,
})

const synopsisLengthError = (ElementName: string, label: string, length: number): string =>
	`length of ${`${tva.a_length.attribute(ElementName)}=${label.quote()}`.elementize()} exceeds ${length} characters`

const synopsisToShortError = (ElementName: string, label: string, length: number): string =>
	`length of ${`${tva.a_length.attribute(ElementName)}=${label.quote()}`.elementize()} is less than ${length} characters`

const singleLengthLangError = (ElementName: string, length: string, lang: string): string =>
	`only a single ${ElementName.elementize()} is permitted per length (${length}) and language (${lang})`

// HDR DMI terms are in the 2.3 series
const isHDRDMISystem = (CSterm: string): boolean => CSterm.substring(CSterm.lastIndexOf(":") + 1).startsWith("2.3.")

// a content finished image (HowRelatedCS term 1000.2) was added in A177r1: the HowRelatedCS of A177r0 does not have it
const CONTENT_FINISHED_R0_CLAUSE = "A177r0 clause 7.3.1"
const CONTENT_FINISHED_R0_DESCRIPTION = "The HowRelatedCS of A177r0 defines the terms 1000.1, 1001.1, 1001.2 and 1002.1. The content finished image (1000.2) was added in A177r1."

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

const LCN_TABLE_NO_TARGETREGION: string = "unspecifiedRegion",
	LCN_TABLE_NO_SUBSCRIPTION: string = "unspecifiedPackage"

const SERVICE_LIST_RM: string = "service list"
const SERVICE_RM: string = "service"
const SERVICE_INSTANCE_RM: string = "service instance"
const CONTENT_GUIDE_RM: string = "content guide"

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

type FoundRegion = {
	countries: string[]
	region: string
	selectable: boolean
	used: boolean
	line: number
}

export class FoundDocumentItems {
	knownRegionIDs: FoundRegion[]
	signaturePolicies: Map<string, SignaturePolicy> // the signature policies defined in the document, by @policyId
	declaredAudioLanguages: { language: string; used: boolean; fragment: XmlElement }[]
	declaredSubscriptionPackages: Set<string>
	knownServices: Set<string>
	ContentGuideSourceIDs: Set<string>
	thisServiceListId: string | null
	definesPolicies: boolean
	directSatScan: {
		provisionedInstances: XmlElement[]
		unprovisionedInstances: XmlElement[]
	}

	constructor(document_defines_policies: boolean) {
		this.knownRegionIDs = []
		this.signaturePolicies = new Map<string, SignaturePolicy>()
		this.declaredAudioLanguages = []
		this.declaredSubscriptionPackages = new Set<string>()
		this.knownServices = new Set<string>()
		this.ContentGuideSourceIDs = new Set<string>()
		this.thisServiceListId = null
		this.directSatScan = { provisionedInstances: [], unprovisionedInstances: [] }

		this.definesPolicies = document_defines_policies
	}
}

import ISOCountries from "./ISO_countries.mts"
import IANAlanguages from "./IANA_languages.mts"
import ClassificationScheme from "./classification_scheme.mts"

import type { LoadOptions, StatsType } from "./globals.mts"
export type ValidatorOptions = LoadOptions & {
	accessibilities?: ClassificationScheme
	appfmts?: ClassificationScheme
	audiofmts?: ClassificationScheme
	audiopres?: ClassificationScheme
	audiopurps?: ClassificationScheme
	credits?: ClassificationScheme
	countries?: ISOCountries
	genres?: ClassificationScheme
	languages?: IANAlanguages
	ratings?: ClassificationScheme
	stcarriage?: ClassificationScheme
	stcodings?: ClassificationScheme
	stpurposes?: ClassificationScheme
	videofmts?: ClassificationScheme
	devicetypes?: ClassificationScheme
	aitcheck?: XmlAitCheck // validates the XML AITs that the documents refer to (issue #134)
	plcheck?: PlaylistCheck // validates the playlists that DASH service instances refer to (issue #174)
}

// the choices of a service list validation (see ValidationRequest). For a service list reached by traversal, the choices of
// the validation that traversed into it are used
// the choices of the validation, and the URL and the response that this service list was retrieved from (for the image
// variants a market requires, issue #153, and the Content-Type of the response, issue #172), which are values of this document
// offering: the ServiceListOffering of the registry that the service list was traversed from (issue #233)
export type SL_Validator_Options = ValidationOptions & { documentUrl?: string; documentResponse?: DocumentResponse; offering?: ServiceListOfferingValues }

export default class ServiceListCheck {
	#numRequests: number
	#knownLanguages: IANAlanguages
	#allowedGenres: ClassificationScheme
	#allowedVideoSchemes: ClassificationScheme
	#allowedAudioSchemes: ClassificationScheme
	#knownCountries: ISOCountries
	#audioPresentations: ClassificationScheme
	#accessibilityPurposes: ClassificationScheme
	#audioPurposes: ClassificationScheme
	#subtitleCarriages: ClassificationScheme
	#subtitleCodings: ClassificationScheme
	#subtitlePurposes: ClassificationScheme
	#allowedPictureFormats: ClassificationScheme
	#allowedColorimetry: ClassificationScheme
	#allowedServiceTypes: ClassificationScheme
	#allowedAudioConformancePoints: ClassificationScheme
	#allowedVideoConformancePoints: ClassificationScheme
	#allowedApplicationTypes: ClassificationScheme
	#allowedDeviceTypes: ClassificationScheme
	#RecordingInfoCSvalues: ClassificationScheme

	#content_guide_validator?: ContentGuideCheck
	#aitCheck?: XmlAitCheck
	#playlistCheck?: PlaylistCheck

	constructor(opts: ValidatorOptions, cg_checker?: ContentGuideCheck) {
		DefaultProperty(opts, "useURLs", false)
		DefaultProperty(opts, "async", true)
		DefaultProperty(opts, "verbose", true)

		LoadSLschemas(opts)
		LoadMarkets(opts)

		this.#numRequests = 0

		this.#knownCountries = opts?.countries || LoadCountries(opts)
		this.#knownLanguages = opts?.languages || LoadLanguages(opts)

		if (opts.verbose) console.log(chalk.yellow.underline("SL: loading classification schemes..."))
		this.#accessibilityPurposes = opts?.accessibilities || LoadAccessibilityPurpose(opts)
		this.#allowedAudioSchemes = opts?.audiofmts || LoadAudioCodecCS(opts)
		this.#audioPresentations = opts?.audiopres || LoadAudioPresentationCS(opts)
		this.#audioPurposes = opts?.audiopurps || LoadAudioPurpose(opts)
		this.#allowedGenres = opts?.genres || LoadGenres(opts)
		this.#subtitleCarriages = opts?.stcarriage || LoadSubtitleCarriages(opts)
		this.#subtitleCodings = opts?.stcodings || LoadSubtitleCodings(opts)
		this.#subtitlePurposes = opts?.stpurposes || LoadSubtitlePurposes(opts)
		this.#allowedVideoSchemes = opts?.videofmts || LoadVideoCodecCS(opts)
		this.#allowedApplicationTypes = opts?.appfmts || LoadLinkedApplicationCS(opts)
		this.#allowedDeviceTypes = opts?.devicetypes || LoadDeviceTypes(opts)

		this.#allowedPictureFormats = LoadPictureFormatCS(opts)
		this.#allowedColorimetry = LoadColorimetryCS(opts)
		this.#allowedServiceTypes = LoadServiceTypeCS(opts)

		this.#allowedAudioConformancePoints = LoadAudioConformanceCS(opts)
		this.#allowedVideoConformancePoints = LoadVideoConformanceCS(opts)
		this.#RecordingInfoCSvalues = LoadRecordingInfoCS(opts)

		LoadKnownCustomKeysRegistry(opts)

		this.#content_guide_validator = cg_checker
		this.#aitCheck = opts?.aitcheck
		this.#playlistCheck = opts?.plcheck
	}

	stats(): StatsType {
		const res: StatsType = {}
		res.numRequests = this.#numRequests
		res.numKnownCountries = this.#knownCountries?.count()
		this.#knownLanguages?.stats(res)

		res.numAccessibilityPurposes = this.#accessibilityPurposes?.count()
		res.numAllowedAudioSchemes = this.#allowedAudioSchemes?.count()
		res.numAudioPresentations = this.#audioPresentations?.count()
		res.numAudioPurporses = this.#audioPurposes?.count()
		res.numAllowedGenres = this.#allowedGenres?.count()
		res.numSubtitleCariages = this.#subtitleCarriages?.count()
		res.numSubtitleCodings = this.#subtitleCodings?.count()
		res.numSubtitlePurposes = this.#subtitlePurposes?.count()
		res.numAllowedVideoSchemes = this.#allowedVideoSchemes?.count()
		res.numAllowedApplicationTypes = this.#allowedApplicationTypes?.count()

		res.numAllowedPictureFormats = this.#allowedPictureFormats?.count()
		res.numAllowedColorimetry = this.#allowedColorimetry?.count()
		res.numAllowedServiceTypes = this.#allowedServiceTypes?.count()

		res.numAllowedVideoConformancePoints = this.#allowedVideoConformancePoints?.count()
		res.numAllowedAudioConformancePoints = this.#allowedAudioConformancePoints?.count()
		res.numRecordingInfoValues = this.#RecordingInfoCSvalues?.count()

		CMCD_custom_stats(res)
		return res
	}

	langs(sort: boolean): Record<string, string[]> {
		return this.#knownLanguages.loadedLanguages(sort)
	}

	/**
	 * parses the region element, checks the values and adds it and its children (through recursion) to the linear list of region ids
	 *
	 * @param {XmlElement} Region           The <Region> element to process
	 * @param {number}    depth            The current depth in the hierarchial structure of regions
	 * @param {FoundDocumentItems}      documentInfo
	 *                       knownRegionIDs The list of region IDs that have been found
	 * @param {string[] | null} countries
	 * @param {ErrorList}  errs             The class where errors and warnings relating to the service list processing are stored
	 */
	/*private*/ #addRegion(Region: XmlElement, depth: number, documentInfo: FoundDocumentItems, countries: string[] | null, errs: ErrorList) {
		if (!parameterCheck("addRegion", Region, dvbi.e_Region, errs, "AR000")) return

		const schemaVersion = SL_SchemaVersion(Region.documentNamespace())
		const regionID = Region.attrAnyNsValueOr(dvbi.a_regionID)
		const displayRegionID = regionID ? regionID.quote() : '"noID"'
		let countriesSpecified: string[] = []
		const countryCodesSpecified = Region.attrAnyNs(dvbi.a_countryCodes)

		if (depth != 0 && countryCodesSpecified && schemaVersion < slVersions.r5)
			errs.addError({
				code: "AR032",
				message: `${dvbi.a_countryCodes.attribute(Region.name)} not permitted for sub-region ${displayRegionID}`,
				key: "ccode in subRegion",
				line: Region.line,
				clause: "A177r8 clause 5.6.2.1, table 38",
				description: "@countryCodes gives the list of countries that make up a top level region. A sub-region is within the countries of its parent region.",
			})

		if (countryCodesSpecified) {
			countriesSpecified = countryCodesSpecified.value.split(",")
			if (countriesSpecified) {
				const countriesList = new Set<string>()
				countriesSpecified.forEach((country) => {
					if (DuplicatedValue(countriesList, country))
						errs.addError({
							code: "AR034",
							message: `country code ${country.quote()} specified more than once for region ${displayRegionID}`,
							key: "duplicated country code",
							line: Region.line,
							clause: "A177r8 clause 5.6.2.1, table 38",
							description: "@countryCodes gives the list of countries that make up the region: each country is given once.",
						})
					else if (!this.#knownCountries.isISO3166code(country))
						errs.addError({
							code: "AR033",
							message: `invalid country code (${country}) for region ${displayRegionID}`,
							key: keys.k_InvalidCountryCode,
							line: Region.line,
							clause: "A177r8 clause 5.6.2.1, table 38",
							description: "@countryCodes gives the list of countries that make up the region, as ISO 3166 country codes.",
						})
				})
			}
		} else countriesSpecified = countries as string[]

		if (schemaVersion >= slVersions.r4) {
			const Region_selectable = Region.attrAnyNs(dvbi.a_selectable)
			const selectable = Region_selectable ? Region_selectable.value == "true" : true

			if (!selectable && !Region.hasChild(dvbi.e_Region))
				errs.addError({
					code: "AR011",
					message: "leaf subregion must be selectable",
					key: "not selectable",
					line: Region.line,
					clause: "A177r8 clause 5.6.2.1",
					description:
						"Regions at the lowest levels, i.e. regions that are leaves in the region list tree structure, shall always be selectable to prevent navigation in user interfaces leading to no selectable region.",
				})

			if (regionID) {
				if (documentInfo.knownRegionIDs?.find((r) => r.region == regionID) != undefined)
					errs.addError({
						code: "AR012",
						message: `Duplicate ${dvbi.a_regionID.attribute()} ${displayRegionID}`,
						key: `duplicate ${dvbi.a_regionID.attribute()}`,
						line: Region.line,
						clause: "A177r8 clause 5.6.2.1, table 38",
						description: "@regionID is a unique identifier used to identify the region within a Service List XML document.",
					})
				else
					documentInfo.knownRegionIDs.push({
						countries: countriesSpecified,
						region: regionID,
						selectable: selectable,
						used: false,
						line: Region.line,
					})
			} else
				errs.addError({
					code: "AR013",
					message: `${dvbi.a_regionID.attribute()} is required`,
					key: `no ${dvbi.a_regionID.attribute()}`,
					line: Region.line,
					clause: "A177r8 clause 5.6.2.1, table 38",
					description: "@regionID is a unique identifier used to identify the region within a Service List XML document, and is mandatory.",
				})
		} else {
			if (regionID) {
				if (documentInfo.knownRegionIDs.find((r) => r.region == regionID) != undefined)
					errs.addError({
						code: "AR021",
						message: `Duplicate ${dvbi.a_regionID.attribute()} ${displayRegionID}`,
						key: `duplicate ${dvbi.a_regionID.attribute()}`,
						line: Region.line,
						clause: "A177r8 clause 5.6.2.1, table 38",
						description: "@regionID is a unique identifier used to identify the region within a Service List XML document.",
					})
				else
					documentInfo.knownRegionIDs.push({
						countries: countriesSpecified,
						region: regionID,
						selectable: true, // in A177r3 and earlier, all regions are selectable
						used: false,
						line: Region.line,
					})
			} else
				errs.addError({
					code: "AR020",
					message: `${dvbi.a_regionID.attribute()} is required`,
					key: `no ${dvbi.a_regionID.attribute()}`,
					line: Region.line,
					clause: "A177r8 clause 5.6.2.1, table 38",
					description: "@regionID is a unique identifier used to identify the region within a Service List XML document, and is mandatory.",
				})
		}

		if (depth > dvbi.MAX_SUBREGION_LEVELS)
			errs.addError({
				code: "AR031",
				message: `${dvbi.e_Region.elementize()} depth exceeded (>${dvbi.MAX_SUBREGION_LEVELS}) for sub-region ${displayRegionID}`,
				key: "region depth exceeded",
				line: Region.line,
				clause: "A177r8 clause 5.6.2.1",
				description: "A region list hierarchy shall consist of up to four levels in total: countries, and primary, secondary and tertiary sub-regions.",
			})

		checkXMLLangs(dvbi.e_RegionName, `${dvbi.a_regionID.attribute(dvbi.e_Region)}=${displayRegionID}`, Region, errs, "AR041")

		// <Region><Postcode>
		Region.forEachNamedChildElement(dvbi.e_Postcode, (Postcode) => {
			if (!isPostcode(Postcode.content))
				// this should not happen as <Postcode> value is checked in the schema
				errs.addError({
					code: "AR051",
					message: `${Postcode.content.quote()} is not a valid postcode`,
					key: "invalid postcode",
					fragment: Postcode,
					clause: "A177r8 clause 5.6.2.1, table 38",
					description:
						'A Postcode defines the geographical location of the region. A wildcard "*" matches one or more alphanumeric characters, and shall only be used once within a single wildcard postcode string.',
				})
		})
		// a market can give the format of its postcodes (#139)
		checkMarketPostcodes(Region, errs)
		Region.forEachNamedChildElement(dvbi.e_Region, (RegionChild) => this.#addRegion(RegionChild, depth + 1, documentInfo, countriesSpecified, errs))
	}

	/**
	 * checks the device types an application is for (MediaUri@deviceType, A177r8 second edition clause 5.2.3.1, #132): each
	 * is a term of DeviceTypeCS (clause D.7) or of another scheme, and none is given twice
	 *
	 * @param {XmlElement} MediaUri  The <MediaUri> of the application
	 * @param {ErrorList}  errs      The class where errors and warnings relating to the service list processing are stored
	 */
	/*private*/ #checkDeviceTypes(MediaUri: XmlElement, errs: ErrorList): void {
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
			else if (this.#allowedDeviceTypes.has(deviceType)) return
			else if (this.#allowedDeviceTypes.hasScheme(deviceType))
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
	/*private*/ #checkLinkedApplications(parent: XmlElement, Location: string, errs: ErrorList): void {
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
	 * @param {XmlElement} MediaLocator  The <MediaLocator> subelement (a libxmls object tree) of the <RelatedMaterial> element
	 * @param {string}     Location      The printable name used to indicate the location of the <RelatedMaterial> element being checked. used for error reporting
	 * @param {string}     AppType       The type of application being checked, from HowRelated@href
	 * @param {FoundDocumentItems} documentInfo
	 *              signaturePolicies    Signature Verification policies defined in this service list
	 * @param {ErrorList}  errs          The class where errors and warnings relating to the service list processing are stored
	 */
	/*private*/ #checkSignalledApplication(MediaLocator: XmlElement, Location: string, AppType: string, documentInfo: FoundDocumentItems, errs: ErrorList) {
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
			if (SL_SchemaVersion(MediaUri.documentNamespace()) >= slVersions.r8) this.#checkDeviceTypes(MediaUri, errs)
			checkReferencedResource(MediaUri, documentInfo, errs, { digest: "SA015", policy: "SA021" })
			checkInControlReference(MediaUri, AppType, errs)
			if (MediaUri_contentType == dvbi.XML_AIT_CONTENT_TYPE) this.#validateReferencedAit(MediaUri, AIT_ROLE_LINKED, errs, { linkedApplicationType: AppType })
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
	 * validate an XML AIT that the document refers to, when the request asks for it (aits) and the server offers XML AIT
	 * validation (issue #134)
	 *
	 * @param {XmlElement}    element    the element whose content is the URL of the AIT
	 * @param {string}        role       how the AIT is used (linked, deeplink or template)
	 * @param {ErrorList}     errs       the results of this document
	 * @param {AIT_Reference} reference  what this document says about the AIT
	 */
	/*private*/ #validateReferencedAit(element: XmlElement, role: string, errs: ErrorList, reference: AIT_Reference = {}): void {
		const url = element.content.trim()
		if (this.#aitCheck && currentRequest().aits && isHTTPURL(url)) this.#aitCheck.validateReferencedAit(element, url, role, errs, reference)
	}

	/**
	 * determines if the identifer provided refers to a valid application launching method signalled in a service
	 *
	 * @param {XmlElement} HowRelated     The service identifier
	 * @param {number}    schemaVersion  The schema version of the XML document
	 * @returns {boolean} true if this is a valid application launching method else false
	 */
	/*private*/ #validServiceApplication(HowRelated: XmlElement, schemaVersion: A177Revision): boolean {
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
	/*private*/ #validServiceInstanceApplication(HowRelated: XmlElement, schemaVersion: A177Revision): boolean {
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
	/*private*/ #checkSingleImageRelatedMaterial(parent: XmlElement, Location: string, errs: ErrorList, errCode: string): void {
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
	/*private*/ #checkAgreementApplications(ServiceList: XmlElement, errs: ErrorList, errCode: string): void {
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
	 * @param {XmlElement} RelatedMaterial   The <RelatedMaterial> element (a libxmls object tree) to be checked
	 * @param {string}     Location          The printable name used to indicate the location of the <RelatedMaterial> element being checked. used for error reporting
	 * @param {string}     LocationType      The type of element containing the <RelatedMaterial> element. Different validation rules apply to different location types
	 * @param {FoundDocumentItems} documentInfo
	 *                  signaturePolicies    Signature Verification policies defined in this service list
	 * @param {ErrorList}  errs              The class where errors and warnings relating to the service list processing are stored
	 * @param {string}     errCode           The prefix to use for any errors found
	 * @returns {string} an href value if valid, else ""
	 */
	/*private*/ #validateRelatedMaterial(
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
						MediaLocators.forEach((locator) => this.#checkSignalledApplication(locator, Location, rc, documentInfo, errs))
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
					} else if (this.#validServiceApplication(HowRelated, SL_SchemaVersion(documentNamespace))) {
						rc = HowRelated_href
						MediaLocators.forEach((locator) => this.#checkSignalledApplication(locator, Location, rc, documentInfo, errs))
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
					else if (this.#validServiceInstanceApplication(HowRelated, SL_SchemaVersion(documentNamespace))) {
						rc = HowRelated_href
						MediaLocators.forEach((locator) => this.#checkSignalledApplication(locator, Location, rc, documentInfo, errs))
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
					AccessibilityPurposeCS: this.#accessibilityPurposes,
					VideoCodecCS: this.#allowedVideoSchemes,
					AudioCodecCS: this.#allowedAudioSchemes,
					SubtitleCarriageCS: this.#subtitleCarriages,
					SubtitleCodingFormatCS: this.#subtitleCodings,
					SubtitlePurposeTypeCS: this.#subtitlePurposes,
					AudioPresentationCS: this.#audioPresentations,
					KnownLanguages: this.#knownLanguages,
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
	/*private*/ #hasSignalledApplication(node: XmlElement): boolean {
		if (!node) return false
		const schemaVersion = SL_SchemaVersion(node.documentNamespace())
		let found = false
		node.forEachNamedChildElement(tva.e_RelatedMaterial, (elem) => {
			const hr = elem.getAnyNs(tva.e_HowRelated)
			if (!found && hr && this.#validServiceApplication(hr, schemaVersion)) found = true
		})
		return found
	}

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
	/*private*/ #reportScheduleCoverage(coverage: ServiceCoverage, errs: ErrorList): void {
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
	 * @param {XmlElement} source        The <ContentGuideSource> element to be checked
	 * @param {string} loc           The 'location' in the XML document of the element being checked, if unspecified then this is set to be the name of the parent element
	 * @param  {FoundDocumentItems} documentInfo
	 *                signaturePolicies Signature Verification policies defined in this service list
	 * @param {ErrorList}  errs          Errors found in validaton
	 * @param {string}     errCode       Error code prefix to be used in reports
	 */
	/*private*/ #validateAContentGuideSource(source: XmlElement, loc: string, documentInfo: FoundDocumentItems, errs: ErrorList, errCode: string): void {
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
			this.#validateRelatedMaterial(RelatedMaterial, loc, CONTENT_GUIDE_RM, documentInfo, errs, `${errCode}-3`)
		)
		this.#checkSingleImageRelatedMaterial(source, loc, errs, `${errCode}-3-60`)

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
	/* private */ #GetLanguage(node: XmlElement | null, parentLang: string, isRequired: boolean, errs: ErrorList, errCode: string): string | null {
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
	/*private*/ #ValidateSynopsisType(Element: XmlElement, ElementName: string, permittedLengths: string[], parentLanguage: string, errs: ErrorList, errCode: string) {
		// the descriptions of a Service or a TestService, which has the same type (issue #235)
		if (!parameterCheck("ValidateSynopsisType", Element, [dvbi.e_Service, dvbi.e_TestService], errs, `${errCode}-a`)) return

		const briefLangs = new Set<string>(),
			shortLangs = new Set<string>(),
			mediumLangs = new Set<string>(),
			longLangs = new Set<string>(),
			extendedLangs = new Set<string>()
		const ERROR_KEY = "synopsis"
		Element.forEachNamedChildElement(ElementName, (ste) => {
			const synopsisLang = this.#GetLanguage(ste, parentLanguage, false, errs, `${errCode}-2`)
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

	/**
	 * Determine if the specified node includes a RelatedMaterial element with the provided application type and format
	 * @param {XmlElement} node         The elements whose <RelatedMaterial> elements are to be checked
	 * @param {string}     href         The type of application to look for
	 * @param {string}     contentType  The format of the application to look for
	 * @returns {boolean} true if the node contains an application with the indicated type, otherwise false
	 */
	/*private*/ #hasServiceApplication(node: XmlElement, href: string, contentType: string): boolean {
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

	/**
	 * validate a ServiceInstance element
	 *
	 * @param {XmlElement} ServiceInstance               the service instance element to check
	 * @param {string}     thisServiceId                 the identifier of the service
	 * @param {FoundDocumentItems} documentInfo
	 *                     declaredSubscriptionPackages  subscription packages that are declared in the service list
	 *                     declaredAudioLanguages        audio langiages defined as being used in the service list
	 * @param {ErrorList}  errs                          errors found in validaton
	 */
	/*private*/ #validateServiceInstance(ServiceInstance: XmlElement, thisServiceId: string, documentInfo: FoundDocumentItems, errs: ErrorList) {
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
			const foundHref = this.#validateRelatedMaterial(RelatedMaterial, `service instance of ${thisServiceId.quote()}`, SERVICE_INSTANCE_RM, documentInfo, errs, "SI020")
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
						if (contentType && this.#hasServiceApplication(ServiceInstance.parent as XmlElement, foundHref, contentType))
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
		this.#checkSingleImageRelatedMaterial(ServiceInstance, `service instance of ${thisServiceId.quote()}`, errs, "SI020-60")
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
		if (SL_SchemaVersion(documentNamespace) >= slVersions.r8) this.#checkLinkedApplications(ServiceInstance, `service instance of ${thisServiceId.quote()}`, errs)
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
								const found = this.#allowedAudioSchemes.has(child_href)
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
							if (child_href && !this.#audioPresentations.has(child_href))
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
				if (SL_SchemaVersion(documentNamespace) > slVersions.r4)
					errs.addError(DeprecatedElement(conf, SL_SchemaSpecVersion(slVersions.r4), "SI062", "A177r8 clause 5.5.5, table 18"))
				const conf_href = conf.attrAnyNsValueOr(dvbi.a_href)
				if (conf_href && !this.#allowedAudioConformancePoints.isLeaf(conf_href))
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
							if (child_href && !this.#allowedVideoSchemes.has(child_href))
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
							if (child_href && !this.#allowedPictureFormats.has(child_href))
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
							if (child_href && !this.#allowedColorimetry.isLeaf(child_href))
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
					if (!this.#allowedVideoConformancePoints.isLeaf(conformanceVal))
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
						AccessibilityPurposeCS: this.#accessibilityPurposes,
						VideoCodecCS: this.#allowedVideoSchemes,
						AudioCodecCS: this.#allowedAudioSchemes,
						SubtitleCarriageCS: this.#subtitleCarriages,
						SubtitleCodingFormatCS: this.#subtitleCodings,
						SubtitlePurposeTypeCS: this.#subtitlePurposes,
						AudioPresentationCS: this.#audioPresentations,
						KnownLanguages: this.#knownLanguages,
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
						if (service && !this.#hasSignalledApplication(service as XmlElement) && !this.#hasSignalledApplication(ServiceInstance)) {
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
					if (uriContentType == playlistType && currentRequest().traverse && this.#playlistCheck && isHTTPURL(uri.content)) {
						const playlistURL = uri.content.trim()
						const plErrs = nestedTraversal(errs, playlistURL, PLAYLIST_TYPE, `Playlist of service ${thisServiceId}`)
						if (plErrs) this.#playlistCheck.validatePlaylist(uri, playlistURL, uriContentType, plErrs)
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
				if (!this.#knownCountries.isISO3166code(DVBTtargetCountry.content))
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
				if (!this.#knownCountries.isISO3166code(DVBCtargetCountry.content))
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

	#getContentGuideById(ServiceList: XmlElement | null, CGid: string | undefined): XmlElement | null {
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

	#getDefaultContentGuide(ServiceList: XmlElement): XmlElement | null {
		return ServiceList == null ? null : ServiceList.getAnyNs(dvbi.e_ContentGuideSource)
	}

	/**
	 * validate a Service or TestService element
	 *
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
	/*private*/ #validateService(service: XmlElement, thisServiceId: string, documentInfo: FoundDocumentItems, errs: ErrorList) {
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
		service.forEachNamedChildElement(dvbi.e_ServiceInstance, (ServiceInstance) => this.#validateServiceInstance(ServiceInstance, thisServiceId, documentInfo, errs))

		//check <TargetRegion>
		const rBuf = new Set<string>()
		service.forEachNamedChildElement(dvbi.e_TargetRegion, (TargetRegion) => {
			const found = documentInfo.knownRegionIDs.find((r) => r.region == TargetRegion.content)
			if (found == undefined)
				errs.addError(UnspecifiedTargetRegion(TargetRegion.content, `service ${thisServiceId.quote()}`, "SL130", TargetRegion, "A177r8 clause 5.5.2, table 15"))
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
			this.#validateRelatedMaterial(RelatedMaterial, `service ${thisServiceId.quote()}`, SERVICE_RM, documentInfo, errs, "SL150")
		)
		this.#checkSingleImageRelatedMaterial(service, `service ${thisServiceId.quote()}`, errs, "SL150-60")
		// @deviceType and the rule for several applications are from A177r8 (clause 5.2.3.1, #132)
		if (SL_SchemaVersion(service.documentNamespace()) >= slVersions.r8) this.#checkLinkedApplications(service, `service ${thisServiceId.quote()}`, errs)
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
			} else if (Genre_value && !this.#allowedGenres.has(Genre_value))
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
			if (ServiceType_href && !this.#allowedServiceTypes.has(ServiceType_href))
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
		this.#ValidateSynopsisType(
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
			if (RI_href && !this.#RecordingInfoCSvalues.has(RI_href))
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
		if (sCG) this.#validateAContentGuideSource(sCG, `${dvbi.e_ContentGuideSource.elementize()} in service ${thisServiceId}`, documentInfo, errs, "SL190")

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

		if (this.#content_guide_validator != undefined && currentRequest().traverse) {
			const myContentGuide = sCG ?? this.#getContentGuideById(service.parent as XmlElement, sCGref?.content) ?? this.#getDefaultContentGuide(service.parent as XmlElement)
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
						this.#content_guide_validator.validateContentGuide(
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
								this.#content_guide_validator.validateContentGuide(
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
					if (serviceID && first) deferTask(async () => this.#reportScheduleCoverage(coverage.evaluate(), errs))
				}
				// valudate boxset categories via GroupInfoEndpoint, either global or with service id specified
				if (giEpURL) {
					if (serviceID) {
						//						const BSCategoriesSvcURL = `${giEpURL}categories?sid=${serviceID}&page_size=all`
						const BSCategoriesSvcURL = withImageVariant(`${giEpURL}categories?sid=${serviceID}`)
						const cg_errors = nestedTraversal(errs, BSCategoriesSvcURL, CG_REQUEST_BS_CATEGORIES, `Boxset Categories for ${serviceID}`)
						if (cg_errors)
							this.#content_guide_validator.validateContentGuide(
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
						this.#content_guide_validator.validateContentGuide(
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
				if (PE_country && !this.#knownCountries.isISO3166code(PE_country)) {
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
							if (!this.#knownCountries.isISO3166code(country))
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

	/*private*/ #ValidateRequirements(Requires: XmlElement, errs: ErrorList, errCode: string) {
		if (!parameterCheck("ValidateRequirements", Requires, dvbi.e_Requires, errs, `${errCode}-a`)) return

		const Delivery = Requires.getAnyNs(dvbisld.e_Delivery)
		if (Delivery) CheckDelivery(Delivery, SL_SchemaVersion(Requires.documentNamespace()), this.#allowedApplicationTypes, errs, `${errCode}-10`)

		const extraCaps = Requires.attrAnyNsValueOr(dvbi.a_extraCapabilities)
		if (extraCaps)
			extraCaps.split(" ").forEach((capability) => {
				if (!this.#allowedAudioSchemes.has(capability) && !this.#allowedVideoSchemes.has(capability) && !KnownDRMScheme(capability)) {
					errs.addError({
						type: WARNING,
						code: `${errCode}-30`,
						line: Requires.line,
						message: `the value ${capability.quote()} is not a term from the audio codecs scheme or the video codecs scheme or a known DRM System identifier`,
						key: "unknown capability",
						clause: "A177r8 clause 5.5.31, table 37j",
						description:
							"Table 37j gives the capability identifiers: the UUID of a DRM System Identifier, or a value of the urn:dvb:metadata:cs:VideoCodecCS or urn:dvb:metadata:cs:AudioCodecCS classification scheme.",
					})
				}
			})
	}

	/*private*/ #doSchemaVerification(ServiceList: XmlDocument, errs: ErrorList, errCode: string, report_schema_version: boolean = true): boolean {
		// a market can have its own schema for the revision (issue #119)
		const x = SL_GetSchema(ServiceList.root.namespaceUri, currentMarket(SL_SchemaVersion(ServiceList.root.namespaceUri)))
		if (x && x.schema) {
			SchemaCheck(ServiceList, x.schema, x.filename, errs, `${errCode}:${SL_SchemaVersion(ServiceList.root.namespaceUri)}`)
			if (report_schema_version) SchemaVersionCheck(ServiceList, x.status, errs, `${errCode}:`, newestPermitted(SL_SchemaVersion(ServiceList.root.namespaceUri)))
			return true
		}
		return false
	}

	/**
	 * validate the service list and record any errors
	 *
	 * @param {string}    SLtext      The service list text to be validated
	 * @param {ErrorList} errs        Errors found in validaton
	 * @param {SL_Validator_Options}    options
	 *                      log_prefix            the first part of the logging location (or null if no logging)
	 *                      report_schema_version report the state of the schema in the error/warning list
	 *                      market                the id of the market to validate for (issue #119)
	 *                      traverse              validate referenced DVB-I documents
	 */
	/**
	 * the image variants that the market of the validation requires for service logos (parameter imageVariants.required,
	 * issue #153 phase 2, #139 DE-3). The service list is also requested with each of them (with the image_variant query
	 * parameter of A177r8 clause 5.2.8.2.1), and each service with a service logo in its <Service> must also have one in each
	 * variant (MKT014). A variant that cannot be retrieved, or is not a service list, is MKT015. When images are checked, the
	 * service logos of each variant are retrieved and checked against it (IMV004, IMV005), and one that cannot be retrieved is
	 * MKT016. The variant that the service list itself was requested with is not requested again
	 *
	 * @param {XmlElement} ServiceList  the root of the service list
	 * @param {string}     documentUrl  the URL the service list was retrieved from, if any
	 * @param {ErrorList}  errs         the results of the service list
	 */
	/*private*/ #checkRequiredImageVariants(ServiceList: XmlElement, documentUrl: string | undefined, errs: ErrorList): void {
		const required = currentMarket(SL_SchemaVersion(ServiceList.documentNamespace())).parameters.imageVariants.required ?? []
		if (required.length == 0) return
		const market = currentRequest().market
		const MARKET = "market"
		// the services of a service list, and the service logos of each in its <Service> (as for serviceLogoRequired)
		const servicesOf = (list: XmlElement) => {
			const services = new Map<string, { service: XmlElement; logos: string[] }>()
			for (const name of [dvbi.e_Service, dvbi.e_TestService])
				list.forEachNamedChildElement(name, (service) => {
					const id = service.getAnyNs(dvbi.e_UniqueIdentifier)?.content.trim()
					if (!id) return
					const logos: string[] = []
					service.forEachNamedChildElement(tva.e_RelatedMaterial, (RelatedMaterial) => {
						const HowRelated = RelatedMaterial.getAnyNs(tva.e_HowRelated)
						if (!HowRelated || !validServiceLogo(HowRelated)) return
						RelatedMaterial.forEachNamedChildElement(tva.e_MediaLocator, (MediaLocator) =>
							MediaLocator.forEachNamedChildElement(tva.e_MediaUri, (MediaUri) => {
								if (MediaUri.content.trim().length > 0) logos.push(MediaUri.content.trim())
							})
						)
					})
					services.set(id, { service, logos })
				})
			return services
		}
		const services = servicesOf(ServiceList)
		const withLogos = [...services.entries()].filter(([, s]) => s.logos.length > 0)
		// there is nothing to compare when no service has a service logo (serviceLogoRequired reports that)
		if (withLogos.length == 0) return
		if (!documentUrl || !isHTTPURL(documentUrl)) {
			// without the URL of the service list, it cannot be requested in the variants (issues #163 and #271)
			reportNoRequest([`the service list in the image variants ${required.map((v) => v.quote()).join(", ")} that the market ${market} requires (MKT014-MKT016)`], errs)
			return
		}
		const imagesChecked = currentFetchPolicy().checkImages && currentRequest().images != "no"
		// the colour checks of the service logos of each variant (issue #179)
		const colours = imagesChecked && imageColours(currentRequest().images)
		const validation = currentValidation()
		const own = urlImageVariant(documentUrl),
			base = withoutImageVariant(documentUrl)
		// the service logos of each service in each variant, to compare the light and dark ones (IMV010)
		const logosByVariant = new Map<string, Map<string, string[]>>()
		if (own) logosByVariant.set(own, new Map(withLogos.map(([id, s]) => [id, s.logos])))

		for (const variant of required.filter((v) => v != own)) {
			const url = withImageVariant(base, variant)
			deferRetrieval(
				() => safeFetch(url),
				async ({ response, error }) => {
					const refused = (reason: string) =>
						errs.addError({
							code: "MKT015",
							message: `the service list requested with the image variant ${variant.quote()} (${url}) ${reason}, but the market ${market} requires the service logos in it`,
							line: ServiceList.line,
							key: MARKET,
						})
					if (!response || !response.ok) return refused(response ? `was answered with ${response.status} ${response.statusText}` : `could not be retrieved: ${error}`)
					using SL = SchemaLoad(response.buffer(), new ErrorList(), "MKT015")
					if (!SL || SL.root.name != dvbi.e_ServiceList) return refused("is not a service list")
					const inVariant = servicesOf(SL.root as XmlElement)
					logosByVariant.set(variant, new Map([...inVariant].map(([id, s]) => [id, s.logos])))
					const checked = new Set<string>()
					for (const [id, { service }] of withLogos) {
						const logos = inVariant.get(id)?.logos ?? []
						if (logos.length == 0)
							errs.addError({
								code: "MKT014",
								message: `service ${id.quote()} has a service logo, but none in the image variant ${variant.quote()}${inVariant.has(id) ? "" : " (the service is not in the service list of that variant)"}, which the market ${market} requires`,
								line: service.line,
								key: MARKET,
							})
						if (!imagesChecked) continue
						// the service logos of the variant, each retrieved once in the validation
						// an inline (data:) logo of the variant needs no retrieval: its header, and with the colour checks its pixels,
						// are checked against the variant (issue #179)
						for (const logo of logos.filter((l) => isDataURI(l) && !checked.has(l))) {
							checked.add(logo)
							const content = inlineDataOf(logo)
							if (!content) continue
							const where = `the inline service logo of service ${id.quote()}`
							const info = readImageInfo(content),
								pixels = colours ? await measurePixels(content) : undefined
							checkImageVariant(info, where, service, errs, variant)
							if (pixels) checkImagePixels(pixels, where, service, errs, variant)
							recordInlineImage(info, pixels, { document: url })
						}
						for (const logo of logos.filter((l) => isHTTPURL(l) && !checked.has(l))) {
							checked.add(logo)
							const outcome = await retrieveResource(logo, validation, false, true, colours)
							recordImage(logo, outcome, { document: url })
							if (!outcome.ok || !outcome.image)
								errs.addError({
									code: "MKT016",
									message: `the service logo ${logo} of service ${id.quote()} in the image variant ${variant.quote()} could not be retrieved: ${outcome.error ?? `${outcome.status} ${outcome.statusText}`}`,
									line: service.line,
									key: MARKET,
								})
							else {
								checkImageVariant(outcome.image, `the service logo ${logo} of service ${id.quote()}`, service, errs, variant)
								if (outcome.pixels) checkImagePixels(outcome.pixels, `the service logo ${logo} of service ${id.quote()}`, service, errs, variant)
							}
						}
					}
				}
			)
		}
		// a service's light and dark logos of the same shape are not the same image (IMV010, issue #179): compared once every
		// variant has been retrieved, by URL, and by the content digest of the retrieved logos
		if (colours)
			deferTask(async () => {
				for (const [light, lights] of logosByVariant) {
					if (!light.endsWith("_colour_light")) continue
					const dark = light.replace(/_colour_light$/, "_colour_dark"),
						darks = logosByVariant.get(dark)
					if (!darks) continue
					for (const [id, { service }] of withLogos) {
						const l = lights.get(id) ?? [],
							d = darks.get(id) ?? []
						if (l.length == 0 || d.length == 0) continue
						// the digest of a logo: retrieved, or of the data of an inline logo
						const digest = async (logo: string) => {
							if (isHTTPURL(logo)) return (await retrieveResource(logo, validation, false, true, true)).digests?.sha256
							const content = isDataURI(logo) ? inlineDataOf(logo) : undefined
							return content ? digestsOf(content).sha256 : undefined
						}
						const lightDigests = new Set((await Promise.all(l.map(digest))).filter((x): x is string => x != undefined))
						let same = l.some((logo) => d.includes(logo))
						for (const logo of d) if (!same && lightDigests.has((await digest(logo)) ?? "")) same = true
						if (same)
							errs.addError({
								type: WARNING,
								code: "IMV010",
								message: `the service logos of service ${id.quote()} in the image variants ${light.quote()} and ${dark.quote()} are the same image, but one is for a dark background and the other for a light one`,
								line: service.line,
								key: MARKET,
								clause: "A177r8 clause 5.2.8.2.1",
								description:
									"The colour_light variant is a light coloured image for use on a dark background, and the colour_dark variant a dark coloured image for use on a light background, so they are different images.",
							})
					}
				}
			})
	}

	/*public*/ async doValidateServiceList(SLtext: string | Uint8Array, errs: ErrorList, options: SL_Validator_Options = {}): Promise<void> {
		this.#numRequests++
		// collects the network work (traversal, referenced resources) that is performed once the rules below have been checked
		using scope = ValidationScope.open(options)
		// the choices of the whole validation: for a traversed service list, those of the validation that traversed into it
		const request = currentRequest()
		if (!SLtext) {
			errs.addError({
				type: APPLICATION,
				code: "SL000",
				message: "doValidateServiceList() called with SLtext==null",
			})
			return
		}

		// 'using' disposes the document (WASM memory) on every exit from this method, including early returns and exceptions
		using SL = SchemaLoad(SLtext, errs, "SL001")
		if (!SL) return
		document_logger(errs, scope.depth == 0 ? request.log_prefix : undefined, false)

		if (SL.root.name !== dvbi.e_ServiceList) {
			errs.addError({
				code: "SL004",
				message: `Root element is not ${dvbi.e_ServiceList.elementize()}`,
				line: SL.root.line,
				key: keys.k_XSDValidation,
				clause: "A177r8 clause 5.5.1",
				description: `the root element of the service list XML instance document must be ${dvbi.e_ServiceList.elementize()}`,
			})
			return
		}

		if (!SL.root.namespaceUri) {
			errs.addError({
				code: "SL003",
				message: `namespace is not provided for ${dvbi.e_ServiceList.elementize()}`,
				line: SL.root.line,
				key: keys.k_XSDValidation,
				clause: "A177r8 clause 5.4.1",
				description: `the namespace for ${dvbi.e_ServiceList.elementize()} is required to ensure appropriate syntax and semantic checking`,
			})
			return
		}

		const ns = SL.root.namespaceUri
		// the market settings of its revision apply to the findings of the service list (issue #119)
		setDocumentRevision(SL_SchemaVersion(ns))
		// a revision that the market does not permit is reported, and the service list is not validated (decision 29)
		if (refusedRevision(SL_SchemaVersion(ns), SL.root, errs)) return
		// an image variant that the revision does not define (issue #153)
		checkImageVariantRevision(SL_SchemaVersion(ns), SL.root, errs)
		// the Content-Type of the response it came in, when it has one (issue #172)
		if (options.documentResponse) checkServiceListResponse(options.documentResponse, options.documentUrl, SL.root, errs)
		// the DVB-I standard version in the URL it was requested with, when it is known (issue #232)
		checkUrlStandardVersion(options.documentUrl, SL.root, SL_SchemaVersion(ns), errs)
		// the length of the URL of the document given (issue #237)
		checkOutermostUrlLength(options.documentUrl, SL.root, errs)
		// the offering of the registry it was traversed from (issue #233)
		if (options.offering) checkAgainstOffering(SL.root, options.offering, SL_SchemaVersion(ns), errs)
		const documentInfo = new FoundDocumentItems(true) // collection of things we learn when parsing the service list

		if (!this.#doSchemaVerification(SL as XmlDocument, errs, "SL005", request.report_schema_version)) {
			errs.addError({
				code: "SL010",
				message: `Unsupported namespace ${ns.quote()}.`,
				clause: "A177r8 clause 4.6.1.1, table 1c, and annex A.1",
				description:
					"The XML namespaces used in a Service List and all metadata endpoints signalled within shall be consistent with the DVB-I standard version signalled for that Service List.",
				key: keys.k_XSDValidation,
				line: SL.root.line,
			})
			return
		}
		const ServiceList = SL.root as XmlElement
		const slRequiredAttributes = [dvbi.a_version]
		if (SL_SchemaVersion(ns) >= slVersions.r3) slRequiredAttributes.push(tva.a_lang)
		if (SL_SchemaVersion(ns) >= slVersions.r6) slRequiredAttributes.push(dvbi.a_id)
		checkAttributes(ServiceList, slRequiredAttributes, [dvbi.a_responseStatus, "schemaLocation"], dvbiEA.ServiceList, errs, "SL011")

		// check ServiceList@version
		// validated by schema

		// check ServiceList@lang
		const ServiceList_lang = ServiceList.attrAnyNsValueOr(tva.a_lang)
		if (ServiceList_lang) ValidateLanguage(ServiceList_lang, errs, "SL012", ServiceList.line)

		// check ServiceList@responseStatus
		// validated by schema

		// check ServiceList@id
		documentInfo.thisServiceListId = ServiceList.attrAnyNsValueOr(dvbi.a_id)
		if (documentInfo.thisServiceListId && !validServiceListIdentifier(documentInfo.thisServiceListId))
			errs.addError({
				code: "SL016",
				message: `${documentInfo.thisServiceListId.quote()} is not a valid service list identifier`,
				key: keys.k_InvalidTag,
				clause: "A177r8 clause 5.2.2",
				description: "Service identifiers should use a registered URI scheme, such as the 'tag' URI scheme defined in IETF RFC 4151",
				line: ServiceList.line,
			})

		//check <ServiceList><StandardVersion>
		ServiceList.forEachNamedChildElement(dvbi.e_StandardVersion, (StandardVersion) => {
			if (!isA177specification_URN(StandardVersion.content))
				errs.addError({
					code: "SL017",
					message: `${StandardVersion.content.quote()} is not a recognised URN for an A177 specification version`,
					key: keys.k_InvalidIdentifier,
					fragment: StandardVersion,
					clause: "A177r8 clause 4.6.1.1",
					description: "Specification URN that is used to indicate a compatable specification version for this service list",
				})
		})

		//check <ServiceList><Name>
		checkXMLLangs(dvbi.e_Name, dvbi.e_ServiceList, ServiceList, errs, "SL020")

		//check <ServiceList><ProviderName>
		checkXMLLangs(dvbi.e_ProviderName, dvbi.e_ServiceList, ServiceList, errs, "SL021")

		//check <ServiceList><Requires>
		ServiceList.forEachNamedChildElement(dvbi.e_Requires, (Requires) => {
			this.#ValidateRequirements(Requires, errs, "SL025")
		})

		//chck <ServiceList><SignaturePolicies>
		documentInfo.signaturePolicies = ValidateSignaturePolicies(ServiceList, errs, "SL060")
		// references in this document, and in the documents it traverses into, are resolved against these policies
		setSignaturePolicies(documentInfo.signaturePolicies)

		//check <ServiceList><LanguageList>
		const LanguageList = ServiceList.getAnyNs(dvbi.e_LanguageList)
		if (LanguageList) {
			LanguageList.forEachNamedChildElement(tva.e_Language, (Language) => {
				checkLanguage(Language.content, Language, errs, "SL030", `the ${Language.name.elementize()} value`)
				checkAttributes(Language, [], [], tvaEA.AudioLanguage, errs, "SL031")
				const lang_lower = Language.content.toLowerCase()
				const found = documentInfo.declaredAudioLanguages.find((el) => el.language == lang_lower)
				if (found != undefined)
					errs.addError({
						code: "SL032",
						message: `language ${Language.content} is already included in ${dvbi.e_LanguageList.elementize()}`,
						fragment: Language,
						key: "duplicate language",
						clause: "A177r8 clause 5.5.1, table 14",
						description: "LanguageList is a list of audio languages related to the Service List's services: each language is listed once.",
					})
				else documentInfo.declaredAudioLanguages.push({ language: lang_lower, used: false, fragment: Language })
			})
		}

		//check <ServiceList><RelatedMaterial>
		ServiceList.forEachNamedChildElement(tva.e_RelatedMaterial, (RelatedMaterial) => {
			this.#validateRelatedMaterial(RelatedMaterial, "service list", SERVICE_LIST_RM, documentInfo, errs, "SL040")
		})
		this.#checkSingleImageRelatedMaterial(ServiceList, "the service list", errs, "SL040-60")
		this.#checkAgreementApplications(ServiceList, errs, "SL041")

		// check <ServiceList><RegionList> and remember regionID values
		const RegionList = ServiceList.getAnyNs(dvbi.e_RegionList)
		if (RegionList) {
			// recurse the regionlist - Regions can be nested in Regions
			RegionList.forEachNamedChildElement(dvbi.e_Region, (Region) => this.#addRegion(Region, 0, documentInfo, null, errs))

			const RegionList_lang = RegionList.attrAnyNsValueOr(tva.a_lang)
			if (RegionList_lang) checkLanguage(RegionList_lang, RegionList, errs, "SL045")
		}

		//check <ServiceList><TargetRegion>
		const rBuf = new Set<string>()
		ServiceList.forEachNamedChildElement(dvbi.e_TargetRegion, (TargetRegion) => {
			const found = documentInfo.knownRegionIDs.find((r) => r.region == TargetRegion.content)
			if (found == undefined) errs.addError(UnspecifiedTargetRegion(TargetRegion.content, "service list", "SL051", TargetRegion, "A177r8 clause 5.5.1, table 14"))
			else if (!found.selectable)
				errs.addError({
					code: "SL052",
					message: `${dvbi.e_TargetRegion.elementize()} ${TargetRegion.content.quote()} in ${dvbi.e_ServiceList.elementize()} is not selectable`,
					fragment: TargetRegion,
					key: "unselectable region",
					clause: "A177r8 clause 5.5.1, table 14",
					description:
						"When a region is only used to structure the region list, and no services or LCN tables are targeted at that region, then @selectable=false shall be specified for the region. A region that is targeted is selectable.",
				})
			else found.used = true
			if (DuplicatedValue(rBuf, TargetRegion.content)) {
				errs.addError({
					type: WARNING,
					code: "SL053",
					key: "duplicate value",
					message: `duplicate value (${TargetRegion.content}) specified for ${dvbi.e_TargetRegion.elementize()}`,
					fragment: TargetRegion,
					clause: "A177r8 clause 5.5.1, table 14",
					description: "TargetRegion gives the identifiers of those regions specified in the RegionList for which this service list is targeted: each is given once.",
				})
			}
		})

		// check <ServiceList><SubscriptionPackageList>
		const SubscriptionPackageList = ServiceList.getAnyNs(dvbi.e_SubscriptionPackageList)
		if (SubscriptionPackageList) {
			SubscriptionPackageList.forEachNamedChildElement(dvbi.e_SubscriptionPackage, (SubscriptionPackage) => {
				const pkg = localizedSubscriptionPackage(SubscriptionPackage)

				if (DuplicatedValue(documentInfo.declaredSubscriptionPackages, pkg))
					errs.addError({
						code: "SL063",
						message: `duplicate subscription package definition for ${pkg.quote()}`,
						key: "duplicate subscription package",
						fragment: SubscriptionPackage,
						clause: "A177r8 clause 5.5.25, table 37b",
						description:
							"SubscriptionPackageList contains a list of all unique SubscriptionPackage elements present in the LCN tables and/or Service Instances within the Service List.",
					})

				const SubscriptionPackage_lang = SubscriptionPackage.attrAnyNsValueOr(tva.a_lang)
				if (SubscriptionPackage_lang) checkLanguage(SubscriptionPackage_lang, SubscriptionPackage, errs, "SL064")
			})
		}

		// <ServiceList><LCNTableList> is checked below, after the services are enumerated

		//check service list <ContentGuideSourceList>
		const CGSourceList = ServiceList.getAnyNs(dvbi.e_ContentGuideSourceList)
		if (CGSourceList) {
			let cgs = 0
			CGSourceList.forEachNamedChildElement(dvbi.e_ContentGuideSource, (CGSource) => {
				this.#validateAContentGuideSource(CGSource, `${dvbi.e_ServiceList}.${dvbi.e_ContentGuideSourceList}.${dvbi.e_ContentGuideSource}[${++cgs}]`, documentInfo, errs, "SL070")

				const CGSource_CGSID = CGSource.attrAnyNsValueOr(dvbi.a_CGSID)
				if (CGSource_CGSID) {
					if (DuplicatedValue(documentInfo.ContentGuideSourceIDs, CGSource_CGSID))
						errs.addError({
							code: "SL071",
							message: `duplicate ${dvbi.a_CGSID.attribute(dvbi.e_ContentGuideSource)} (${CGSource_CGSID}) in service list`,
							key: `duplicate ${dvbi.a_CGSID.attribute()}`,
							fragment: CGSource,
							clause: "A177r8 clause 5.5.7, table 20",
							description: "ContentGuideSource@CGSID is the unique ID of the ContentGuideSource in the ContentGuideSourceList.",
						})
				}
			})

			const CGSourceList_lang = CGSourceList.attrAnyNsValueOr(tva.a_lang)
			if (CGSourceList_lang) checkLanguage(CGSourceList_lang, CGSourceList, errs, "SL073")
		}

		// check  elements in <ServiceList><ContentGuideSource>
		const slGCS = ServiceList.getAnyNs(dvbi.e_ContentGuideSource)
		if (slGCS) this.#validateAContentGuideSource(slGCS, `${dvbi.e_ServiceList}.${dvbi.e_ContentGuideSource}`, documentInfo, errs, "SL080")

		errs.setW("num services", 0)

		// check <Service>
		let s = 0
		ServiceList.forEachNamedChildElement(dvbi.e_Service, (service) => {
			s++
			errs.setW("num services", s)
			this.#validateService(
				service,
				`service-${s}`, // use a default value in case <UniqueIdentifier> is not specified
				documentInfo,
				errs
			)
		})

		if (SL_SchemaVersion(ns) >= slVersions.r5) {
			errs.setW("num test services", 0)

			// check <TestService>
			let ts = 0
			ServiceList.forEachNamedChildElement(dvbi.e_TestService, (testService) => {
				ts++
				errs.setW("num test services", ts)
				this.#validateService(
					testService,
					`testservice-${ts}`, // use a default value in case <UniqueIdentifier> is not specified
					documentInfo,
					errs
				)
			})
		}

		// check <Service><ContentGuideServiceRef>
		// issues a warning if this is a reference to self
		ServiceList.forEachNamedChildElement(dvbi.e_Service, (service) => {
			const CGSR = service.getAnyNs(dvbi.e_ContentGuideServiceRef)
			if (CGSR) {
				const uniqueID = service.getAnyNs(dvbi.e_UniqueIdentifier)
				if (uniqueID && CGSR.content == uniqueID.content)
					errs.addError({
						type: WARNING,
						code: "SL270",
						message: `${dvbi.e_ContentGuideServiceRef.elementize()} is self`,
						fragments: [uniqueID, CGSR],
						key: `self ${dvbi.e_ContentGuideServiceRef.elementize()}`,
						clause: "A177r8 clause 5.5.2, table 15",
						description:
							"ContentGuideServiceRef is the identifier to be used in queries to the Content Guide Server to obtain programme metadata for this service, instead of the unique ID: it is not needed when it is the service's own unique ID.",
					})
			}
		})

		if (SL_SchemaVersion(ns) >= slVersions.r5) {
			// check <TestService><ContentGuideServiceRef>
			// issues a warning if this is a reference to self
			ServiceList.forEachNamedChildElement(dvbi.e_TestService, (testService) => {
				const CGSR = testService.getAnyNs(dvbi.e_ContentGuideServiceRef)
				if (CGSR) {
					const uniqueID = testService.getAnyNs(dvbi.e_UniqueIdentifier)
					if (uniqueID && CGSR.content == uniqueID.content)
						errs.addError({
							type: WARNING,
							code: "SL271",
							message: `${dvbi.e_ContentGuideServiceRef.elementize()} is self`,
							fragments: [uniqueID, CGSR],
							key: `self ${dvbi.e_ContentGuideServiceRef.elementize()}`,
							clause: "A177r8 clause 5.5.2, table 15",
							description:
								"ContentGuideServiceRef is the identifier to be used in queries to the Content Guide Server to obtain programme metadata for this service, instead of the unique ID: it is not needed when it is the service's own unique ID.",
						})
				}
			})
		}
		// check <ServiceList><LCNTableList>
		const LCNtableList = ServiceList.getAnyNs(dvbi.e_LCNTableList)
		if (LCNtableList) {
			const tableQualifiers = new Set<string>()
			LCNtableList.forEachNamedChildElement(dvbi.e_LCNTable, (LCNTable) => {
				// a market can require an LCN range for broadcast services (#139)
				checkLCNRangeRequired(LCNTable, errs)
				// <LCNTable><TargetRegion>
				const TargetRegions = new Set<string>()
				LCNTable.forEachNamedChildElement(dvbi.e_TargetRegion, (TargetRegion) => {
					const targetRegionID = TargetRegion.content
					const foundRegion = documentInfo.knownRegionIDs.find((r) => r.region == targetRegionID)
					if (foundRegion == undefined)
						errs.addError({
							code: "SL241",
							message: `${dvbi.e_TargetRegion.elementize()} ${TargetRegion.content.quote()} in ${dvbi.e_LCNTable.elementize()} is not defined`,
							fragment: TargetRegion,
							key: "undefined region",
							clause: "A177r8 clause 5.5.12, table 25",
							description: "The TargetRegion of an LCN table is the region identifier, as denoted by Region@regionID, of a region where the LCN table applies.",
						})
					else {
						if (foundRegion.selectable == false)
							errs.addError({
								code: "SL242",
								message: `${dvbi.e_TargetRegion.elementize()} ${TargetRegion.content.quote()} in ${dvbi.e_LCNTable.elementize()} is not selectable`,
								fragment: TargetRegion,
								key: "unselectable region",
								description: `the region ID specified in the ${dvbi.e_TargetRegion.elementize()} is defined with ${dvbi.a_selectable.attribute()}=false in the ${dvbi.e_RegionList.elementize()} `,
								clause: "A177r8 clause 5.6.2.1",
							})
						foundRegion.used = true
					}

					if (DuplicatedValue(TargetRegions, targetRegionID))
						errs.addError({
							code: "SL243",
							message: `respecification of ${dvbi.e_TargetRegion.elementize()}=${TargetRegion.content}`,
							fragment: TargetRegion,
							key: "duplicate region",
							clause: "A177r8 clause 5.5.12, table 25",
							description:
								"There shall be only one corresponding LCNTable for each unique TargetRegion when no SubscriptionPackage is used, or for each unique combination of TargetRegion and SubscriptionPackage.",
						})
				})

				// <LCNTable><SubscriptionPackage>
				const SubscriptionPackages = new Set<string>()
				LCNTable.forEachNamedChildElement(dvbi.e_SubscriptionPackage, (SubscriptionPackage) => {
					let packageLanguage = undefined
					if (SL_SchemaVersion(ns) >= slVersions.r5) {
						errs.addError(DeprecatedElement(SubscriptionPackage, SL_SchemaSpecVersion(slVersions.r5), "SL244", "A177r8 clause 5.5.12, table 25"))
					}
					const SubscriptionPackage_lang = SubscriptionPackage.attrAnyNsValueOr(tva.a_lang)
					if (SubscriptionPackage_lang) {
						packageLanguage = SubscriptionPackage_lang
						checkLanguage(packageLanguage, SubscriptionPackage, errs, "SL245")
					} else if (SL_SchemaVersion(ns) >= slVersions.r3) {
						packageLanguage = GetNodeLanguage(SubscriptionPackage, false, errs, "SL246")
					}

					const localSubscriptionPackage = localizedSubscriptionPackage(SubscriptionPackage, packageLanguage)
					if (DuplicatedValue(SubscriptionPackages, localSubscriptionPackage))
						errs.addError({
							code: "SL247",
							message: `duplicated ${dvbi.e_SubscriptionPackage.elementize()}`,
							fragment: SubscriptionPackage,
							key: "duplicate package name",
							clause: "A177r8 clause 5.5.12, table 25",
							description:
								"There shall be only one corresponding LCNTable for each unique SubscriptionPackage when no TargetRegion is used, or for each unique combination of TargetRegion and SubscriptionPackage.",
						})

					if (SL_SchemaVersion(ns) >= slVersions.r3)
						if (!documentInfo.declaredSubscriptionPackages.has(localSubscriptionPackage))
							errs.addError({
								code: "SL248",
								message: `${dvbi.e_SubscriptionPackage.elementize()}=${localSubscriptionPackage.quote()} is not declared in ${dvbi.e_SubscriptionPackageList.elementize()}`,
								fragment: SubscriptionPackage,
								key: `undeclared ${dvbi.e_SubscriptionPackage}`,
								clause: "A177r8 clause 5.1.5",
								description:
									"When SubscriptionPackage elements are used in a Service List, a SubscriptionPackageList element shall be defined, containing a list of all unique SubscriptionPackage elements present in the LCN tables and/or Service Instances within the Service List.",
							})
				})

				if (TargetRegions.size == 0) TargetRegions.add(LCN_TABLE_NO_TARGETREGION)
				if (SubscriptionPackages.size == 0) SubscriptionPackages.add(LCN_TABLE_NO_SUBSCRIPTION)

				TargetRegions.forEach((region) => {
					const displayRegion = region == LCN_TABLE_NO_TARGETREGION ? `unspecified ${dvbi.e_TargetRegion.elementize()}` : `${dvbi.e_TargetRegion.elementize()}=${region.quote()}`
					SubscriptionPackages.forEach((sPackage) => {
						const key = `${region}::${sPackage}`,
							displayPackage =
								sPackage == LCN_TABLE_NO_SUBSCRIPTION ? `unspecified ${dvbi.e_SubscriptionPackage.elementize()}` : `${dvbi.e_SubscriptionPackage.elementize()}=${sPackage.quote()}`
						if (DuplicatedValue(tableQualifiers, key))
							errs.addError({
								code: "SL261",
								message: `combination of ${displayRegion} and ${displayPackage} already used`,
								key: "reused region/package",
								line: LCNTable.line,
								clause: "A177r8 clause 5.1.5",
								description:
									"There shall be only one corresponding LCNTable for each unique SubscriptionPackage when no TargetRegion is used, or for each unique combination of TargetRegion and SubscriptionPackage when both TargetRegion and SubscriptionPackage are used.",
							})
					})
				})

				// the range of channel numbers: A177's (1..9999), or the market's (issue #119)
				const { min: MIN_LCN, max: MAX_LCN } = currentMarket(SL_SchemaVersion(LCNTable.documentNamespace())).parameters.lcn
				// a range of the market's own has the description and reference of the market's findings (#242), else those of A177
				const marketRange = MIN_LCN != MARKET_DEFAULTS.parameters.lcn.min || MAX_LCN != MARKET_DEFAULTS.parameters.lcn.max
				const OutOfRangeChannelNumber = (code: string, frag: XmlElement, chanNum: number): ReportedErrorType => ({
					code: code,
					message: `Channel number must be in the range ${MIN_LCN}..${MAX_LCN}${marketRange ? ` of the market ${currentRequest().market}` : ""}, found ${chanNum}`,
					key: "invalid value",
					fragment: frag,
					clause: "A177r8 clause 5.5.10, table 23",
					...(marketRange ? {} : { description: `${dvbi.a_channelNumber.attribute()} has the same semantics as logical_channel_number in ciplus_service_descriptor` }),
				})

				// <LCNTable><LCN>
				const LCNNumbers = new Set<string>()
				LCNTable.forEachNamedChildElement(dvbi.e_LCN, (LCN) => {
					// LCN@channelNumber
					const LCN_channelNumber = LCN.attrAnyNsValueOr(dvbi.a_channelNumber)
					if (LCN_channelNumber) {
						if (LCNNumbers.has(LCN_channelNumber))
							errs.addError({
								code: "SL262",
								message: `duplicated channel number ${LCN_channelNumber} for ${dvbi.e_LCNTable.elementize()}`,
								key: "duplicate channel number",
								fragment: LCN,
								clause: "A177r8 clause 5.5.12, table 25",
								description: "An LCN describes a channel number to service mapping: within an LCN table, each channel number is mapped to one service.",
							})
						else LCNNumbers.add(LCN_channelNumber)
						const chanNumV = parseInt(LCN_channelNumber, 10)
						if (chanNumV < MIN_LCN || chanNumV > MAX_LCN) {
							errs.addError(OutOfRangeChannelNumber("SL264", LCN, chanNumV))
						}
					}

					// LCN@serviceRef
					const LCN_serviceRef = LCN.attrAnyNsValueOr(dvbi.a_serviceRef)
					if (LCN_serviceRef && !documentInfo.knownServices.has(LCN_serviceRef)) {
						errs.addError({
							code: "SL263",
							message: `LCN reference to unknown service ${LCN_serviceRef}`,
							key: "LCN unknown services",
							fragment: LCN,
							clause: "A177r8 clause 5.5.10, table 23",
							description: `The value of ${dvbi.a_serviceRef.attribute(dvbi.e_LCN)} needs to refer to the ${dvbi.e_UniqueIdentifier.elementize()} of a ${dvbi.e_Service.elementize()}`,
						})
					}
				})

				// <LCNTable><LCNRange>
				LCNTable.forEachNamedChildElement(dvbi.e_LCNRange, (LCNRange) => {
					//<LCNRange@start>, <LCNRange@end>, <LCNRange@priority> - checked by schema
					//<LCNRange@fillMethod>, <LCNRange@serviceOrigin> - checked by schema
					//<LCNRange@serviceType>
					//<LCNRange@serviceGenre>

					const Range_start = LCNRange.attrAnyNsValueOr(dvbi.a_start)
					const Range_end = LCNRange.attrAnyNsValueOr(dvbi.a_end)
					if (Range_start) {
						const startNum = parseInt(Range_start, 10)
						if (startNum < MIN_LCN || startNum > MAX_LCN) errs.addError(OutOfRangeChannelNumber("SL266", LCNRange, startNum))
					}
					if (Range_end) {
						const endNum = parseInt(Range_end, 10)
						if (endNum < MIN_LCN || endNum > MAX_LCN) errs.addError(OutOfRangeChannelNumber("SL267", LCNRange, endNum))
					}

					const serviceType = LCNRange.attrAnyNsValueOr(dvbi.a_serviceType)
					if (serviceType) {
						if (!this.#allowedServiceTypes.has(serviceType))
							errs.addError({
								code: "SL265",
								message: `Invalid value for ${dvbi.a_serviceType.attribute(dvbi.e_LCNRange)} (${serviceType})`,
								fragment: LCNRange,
								key: keys.k_InvalidValue,
								clause: "A177r8 clause 5.5.29, table 37g",
								description: "LCNs from an LCN range shall only be mapped to DVB-I services of the type given by @serviceType, which is a ServiceType of table 15.",
							})
					}

					//<LCNRange@serviceGenre>
					const serviceGenre = LCNRange.attrAnyNsValueOr(dvbi.a_serviceGenre)
					if (serviceGenre && !this.#allowedGenres.has(serviceGenre))
						errs.addError({
							code: "SL268",
							message: `Invalid value for ${dvbi.a_serviceGenre.attribute(dvbi.e_LCNRange)} (${serviceGenre})`,
							fragment: LCNRange,
							key: keys.k_InvalidValue,
							clause: "A177r8 clause 5.5.29, table 37g",
							description: "LCNs from an LCN range shall only be mapped to DVB-I services of the genre given by @serviceGenre, which is a ServiceGenre of table 15.",
						})
				})
			})
		}

		// report any regionIDs that are defined but not used
		if (SL_SchemaVersion(ns) >= slVersions.r4) {
			documentInfo.knownRegionIDs.forEach((region) => {
				if (!region.used && region.selectable)
					errs.addError({
						code: "SL281",
						type: WARNING,
						message: `${dvbi.a_regionID.attribute(dvbi.e_Region)}=${region.region.quote()} is defined but not used`,
						key: `unused ${dvbi.a_regionID.attribute()}`,
						line: region.line,
						clause: "A177r8 clause 5.6.2.1",
						description: "The region list contains a definition of every region that can be targeted by one or more DVB Services in the Service List.",
					})
			})
		}

		// report any languages in the <LanguageList> that are not used
		documentInfo.declaredAudioLanguages.forEach((language) => {
			if (!language.used)
				errs.addError({
					code: "SL282",
					type: WARNING,
					message: `audio language ${language.language.quote()} is defined in ${dvbi.e_LanguageList.elementize()} but not used`,
					key: `unused ${dvbi.e_Language}`,
					fragment: language.fragment,
					clause: "A177r8 clause 5.5.1, table 14",
					description: `only lanugages used in ${tva.e_AudioAttributes.elementize()}${tva.e_AudioLanguage.elementize()} should be announced in ${dvbi.e_LanguageList.elementize()}`,
				})
		})

		// report if onlu some of the DVBSDeliveryParameters have direct tuning
		if (documentInfo.directSatScan.provisionedInstances.length != 0 && documentInfo.directSatScan.unprovisionedInstances.length != 0) {
			errs.addError({
				code: "SL283-1",
				type: WARNING,
				message: "direct satelite tuning not provided for some service instances",
				key: "inconsistant sat direct",
				clause: "A177r8 clause 5.2.12.4",
				description:
					"For Instant Setup and Direct Tuning of DVB-S/S2/S2X services, the tuning metadata elements shall be provided according to table 8a, and their use shall be consistent for all satellite service instances that are part of a Service List.",
			})
			if (documentInfo.directSatScan.provisionedInstances.length != 0)
				errs.addError({
					code: "SL283-2",
					type: INFORMATION,
					message: "service instances with direct satelite tuning provided",
					key: "inconsistant sat direct",
					multiElementError: documentInfo.directSatScan.provisionedInstances,
					clause: "A177r8 clause 5.2.12.4",
					description:
						"For Instant Setup and Direct Tuning of DVB-S/S2/S2X services, the tuning metadata elements shall be provided according to table 8a, and their use shall be consistent for all satellite service instances that are part of a Service List.",
				})

			if (documentInfo.directSatScan.unprovisionedInstances.length != 0)
				errs.addError({
					code: "SL283-3",
					type: INFORMATION,
					message: "service instances with direct satelite tuning not provided",
					key: "inconsistant sat direct",
					multiElementError: documentInfo.directSatScan.unprovisionedInstances,
					clause: "A177r8 clause 5.2.12.4",
					description:
						"For Instant Setup and Direct Tuning of DVB-S/S2/S2X services, the tuning metadata elements shall be provided according to table 8a, and their use shall be consistent for all satellite service instances that are part of a Service List.",
				})
		}
		// the image variants that a market requires (issue #153)
		this.#checkRequiredImageVariants(ServiceList, options.documentUrl, errs)
		// perform the deferred network work before the document is disposed (at the end of this method)
		await scope.finish()
		// the outermost validation reports how long it took, including the documents it traversed
		if (scope.depth == 0) {
			errs.timing = scope.timing()
			errs.images = scope.imageDetails()
			errs.market = marketSummary(scope.budget.request.market)
			errs.imageVariant = scope.budget.request.imageVariant
		}
	}

	/**
	 * validate the service list and record any errors
	 *
	 * @param {XmlElement} Location  The service list text to be validated
	 * @param {string} requestUrl
	 * @param {ErrorList} errs  Errors found in validaton
	 * @param {ServiceListOfferingValues} offering  the offering of the registry the service list is traversed from, if any (issue #233)
	 * @param {SL_Validator_Options}    options
	 *                      log_prefix            the first part of the logging location (or null if no logging)
	 *                      report_schema_version report the state of the schema in the error/warning list
	 *                      market                the id of the market to validate for (issue #119)
	 *                      traverse              validate referenced DVB-I documents
	 */
	/*public*/
	validateServiceList(Location: XmlElement, requestUrl: string, errs: ErrorList, offering?: ServiceListOfferingValues): void {
		const limited = allowTraversal(requestUrl)
		if (limited) {
			errs.addError({
				code: limited.code,
				type: WARNING,
				message: limited.message,
				fragment: Location,
				key: keys.k_Traversal,
			})
			traversalSkipped(errs)
			return
		}
		// the referenced service list is retrieved and validated after the current document's rules have been checked
		// (it may be retrieved concurrently with other referenced documents, but is validated in the order of reference).
		// When the reference refers to a signature policy, the response's signature and connection are checked against it
		const policy = signaturePolicyOf(Location),
			validation = currentValidation()
		deferRetrieval(
			() => retrieveTraversal(requestUrl),
			async ({ refused, response: resp, error }) => {
				if (refused) {
					errs.addError({
						code: refused.code,
						type: WARNING,
						message: refused.message,
						fragment: Location,
						key: keys.k_Traversal,
					})
					traversalSkipped(errs)
					return
				}
				traversalStarted(errs)
				if (error)
					errs.addError({
						code: `VSL001`,
						message: `cannot traverse into ${Location.content}, error=${error}`,
						fragment: Location,
						key: keys.k_Traversal,
					})
				if (resp) {
					if (policy) await checkSignedResponse(Location, requestUrl, resp, policy, errs, validation)
					if (resp.ok) await this.doValidateServiceList(resp.buffer(), errs, { documentUrl: requestUrl, documentResponse: documentResponseOf(resp), offering })
					// a 400 for a valid image variant is a finding of its own (issue #153)
					else
						errs.addError(
							(await refusedImageVariant(resp.status, requestUrl, Location)) ?? {
								code: `VSL002`,
								message: `error with "${Location.content}" - ${resp.status} ${resp.statusText}`,
								fragment: Location,
								key: keys.k_Traversal,
							}
						)
				}
				traversalFinished(errs)
			}
		)
	}
}
