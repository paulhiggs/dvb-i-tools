/**
 * slr_check.ts
 *
 *  DVB-I-tools
 *  Copyright (c) 2021-2026, Paul Higgs
 *  BSD-2-Clause license, see LICENSE.txt file
 *
 * Check a service list registry response
 */

import chalk from "chalk"

import { DeprecatedAttribute, parameterCheck } from "./common_errors.ts"
import { LoadLinkedApplicationCS } from "./classification_scheme_loaders.ts"
import { LoadGenres, LoadCountries, LoadLanguages } from "dvb-i-common/internal/reference_data_loaders.ts"
import type IANAlanguages from "dvb-i-common/internal/IANA_languages.ts"
import { keys, InvalidCountryCode, InvalidURL, CStermUsage } from "./common_errors.ts"
import { slVersions, dvbi, dvbiEA, dvbiEC, dvbisld, validApplicationTypes, DvbIApplicationTypes, XMLdocumentType } from "dvb-i-common/internal/DVB-I_definitions.ts"
import type { A177Revision } from "dvb-i-common/internal/revisions.ts"
import ErrorList, { APPLICATION, WARNING } from "./error_list.ts"
import { nestedTraversal } from "./traversal.ts"
import { currentMarket, currentRequest, isOutermostDocument, setDocumentRevision, setLanguageRegistry, setSignaturePolicies, ValidationScope } from "./safe_fetch.ts"
import { checkImageVariantRevision, withImageVariant } from "./image_variants.ts"
import { checkRegistryResponse, reportNoRequest, REQUEST_KEY } from "./request_checks.ts"
import { isInlineImage, offeringMismatch, providerMatches, registryQueryOfURL, registryQueryProblems, wantsInlineImages } from "dvb-i-common/internal/slr_query.ts"
import { checkConnection } from "./TLS_checks.ts"
import { dvbhb } from "./DVB-HB_definitions.ts"
import { checkHBServiceListEntryPoints } from "./DVB-HB_checks.ts"
import { offeringValues } from "./offering_checks.ts"
import { checkDocumentUrlLength, checkOutermostUrlLength } from "./URL_length.ts"
import { CheckExtension, EXTENSION_LOCATION_SERVICE_LIST_ENTRY_POINTS, EXTENSION_LOCATION_SERVICE_LIST_REGISTRY } from "./extension_check.ts"
import archiveDocument from "./document_archive.ts"
import { mpeg7 } from "dvb-i-common/internal/MPEG7_definitions.ts"
import { isMIME } from "dvb-i-common/internal/MIME_checks.ts"
import { checkXMLLangs, ValidateLanguage } from "./multilingual_element.ts"
import { isHTTPURL, isTAGURI } from "dvb-i-common/internal/pattern_checks.ts"
import { checkValidLogos, ValidateAnySignaturePolicy } from "./related_material_checks.ts"
import { checkAttributes, SchemaCheck, SchemaVersionCheck, SchemaLoad, checkTopElementsAndCardinality } from "./schema_checks.ts"
import { LoadSLschemas, validServiceListLogo, isA177specification_URN, a177versionFromURN } from "./sl_data_versions.ts"
import { LoadMarkets } from "./markets.ts"
import { marketSummary, newestPermitted, refusedRevision } from "./market_checks.ts"
import { LoadSLRschemas, SLR_GetSchema, SLR_SchemaVersion, SLR_SchemaSpecVersion } from "./slr_data_versions.ts"
import { tva, tvaEA } from "dvb-i-common/internal/TVA_definitions.ts"
import { DefaultProperty } from "dvb-i-common/internal/utils.ts"
import { ValidateSignaturePolicies } from "./signature_policies.ts"
import { FoundDocumentItems } from "./sl_check.ts"
import type { SL_Validator_Options, ValidatorOptions } from "./sl_check.ts"
import ClassificationScheme from "dvb-i-common/internal/classification_scheme.ts"
import ISOcountries from "dvb-i-common/internal/ISO_countries.ts"
import ServiceListCheck from "./sl_check.ts"
import type { StatsType } from "dvb-i-common/internal/globals.ts"
import type { XmlDocument, XmlElement } from "libxml2-wasm"

