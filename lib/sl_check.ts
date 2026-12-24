/**
 * sl_check.ts
 *
 *  DVB-I-tools
 *  Copyright (c) 2021-2026, Paul Higgs
 *  BSD-2-Clause license, see LICENSE.txt file
 *
 * Check a service list
 */

import chalk from "chalk"

import { tva, tvaEA } from "./TVA_definitions.ts"
import { slVersions, dvbi, dvbisld, dvbiEA } from "./DVB-I_definitions.ts"
import type XmlAitCheck from "./ait_check.ts"
import type PlaylistCheck from "./playlist_check.ts"
import type { AIT_Reference } from "./ait_check.ts"

import ErrorList, { WARNING, APPLICATION, INFORMATION } from "./error_list.ts"
import { traversalFinished, traversalSkipped, traversalStarted } from "./traversal.ts"
import type { ReportedErrorType } from "./error_list.ts"
import { DuplicatedValue, parameterCheck, DefaultProperty } from "./utils.ts"
import { isDataURI, isHTTPURL } from "./pattern_checks.ts"
import { DeprecatedElement, keys } from "./common_errors.ts"
import { checkLanguage, checkXMLLangs, GetNodeLanguage } from "./multilingual_element.ts"
import { checkAttributes, SchemaCheck, SchemaVersionCheck, SchemaLoad } from "./schema_checks.ts"
import document_logger from "./logger.ts"
import { ValidateLanguage } from "./IANA_languages.ts"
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
} from "./classification_scheme_loaders.ts"
import { KnownDRMScheme } from "./identifiers.ts"
import { CheckDelivery } from "./slr_check.ts"
import { LoadMarkets, MARKET_DEFAULTS } from "./markets.ts"
import { checkLCNRangeRequired, marketSummary, newestPermitted, refusedRevision } from "./market_checks.ts"
import { LoadSLschemas, SL_GetSchema, SL_SchemaVersion, SL_SchemaSpecVersion, isA177specification_URN } from "./sl_data_versions.ts"
import { validServiceLogo } from "./sl_data_versions.ts"
import { CMCD_custom_stats, LoadKnownCustomKeysRegistry } from "./CMCD_custom_keys.ts"
import { checkSignedResponse, digestsOf, retrieveResource, signaturePolicyOf } from "./resource_checks.ts"
import { recordImage, recordInlineImage } from "./image_details.ts"
import { readImageInfo, measurePixels } from "./image_format.ts"
import type { ValidationOptions } from "./safe_fetch.ts"
import { ValidateSignaturePolicies } from "./signature_policies.ts"
import type { SignaturePolicy } from "./certificate_utils.ts"

import ContentGuideCheck from "./cg_check.ts"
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
} from "./safe_fetch.ts"
import { checkImageVariant, checkImageVariantRevision, refusedImageVariant, urlImageVariant, withImageVariant, withoutImageVariant } from "./image_variants.ts"
import { checkImagePixels, inlineDataOf } from "./image_checks.ts"
import { checkServiceListResponse, documentResponseOf, reportNoRequest } from "./request_checks.ts"
import type { DocumentResponse } from "./request_checks.ts"
import { checkUrlStandardVersion } from "./standard_version.ts"
import { checkOutermostUrlLength } from "./URL_length.ts"
import { checkAgainstOffering } from "./offering_checks.ts"
import type { ServiceListOfferingValues } from "./offering_checks.ts"
import { checkSingleImageRelatedMaterial, checkAgreementApplications, validateRelatedMaterial } from "./sl_related_material_checks.ts"
import { validateAContentGuideSource, validateService } from "./sl_service_checks.ts"
import { addRegion } from "./sl_region_checks.ts"
import { validServiceListIdentifier, localizedSubscriptionPackage, UnspecifiedTargetRegion, SERVICE_LIST_RM } from "./sl_common.ts"
import type { ServiceListReferences } from "./sl_common.ts"

const LCN_TABLE_NO_TARGETREGION: string = "unspecifiedRegion",
	LCN_TABLE_NO_SUBSCRIPTION: string = "unspecifiedPackage"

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

import ISOCountries from "./ISO_countries.ts"
import IANAlanguages from "./IANA_languages.ts"
import ClassificationScheme from "./classification_scheme.ts"

import type { LoadOptions, StatsType } from "./globals.ts"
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
	// what the rules in other modules get from the checker (issue #328)
	#references: ServiceListReferences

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
		this.#references = Object.freeze({
			knownLanguages: this.#knownLanguages,
			knownCountries: this.#knownCountries,
			allowedGenres: this.#allowedGenres,
			allowedVideoSchemes: this.#allowedVideoSchemes,
			allowedAudioSchemes: this.#allowedAudioSchemes,
			audioPresentations: this.#audioPresentations,
			accessibilityPurposes: this.#accessibilityPurposes,
			subtitleCarriages: this.#subtitleCarriages,
			subtitleCodings: this.#subtitleCodings,
			subtitlePurposes: this.#subtitlePurposes,
			allowedPictureFormats: this.#allowedPictureFormats,
			allowedColorimetry: this.#allowedColorimetry,
			allowedServiceTypes: this.#allowedServiceTypes,
			allowedAudioConformancePoints: this.#allowedAudioConformancePoints,
			allowedVideoConformancePoints: this.#allowedVideoConformancePoints,
			allowedDeviceTypes: this.#allowedDeviceTypes,
			RecordingInfoCSvalues: this.#RecordingInfoCSvalues,
			contentGuideCheck: this.#content_guide_validator,
			playlistCheck: this.#playlistCheck,
			validateReferencedAit: (element: XmlElement, role: string, errs: ErrorList, reference?: AIT_Reference) => this.#validateReferencedAit(element, role, errs, reference),
		})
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
			validateRelatedMaterial(this.#references, RelatedMaterial, "service list", SERVICE_LIST_RM, documentInfo, errs, "SL040")
		})
		checkSingleImageRelatedMaterial(ServiceList, "the service list", errs, "SL040-60")
		checkAgreementApplications(ServiceList, errs, "SL041")

		// check <ServiceList><RegionList> and remember regionID values
		const RegionList = ServiceList.getAnyNs(dvbi.e_RegionList)
		if (RegionList) {
			// recurse the regionlist - Regions can be nested in Regions
			RegionList.forEachNamedChildElement(dvbi.e_Region, (Region) => addRegion(this.#references, Region, 0, documentInfo, null, errs))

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
				validateAContentGuideSource(
					this.#references,
					CGSource,
					`${dvbi.e_ServiceList}.${dvbi.e_ContentGuideSourceList}.${dvbi.e_ContentGuideSource}[${++cgs}]`,
					documentInfo,
					errs,
					"SL070"
				)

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
		if (slGCS) validateAContentGuideSource(this.#references, slGCS, `${dvbi.e_ServiceList}.${dvbi.e_ContentGuideSource}`, documentInfo, errs, "SL080")

		errs.setW("num services", 0)

		// check <Service>
		let s = 0
		ServiceList.forEachNamedChildElement(dvbi.e_Service, (service) => {
			s++
			errs.setW("num services", s)
			validateService(
				this.#references,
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
				validateService(
					this.#references,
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