export function CheckDelivery(Delivery: XmlElement, SchemaVersion: A177Revision, ApplicationTypeCS: ClassificationScheme, errs: ErrorList, errCode: string) {
	Delivery.forEachNamedChildElement(dvbisld.e_DVBTDelivery, (DVBTDelivery) => {
		const originalNetworkID = DVBTDelivery.attr(dvbisld.a_originalNetworkID)
		if (originalNetworkID && SchemaVersion >= slVersions.r6)
			errs.addError(DeprecatedAttribute(originalNetworkID, SLR_SchemaSpecVersion(slVersions.r6), `${errCode}a`, "A177r8 clause 5.3.6.5, table 12e"))

		// A177r8 clause 5.3.6.5: the original networks are signalled in <OriginalNetworkID> elements, in place of the deprecated
		// @originalNetworkID (issue #229). The schemas of earlier revisions do not have the element
		const listed: number[] = []
		DVBTDelivery.forEachNamedChildElement(dvbisld.e_OriginalNetworkID, (OriginalNetworkID) => {
			const value = Number(OriginalNetworkID.content.trim())
			if (listed.includes(value))
				errs.addError({
					type: WARNING,
					code: `${errCode}i`,
					message: `original network ${OriginalNetworkID.content.trim()} is given more than once in ${dvbisld.e_DVBTDelivery.elementize()}`,
					fragment: OriginalNetworkID,
					key: `duplicate ${dvbisld.e_OriginalNetworkID.elementize()}`,
					clause: "A177r8 clause 5.3.6.5",
					description:
						"OriginalNetworkID identifies an original network to which one or more service instances in the service list belong: each original network is identified once.",
				})
			else listed.push(value)
		})
		if (originalNetworkID && listed.length > 0 && !listed.includes(Number(originalNetworkID.value.trim())))
			errs.addError({
				type: WARNING,
				code: `${errCode}j`,
				message: `${dvbisld.a_originalNetworkID.attribute(dvbisld.e_DVBTDelivery)} (${originalNetworkID.value.trim()}) is not one of the ${dvbisld.e_OriginalNetworkID.elementize()} elements (${listed.join(", ")})`,
				fragment: DVBTDelivery,
				key: `inconsistent original network`,
				clause: "A177r8 clause 5.3.6.5",
				description: `The deprecated ${dvbisld.a_originalNetworkID.attribute()} and the ${dvbisld.e_OriginalNetworkID.elementize()} elements that replace it should identify the same original networks.`,
			})
	})

	Delivery.forEachNamedChildElement(dvbisld.e_DVBSDelivery, (DVBSDelivery) => {
		if (DVBSDelivery.attr(dvbisld.a_originalNetworkID) && SchemaVersion >= slVersions.r6)
			errs.addError(DeprecatedAttribute(DVBSDelivery.attr(dvbisld.a_originalNetworkID)!, SLR_SchemaSpecVersion(slVersions.r6), `${errCode}b`, "A177r8 clause 5.3.6.7, table 12g"))
	})

	const ApplicationDelivery = Delivery.getAnyNs(dvbisld.e_ApplicationDelivery)
	if (ApplicationDelivery) {
		ApplicationDelivery.forEachNamedChildElement(dvbisld.e_ApplicationType, (ApplicationType) => {
			ApplicationType.content.split(/\s+/).forEach((appType) => {
				const appType_clean = appType.trim()
				if (appType_clean.length > 0 && !ApplicationTypeCS.isLeaf(appType_clean)) {
					errs.addError({
						code: `${errCode}c`,
						message: CStermUsage(appType_clean, "ApplicationType", true),
						fragment: ApplicationType,
						key: `invalid application type`,
						clause: "A177r8 clause 5.3.6.8, table 12h",
						description: "Values shall be taken from the LinkedApplicationCS.",
					})
				}
			})
			const Application_contentType = ApplicationType.attrAnyNsValueOr(dvbisld.a_contentType)
			if (Application_contentType) {
				if (!validApplicationTypes.includes(Application_contentType))
					errs.addError({
						code: `${errCode}d`,
						message: `${Application_contentType.quote()} is not a valid application type`,
						fragment: ApplicationType,
						key: `invalid ${tva.a_contentType.attribute(dvbisld.e_ApplicationType)}`,
						clause: "A177r8 clause 5.3.6.9, table 12i",
						description: "The MIME type of the application or application signalling, as defined in clause 5.2.3, table 7.",
					})
				if (Application_contentType == dvbi.XML_AIT_CONTENT_TYPE) {
					const xmlAitApplicationType = ApplicationType.attrAnyNsValueOr(dvbisld.a_xmlAitApplicationType)
					if (xmlAitApplicationType) {
						if (!isMIME(xmlAitApplicationType))
							// this should not happen as the schema only allows valid MIME types, but check anyway
							errs.addError({
								code: `${errCode}e`,
								message: `${dvbisld.a_xmlAitApplicationType.attribute()} must contain the MIME type of the signalled application`,
								fragment: ApplicationType,
								key: "invalid format",
								clause: "A177r8 clause 5.2.4.1",
								description: "Other MIME type values may also be signalled for applications specific to the DVB-I client or the underlying platform.",
							})
						else if (!DvbIApplicationTypes.includes(xmlAitApplicationType))
							errs.addError({
								code: `${errCode}f`,
								clause: "A177r8 clause 5.2.4.1",
								description: "The application types of an XML AIT that a DVB-I client runs are application/vnd.hbbtv.xhtml+xml, text/html and application/xhtml+xml.",
								type: WARNING,
								message: `non-standard application type (${xmlAitApplicationType}) specified`,
								fragment: ApplicationType,
								key: "non-standard",
							})
					} else
						errs.addError({
							code: `${errCode}g`,
							message: `${dvbisld.a_xmlAitApplicationType.attribute()} must be specified when ${dvbisld.a_contentType.attribute()}=${dvbi.XML_AIT_CONTENT_TYPE.quote()}`,
							fragment: ApplicationType,
							key: `missing ${dvbisld.a_xmlAitApplicationType.attribute(dvbisld.e_ApplicationType)}`,
							clause: "A177r8 clause 5.3.6.8, table 12h",
							description: `If @contentType=${dvbi.XML_AIT_CONTENT_TYPE.quote()}, the ${dvbisld.a_xmlAitApplicationType} attribute shall be included ...`,
						})
				}
			}
		})
	}

	Delivery.forEachNamedChildElement(dvbi.e_OtherDeliveryParameters, (Extension) => {
		CheckExtension(Extension, EXTENSION_LOCATION_SERVICE_LIST_REGISTRY, errs, `${errCode}h`)
	})
}

type SLR_Validator_Options = SL_Validator_Options

// the <MediaUri> elements of an element and its descendants that give an image inline, as a data: URI (issue #173)
function inlineImages(element: XmlElement): XmlElement[] {
	const found: XmlElement[] = []
	const walk = (parent: XmlElement) =>
		parent.forEachChildElement((child) => {
			if (child.name == tva.e_MediaUri && isInlineImage(child.content)) found.push(child)
			else walk(child)
		})
	walk(element)
	return found
}

export default class ServiceListRegistryCheck {
	#numRequests: number
	#knownCountries: ISOcountries
	#knownLanguages: IANAlanguages
	#allowedGenres: ClassificationScheme
	#allowedApplicationTypes: ClassificationScheme
	#service_list_validator?: ServiceListCheck

	constructor(opts: ValidatorOptions, sl_checker?: ServiceListCheck) {
		DefaultProperty(opts, "useURLs", false)
		DefaultProperty(opts, "async", true)
		DefaultProperty(opts, "verbose", true)
		DefaultProperty(opts, "traverse", false)

		LoadSLschemas(opts)
		LoadSLRschemas(opts)
		LoadMarkets(opts)

		this.#numRequests = 0

		this.#knownCountries = opts?.countries || LoadCountries(opts)
		this.#knownLanguages = opts?.languages || LoadLanguages(opts)

		if (opts.verbose) console.log(chalk.yellow.underline("loading classification schemes..."))
		this.#allowedGenres = opts?.genres || LoadGenres(opts)
		this.#allowedApplicationTypes = opts?.appfmts || LoadLinkedApplicationCS(opts)

		this.#service_list_validator = sl_checker ?? undefined
	}

	stats(): StatsType {
		return {
			numRequests: this.#numRequests,
			numKnownCountries: this.#knownCountries?.count(),
			numAllowedGenres: this.#allowedGenres?.count(),
			numAllowedApplicationTypes: this.#allowedApplicationTypes?.count(),
		}
	}

	/*private*/ #doSchemaVerification(ServiceListRegistry: XmlDocument, errs: ErrorList, errCode: string, report_schema_version: boolean = true) {
		// a market can have its own schema for the revision (issue #119)
		const x = SLR_GetSchema(ServiceListRegistry.root.namespaceUri, currentMarket(SLR_SchemaVersion(ServiceListRegistry.root.namespaceUri)))
		if (x && x.schema) {
			SchemaCheck(ServiceListRegistry, x.schema, x.filename, errs, `${errCode}:${SLR_SchemaVersion((ServiceListRegistry.root as XmlElement).documentNamespace())}`)
			if (report_schema_version) SchemaVersionCheck(ServiceListRegistry, x.status, errs, `${errCode}:`, newestPermitted(SLR_SchemaVersion(ServiceListRegistry.root.namespaceUri)))
			return true
		}
		return false
	}

	/**
	 * validate the <Genre> elements specified
	 *
	 * @param {XmlElement} Offering  the element whose children should be checked
	 * @param {ErrorList}  errs      errors found in validaton
	 * @param {string}     errCode   error code prefix to be used in reports
	 */
	/* private */ #ValidateGenre(Offering: XmlElement, errs: ErrorList, errCode: string) {
		if (!parameterCheck("ValidateGenre", Offering, dvbisld.e_ServiceListOffering, errs, "GE000")) return

		Offering.forEachNamedChildElement(tva.e_Genre, (Genre) => {
			const genreValue = Genre.attrAnyNsValueOr(tva.a_href)
			if (genreValue && !this.#allowedGenres.has(genreValue))
				errs.addError({
					code: `${errCode}-2`,
					key: "invalid genre",
					message: `invalid ${tva.a_href.attribute()} value ${genreValue.quote()} for ${tva.e_Genre.elementize()}`,
					fragment: Genre,
					clause: "A177r8 clause 5.3.5, table 12",
					description: "The genre of the contents available for the service list",
				})
		})
	}

	/**
	 * validate the <RelatedMaterial> element
	 *
	 * @param {XmlElement} RelatedMaterial  the element whose children should be checked
	 * @param  {FoundDocumentItems} documentInfo
	 *                  signaturePolicies    Signature Verification policies defined in this service list
	 * @param {ErrorList}  errs              errors found in validaton
	 * @param {string}     errCode           error code prefix to be used in reports
	 */
	/* private */ #ValidateRelatedMaterial(RelatedMaterial: XmlElement, documentInfo: FoundDocumentItems, errs: ErrorList, errCode: string) {
		const HowRelated = RelatedMaterial.getAnyNs(tva.e_HowRelated)
		if (!HowRelated) {
			errs.addError({
				code: `${errCode}-2`,
				clause: "A177r8 clause 6.10.13, table 59",
				description:
					"HowRelated is mandatory in a RelatedMaterial element, and describes the type of related material with an item from the HowRelatedCS vocabulary in its @href attribute.",
				message: `${tva.e_HowRelated.elementize()} not specified for ${tva.e_RelatedMaterial.elementize()}`,
				line: RelatedMaterial.line,
				key: `no ${tva.e_HowRelated}`,
			})
			return
		}
		checkAttributes(HowRelated, [tva.a_href], [], tvaEA.HowRelated, errs, `${errCode}-5`)
		if (HowRelated.attrAnyNs(tva.a_href) && !validServiceListLogo(HowRelated))
			errs.addError({
				code: `${errCode}-6`,
				fragment: HowRelated,
				message: `Value of ${tva.e_HowRelated.elementize()} does not specify a Service List Logo`,
				key: keys.k_InvalidHRef,
				clause: "A177r8 clause 5.3.5, table 12 and clause 5.2.6.1",
				description: "Additional material related to the service. Use to signal the following: Service list logos",
			})
		checkValidLogos(RelatedMaterial, "Service List Registry", documentInfo, errs, `${errCode}-7`, "serviceListLogo")
	}

	/* private */ #CheckOrganisationType(Organisation: XmlElement, errs: ErrorList, errCode: string) {
		/**
		 * A DVB OrganisationType is a reduced set of the elements defined in mpeg7:OrganisationType (ISO/IEC 15938-5: 7.4.5)
		 */
		// OrganisationType @regulatorListFlag checked by schema
		// OrganisationType <Name> checked by schema
		// OrganisationType <Kind> checked by schema
		// OrganisationType <ContactName> checked by schema
		// OrganisationType <Jurisdiction> checked by schema
		// OrganisationType <Address> checked by schema
		// OrganisationType <ElectronicAddress> checked by schema

		checkAttributes(Organisation, [], [dvbisld.a_regulatorFlag], [dvbisld.a_regulatorFlag], errs, `${errCode}-10`)
		checkTopElementsAndCardinality(
			Organisation,
			[
				{ name: mpeg7.e_Name, maxOccurs: Infinity },
				{ name: mpeg7.e_Kind, minOccurs: 0 },
				{ name: mpeg7.e_ContactName, minOccurs: 0 },
				{ name: mpeg7.e_Jurisdiction, minOccurs: 0 },
				{ name: mpeg7.e_Address, minOccurs: 0 },
				{ name: mpeg7.e_ElectronicAddress, minOccurs: 0 },
			],
			dvbiEC.OrganizationType,
			false,
			errs,
			`${errCode}-20`
		)
	}

	/* private */ #CheckServiceListOffering(Offering: XmlElement, documentInfo: FoundDocumentItems, errs: ErrorList, errCode: string) {
		const offeringNamespace = Offering.documentNamespace()
		// ServiceListOfferingType @regulatorListFlag checked by schema

		// check ServiceListOfferingType@lang
		const Offering_lang = Offering.attrAnyNsValueOr(tva.a_lang)
		if (Offering_lang) ValidateLanguage(Offering_lang, errs, `${errCode}-10`, Offering.line)

		//check <ServiceListName>
		checkXMLLangs(dvbisld.e_ServiceListName, dvbisld.e_ServiceListOffering, Offering, errs, `${errCode}-20`)

		// check <ServiceListOffering><ServiceListURI>
		// the lowest revision found so far: unknown (level -1) is lower than every revision
		let lowest_version: A177Revision = slVersions.unknown,
			found_versioned_URI = false
		Offering.forEachNamedChildElement(dvbisld.e_ServiceListURI, (ListURI) => {
			if (ListURI.attrAnyNs(dvbisld.a_standardVersion)) found_versioned_URI = true
			// check ServiceListURI
			const ListURI_standardVersion = ListURI.attrAnyNsValueOr(dvbisld.a_standardVersion)

			if (SLR_SchemaVersion(offeringNamespace) >= slVersions.r7) {
				// check @standardVersion
				if (found_versioned_URI && !ListURI.attrAnyNs(dvbisld.a_standardVersion)) {
					errs.addError({
						code: `${errCode}-31`,
						message: `${dvbisld.e_ServiceListURI} elements without ${dvbisld.a_standardVersion.attribute()} must be listed before versioned URIs`,
						fragment: ListURI,
						key: "improper semantics",
						clause: "A177r8 clause 5.3.5, table 12",
						description: "A ServiceListURI without the @standardVersion attribute should be specified first, for compatibility with any client that does not support versioning",
					})
				}

				if (ListURI_standardVersion) {
					if (isA177specification_URN(ListURI_standardVersion)) {
						const versionFound = a177versionFromURN(ListURI_standardVersion)
						// check the values are incrementing
						if (versionFound != slVersions.unknown) {
							if (versionFound < lowest_version)
								errs.addError({
									code: `${errCode}-32`,
									message: `values specified for ${dvbisld.a_standardVersion.attribute(dvbisld.e_ServiceListURI)} should be in increasing order`,
									fragment: ListURI,
									key: "wrong order",
									clause: "A177r8 clause 5.3.5, table 12",
									description:
										"URIs for the same Service List compatible with different DVB-I standard versions shall be signalled with a @standardVersion attribute in increasing version order.",
								})
							lowest_version = versionFound
						}
					} else
						errs.addError({
							code: `${errCode}-33`,
							message: `value specified for ${dvbisld.a_standardVersion.attribute(dvbisld.e_ServiceListURI)} is not a valid specification version URN`,
							fragment: ListURI,
							key: "invalid specifiction URN",
							clause: "A177r8 clause 4.6.1.1, table 1c",
							description: "ServiceListURI@standardVersion is one of the URNs of table 1c, which lists the DVB-I standard versions supported by the versioning mechanism.",
						})
				}
			}
			const ListURI_verifyVersion = ListURI_standardVersion ? a177versionFromURN(ListURI_standardVersion) : SLR_SchemaVersion(offeringNamespace)

			const ListURI_contentType = ListURI.attrAnyNsValueOr(dvbisld.a_contentType) // its a required attribute so should always exist
			if (ListURI_contentType) {
				const _bad_content_type_description =
					"For ServiceListURI elements specified for Version less than or equal to relase 6 (see table 1c) the @contentType attribute shall be application/vnd.dvb.dvbisl+xml otherwise it should be application/xml"
				// a @standardVersion that is not one of table 1c is reported above, and does not say which @contentType applies
				if (ListURI_verifyVersion.known && ListURI_verifyVersion <= slVersions.r6 && ListURI_contentType != dvbi.CONTENT_TYPE_SERVCE_LIST) {
					errs.addError({
						type: WARNING,
						code: `${errCode}-34`,
						message: `${dvbisld.a_contentType.attribute()} should be ${dvbi.CONTENT_TYPE_SERVCE_LIST.quote()} for A177r6 and below`,
						fragment: ListURI,
						key: "invalid value",
						clause: "A177r8 clause 5.3.5, table 12",
						description: _bad_content_type_description,
					})
				}
				if (ListURI_verifyVersion >= slVersions.r7 && ListURI_contentType != XMLdocumentType) {
					errs.addError({
						type: WARNING,
						code: `${errCode}-34`,
						message: `${dvbisld.a_contentType.attribute()} should be ${XMLdocumentType.quote()} for A177r7 and above`,
						fragment: ListURI,
						key: "invalid value",
						clause: "A177r8 clause 5.3.5, table 12",
						description: _bad_content_type_description,
					})
				}
			}

			if (ListURI_contentType && ListURI_standardVersion && a177versionFromURN(ListURI_standardVersion) >= slVersions.r7 && ListURI_contentType != dvbi.XML_APP) {
				errs.addError({
					code: `${errCode}-35`,
					message: `${dvbisld.a_contentType.attribute()} must be ${dvbi.XML_APP.quote()} for A177r7 and above`,
					fragment: ListURI,
					key: "invalid value",
					clause: "A177r8 clause 5.3.5, table 12",
					description:
						"For ServiceListURI elements specified for Version less than or equal to relase 6 (see table 1c) the @contentType attribute shall be application/vnd.dvb.dvbisl+xml otherwise it should be application/xml",
				})
			}

			// check <ServiceListURI><URI>
			const URI = ListURI.getAnyNs(dvbisld.e_URI)
			if (URI) {
				if (!isHTTPURL(URI.content)) errs.addError(InvalidURL(URI.content, URI, dvbisld.e_URI.elementize(), `${errCode}-36`, "A177r8 clause 5.3.7, table 12j"))
				checkDocumentUrlLength(URI.content.trim(), URI, `the ${dvbisld.e_URI.elementize()} of ${dvbisld.e_ServiceListURI.elementize()}`, errs)
				const policy = ValidateAnySignaturePolicy(URI, documentInfo, errs, `${errCode}-37`)
				// the service list's server is checked against the policy even when the service list is not traversed into
				if (policy) checkConnection(URI, URI.content.trim(), policy, errs)

				if (currentRequest().traverse && this.#service_list_validator) {
					// with the image variant of the validation (issue #153)
					const slURL = withImageVariant(URI.content.trim())
					const sl_errs = nestedTraversal(errs, slURL, "SL", "Nested Service List")
					// with the values of the offering it is compared with (issue #233)
					if (sl_errs) this.#service_list_validator.validateServiceList(URI, slURL, sl_errs, offeringValues(Offering, ListURI))
				}
			}
		})

		// check <ServiceListOffering><Delivery>
		const Delivery = Offering.getAnyNs(dvbisld.e_Delivery)
		if (Delivery) CheckDelivery(Delivery, SLR_SchemaVersion(offeringNamespace), this.#allowedApplicationTypes, errs, `${errCode}-40`)

		// check <ServiceListOffering><Language>
		Offering.forEachNamedChildElement(dvbisld.e_Language, (Language) => {
			checkAttributes(Language, [], [], tvaEA.AudioLanguage, errs, `${errCode}-41`)
			ValidateLanguage(Language.content, errs, `${errCode}-42`, Language.line, `the ${Language.name.elementize()} value`)
		})

		// check <ServiceListOffering><Genre>
		this.#ValidateGenre(Offering, errs, `${errCode}-44`)

		// check <ServiceListOffering><TargetCountry>, a comma separated list of country codes (tva:ISO-3166-List)
		Offering.forEachNamedChildElement(dvbisld.e_TargetCountry, (TargetCountry) => {
			for (const country of TargetCountry.content.split(",").map((c) => c.trim()))
				if (!this.#knownCountries.isISO3166code(country))
					errs.addError({
						code: `${errCode}-50`,
						clause: "A177r8 clause 5.3.5, table 12",
						description: "TargetCountry is the country code or a list of country codes indicating the countries where the service is intended to be received.",
						message: InvalidCountryCode(country, null, dvbisld.e_ServiceListOffering.elementize()),
						fragment: TargetCountry,
						key: keys.k_InvalidCountryCode,
					})
		})

		// check <ServiceListOffering><RelatedMaterial>
		Offering.forEachNamedChildElement(tva.e_RelatedMaterial, (RelatedMaterial) => {
			this.#ValidateRelatedMaterial(RelatedMaterial, documentInfo, errs, `${errCode}-60`)
		})

		// <ServiceListOffering><SRSSupport> validated by schema

		// check <ServiceListOffering><ServiceListId>
		const ServiceListId = Offering.getAnyNs(dvbisld.e_ServiceListId)
		if (ServiceListId && !isTAGURI(ServiceListId.content))
			errs.addError({
				code: `${errCode}-70`,
				message: `${ServiceListId.content.quote()} is not a valid service list identifier`,
				fragment: ServiceListId,
				key: keys.k_InvalidTag,
				clause: "A177r8 clause 5.3.5, table 12 and clause 5.2.2",
				description: "service list identifier should be a tag: URI according to IETF RFC 4151",
			})
	}

	/**
	 * validate a service list registry response, a Service List Entry Points document, and add the findings
	 * to errs. With traverse, the service lists it offers are retrieved and validated too
	 *
	 * @param {string | Uint8Array} SLRtext  the response: its bytes, which are decoded in the encoding that XML gives them
	 * @param {ErrorList} errs               where the findings are added. Use a new list for each document
	 * @param {SLR_Validator_Options} options  the choices of the validation (ValidationOptions), and what is known about this
	 *                                       document: documentUrl, the URL of the query, which the response is checked against,
	 *                                       and documentResponse
	 * @returns {Promise<void>} once the document, and any it traverses into, are validated
	 */
	/*public*/ async doValidateServiceListRegistry(SLRtext: string | Uint8Array, errs: ErrorList, options: SLR_Validator_Options = {}): Promise<void> {
		this.#numRequests++
		// collects the network work (traversal, referenced resources) that is performed once the rules below have been checked
		using scope = ValidationScope.open(options)
		// the language tags of the registry, and of the service lists it traverses into, are checked against its registry
		setLanguageRegistry(this.#knownLanguages)
		const request = currentRequest()

		if (!SLRtext) {
			errs.addError({
				type: APPLICATION,
				code: "SR000",
				message: "doValidateServiceListRegistry() called with SLRtext==null",
			})
			return
		}

		// 'using' disposes the document (WASM memory) on every exit from this method, including early returns and exceptions
		using SLR = SchemaLoad(SLRtext, errs, "SR001")
		if (!SLR) return
		archiveDocument(errs, scope.depth == 0 ? request.log_prefix : undefined, false)

		if (SLR.root.name !== dvbisld.e_ServiceListEntryPoints) {
			errs.addError({
				code: "SR003",
				message: `Root element is not ${dvbisld.e_ServiceListEntryPoints.elementize()}`,
				line: SLR.root.line,
				key: keys.k_XSDValidation,
				clause: "A177r8 clause 5.3.1",
				description: `the root element of the service list registry XML instance document must be ${dvbisld.e_ServiceListEntryPoints.elementize()}`,
			})
			return
		}
		if (!SLR.root.namespaceUri) {
			errs.addError({
				code: "SR005",
				message: `namespace is not provided for ${dvbisld.e_ServiceListEntryPoints.elementize()}`,
				line: SLR.root.line,
				key: keys.k_XSDValidation,
				clause: "A177r8 clause 5.3.1",
				description: `the namespace for ${dvbisld.e_ServiceListEntryPoints.elementize()} is required to ensure appropriate syntax and semantic checking`,
			})
			return
		}

		// the market settings of its revision apply to the findings of the registry (issue #119)
		setDocumentRevision(SLR_SchemaVersion(SLR.root.namespaceUri))
		// a revision that the market does not permit is reported, and the response is not validated (decision 29)
		if (refusedRevision(SLR_SchemaVersion(SLR.root.namespaceUri), SLR.root as XmlElement, errs)) return
		// an image variant that the revision does not define (issue #153)
		checkImageVariantRevision(SLR_SchemaVersion(SLR.root.namespaceUri), SLR.root as XmlElement, errs)
		// the Content-Type of the response it came in, when it has one (issue #172)
		if (options.documentResponse) checkRegistryResponse(options.documentResponse, options.documentUrl, SLR.root as XmlElement, errs)
		// the length of the URL of the document given (issue #237)
		checkOutermostUrlLength(options.documentUrl, SLR.root as XmlElement, errs)
		if (!this.#doSchemaVerification(SLR as XmlDocument, errs, "SR005", request.report_schema_version)) {
			errs.addError({
				code: "SR010",
				message: `Unsupported namespace ${(SLR.root as XmlElement).documentNamespace().quote()}`,
				clause: "A177r8 clause 4.6.1.1, table 1c, and annex A.2",
				description:
					"The XML namespaces used in a Service List and all metadata endpoints signalled within shall be consistent with the DVB-I standard version signalled for that Service List.",
				key: keys.k_XSDValidation,
			})
			return
		}

		const ServiceListRegistry = SLR.root as XmlElement
		const slrRequiredAttributes = [],
			slrOptionalAttributes = ["schemaLocation"]
		const SLRversion = SLR_SchemaVersion(ServiceListRegistry.documentNamespace())
		if (SLRversion >= slVersions.r3) slrRequiredAttributes.push(tva.a_lang)
		if (SLRversion >= slVersions.r6) slrOptionalAttributes.push(dvbi.a_version)
		checkAttributes(ServiceListRegistry, slrRequiredAttributes, slrOptionalAttributes, dvbiEA.ServiceListEntryPoints, errs, "SR011")

		// check ServiceListEntryPoints@lang
		const SLRlang = ServiceListRegistry.attrAnyNsValueOr(tva.a_lang)
		if (SLRlang) ValidateLanguage(SLRlang, errs, "SR012", ServiceListRegistry.line)

		//<ServiceListEntryPoints><ServiceListRegistryEntry>
		const RegistryEntity = ServiceListRegistry.getAnyNs(dvbisld.e_ServiceListRegistryEntity)
		if (RegistryEntity) this.#CheckOrganisationType(RegistryEntity, errs, "SR051")

		//<ServiceListEntryPoints><SignaturePolicies>
		const documentInfo = new FoundDocumentItems(true) // collectiom of things we learn when parsing the service list
		documentInfo.signaturePolicies = ValidateSignaturePolicies(ServiceListRegistry, errs, "SR060")
		// references in this document, and in the documents it traverses into, are resolved against these policies
		setSignaturePolicies(documentInfo.signaturePolicies)

		//<ServiceListEntryPoints><ProviderOffering>
		ServiceListRegistry.forEachNamedChildElement(dvbisld.e_ProviderOffering, (ProviderOffering) => {
			const Provider = ProviderOffering.getAnyNs(dvbisld.e_Provider)
			if (Provider) this.#CheckOrganisationType(Provider, errs, "SR081")

			ProviderOffering.forEachNamedChildElement(dvbisld.e_ServiceListOffering, (ServiceListOffering) => {
				this.#CheckServiceListOffering(ServiceListOffering, documentInfo, errs, "SR082")
			})
		})

		//<ServiceListEntryPoints><Extension>
		ServiceListRegistry.forEachNamedChildElement(dvbi.e_Extension, (Extension) => {
			CheckExtension(Extension, EXTENSION_LOCATION_SERVICE_LIST_ENTRY_POINTS, errs, "SR089")
			// the description of a DVB-HB Local Server (A179r2 clause 9.2.2, issue #247)
			if (Extension.attrAnyNsValueOr(dvbi.a_extensionName) == dvbhb.extensionName) checkHBServiceListEntryPoints(Extension, errs, "SR090")
		})

		// the response against the query it was requested with (issue #173): without the URL, the checks that apply are
		// recorded as not made (ErrorList.checksNotMade, #271)
		if (options.documentUrl) this.#checkAgainstQuery(ServiceListRegistry, options.documentUrl, errs)
		else {
			const notChecked: string[] = []
			if (ServiceListRegistry.hasChild(dvbisld.e_ProviderOffering)) notChecked.push("the offerings against the query of the request (REQ010)")
			if (inlineImages(ServiceListRegistry).length > 0) notChecked.push("the inline images against the inlineImages of the request (REQ011)")
			reportNoRequest(notChecked, errs)
		}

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
	 * the response against the query it was requested with (issue #173, A177r8bis clause 5.1.3.2), with the matching of
	 * the validator's own registry (slr_query.ts):
	 * - REQ010: a <ProviderOffering> that is not for the ProviderName, or a <ServiceListOffering> that does not match the
	 *           TargetCountry, regulatorListFlag, Delivery, Language or Genre of the query
	 * - REQ011: an image given as a data: URI, when the query does not have inlineImages=true
	 * - REQ012 (warning): the query has an undefined parameter or an invalid value, which a registry answers with 400
	 *
	 * @param {XmlElement} ServiceListRegistry  the <ServiceListEntryPoints> of the response
	 * @param {string}     documentUrl          the URL of the query
	 * @param {ErrorList}  errs                 where the findings are reported
	 */
	/* private */ #checkAgainstQuery(ServiceListRegistry: XmlElement, documentUrl: string, errs: ErrorList): void {
		let url: URL
		try {
			url = new URL(documentUrl)
		} catch {
			return
		}
		const CLAUSE = "A177r8bis clause 5.1.3.2"
		const query = registryQueryOfURL(url),
			values = query.values
		const requested = (name: string) => `${name}=${(values[name] ?? []).join(",")}`

		const problems = registryQueryProblems(query, {
			isCountry: (country) => this.#knownCountries.isISO3166code(country, false),
			isGenre: (genre) => this.#allowedGenres.has(genre),
		})
		if (problems.length > 0 && isOutermostDocument())
			errs.addError({
				type: WARNING,
				code: "REQ012",
				message: `the query does not meet clause 5.1.3.2: ${problems.join("; ")}, so a Service List Registry should answer it with 400 (Bad Request) (requested with ${documentUrl})`,
				line: ServiceListRegistry.line,
				key: REQUEST_KEY,
				clause: CLAUSE,
				description: "An HTTP 400 (Bad Request) response shall be returned if an undefined query parameter is provided, or if an invalid value is provided for a query parameter",
			})

		const nameOf = (element: XmlElement | null | undefined, child: string) => element?.getAnyNs(child)?.content.quote() ?? ""
		ServiceListRegistry.forEachNamedChildElement(dvbisld.e_ProviderOffering, (ProviderOffering) => {
			if (!providerMatches(ProviderOffering, values)) {
				errs.addError({
					code: "REQ010",
					message: `the provider ${nameOf(ProviderOffering.getAnyNs(dvbisld.e_Provider), dvbi.e_Name)} is not one of those requested (${requested(dvbi.e_ProviderName)}) (requested with ${documentUrl})`,
					line: ProviderOffering.line,
					key: REQUEST_KEY,
					clause: CLAUSE,
					description: "The query response includes the Service List Entry Points matching the query parameters",
				})
				return
			}
			ProviderOffering.forEachNamedChildElement(dvbisld.e_ServiceListOffering, (ServiceListOffering) => {
				const parameter = offeringMismatch(ServiceListOffering, values)
				if (parameter)
					errs.addError({
						code: "REQ010",
						message: `the service list offering ${nameOf(ServiceListOffering, dvbisld.e_ServiceListName)} does not match the ${parameter} of the query (${requested(parameter)}) (requested with ${documentUrl})`,
						line: ServiceListOffering.line,
						key: REQUEST_KEY,
						// the delivery systems that each Delivery value selects are those of table 12b (issue #273)
						clause: parameter == dvbi.e_Delivery ? `${CLAUSE} and clause 5.3.6.1, table 12b` : CLAUSE,
						description:
							"Multiple values for a parameter are alternatives, and an offering that does not specify the parameter matches it. The query response includes only the Service List Entry Points matching the query parameters",
					})
			})
		})

		if (!wantsInlineImages(values))
			inlineImages(ServiceListRegistry).forEach((MediaUri) =>
				errs.addError({
					code: "REQ011",
					message: `an image is given inline (as a data: URI), but the query does not have inlineImages=true (requested with ${documentUrl})`,
					line: MediaUri.line,
					key: REQUEST_KEY,
					clause: CLAUSE,
					description:
						"If inlineImages is not provided, the Service List Registry shall assume a value of false and only HTTP URLs to graphical elements will be provided in the response",
				})
			)
	}

	/**
	 * validate the service list and record any errors
	 *
	 * @param {string} SLRtext  The service list text to be validated
	 * @returns {ErrorList} Errors found in validaton
	 */
	/*public*/
	/* validateServiceListRegistry(SLRtext: string) : Promise<ErrorList> {
		const errs = new ErrorList();
		this.doValidateServiceListRegistry(SLRtext, errs);

		// eslint-disable-next-line @typescript-eslint/no-unused-vars
		return new Promise((resolve, reject) => {
			resolve(errs);
		});
	}
	*/
}
