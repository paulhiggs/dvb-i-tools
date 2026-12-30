/**
 * offering_checks.ts
 *
 *  DVB-I-tools
 *  Copyright (c) 2026, Paul Higgs
 *  BSD-2-Clause license, see LICENSE.txt file
 *
 * Compare a service list with the ServiceListOffering of the registry that it was traversed from (A177r8 clause 5.3.5,
 * issue #233). The values of the offering are given to the validation of the service list as values that belong to that
 * document, as the content guide endpoints are given to a content guide document
 */

import type { XmlElement } from "libxml2-wasm"

import { dvbi, dvbisld } from "dvb-i-common/internal/DVB-I_definitions.ts"
import ErrorList from "./error_list.ts"
import { mlLanguage, NO_DOCUMENT_LANGUAGE } from "./multilingual_element.ts"
import type { A177Revision } from "dvb-i-common/internal/revisions.ts"
import { a177versionFromURN, isA177specification_URN } from "./sl_data_versions.ts"

// initialise string formatting extensions
import "dvb-i-common/internal/string_extensions.ts"

// the values of a ServiceListOffering that the service list it refers to is compared with
export type ServiceListOfferingValues = Readonly<{
	id?: string // ServiceListOffering.ServiceListId
	names: ReadonlyArray<Readonly<{ lang: string; name: string }>> // ServiceListOffering.ServiceListName, with their languages
	standardVersion?: string // ServiceListURI@standardVersion of the URI the service list was requested with
}>

/**
 * the values of a ServiceListOffering, for the service list requested with one of its ServiceListURI
 *
 * @param {XmlElement} Offering  the <ServiceListOffering> element
 * @param {XmlElement} ListURI   the <ServiceListURI> element the service list is requested with
 * @returns {ServiceListOfferingValues} the values the service list is compared with
 */
export function offeringValues(Offering: XmlElement, ListURI: XmlElement): ServiceListOfferingValues {
	const names: { lang: string; name: string }[] = []
	Offering.forEachNamedChildElement(dvbisld.e_ServiceListName, (ServiceListName) => names.push({ lang: mlLanguage(ServiceListName), name: ServiceListName.content.trim() }))
	return Object.freeze({
		id: Offering.getAnyNs(dvbisld.e_ServiceListId)?.content.trim(),
		names: Object.freeze(names),
		standardVersion: ListURI.attrAnyNsValueOr(dvbisld.a_standardVersion)?.trim(),
	})
}

const languageOf = (lang: string) => (lang == NO_DOCUMENT_LANGUAGE ? "the default language" : `xml:lang=${lang.quote()}`)

/**
 * compare a service list with the offering of the registry that it was traversed from (A177r8 clause 5.3.5, table 12)
 *
 * @param {XmlElement}                ServiceList  the root element of the service list
 * @param {ServiceListOfferingValues} offering     the values of the offering
 * @param {A177Revision}              revision     the revision of A177 of the service list, from its namespace
 * @param {ErrorList}                 errs         where the findings are reported
 */
export function checkAgainstOffering(ServiceList: XmlElement, offering: ServiceListOfferingValues, revision: A177Revision, errs: ErrorList): void {
	const id = ServiceList.attrAnyNsValueOr(dvbi.a_id)?.trim()
	if (offering.id && id != offering.id)
		errs.addError({
			code: "SLO001",
			message: `${dvbi.a_id.attribute(dvbi.e_ServiceList)} (${(id ?? "").quote()}) is not the ${dvbisld.e_ServiceListId.elementize()} of the registry offering (${offering.id.quote()})`,
			line: ServiceList.line,
			key: "registry offering",
			clause: "A177r8 clause 5.3.5, table 12",
			description: "ServiceListOffering.ServiceListId is the unique identifier of the Service List. If ServiceList@id does not match it, it should be considered an error.",
		})

	const listNames = new Map<string, string[]>()
	ServiceList.forEachNamedChildElement(dvbi.e_Name, (Name) => {
		const lang = mlLanguage(Name).toLowerCase()
		listNames.set(lang, [...(listNames.get(lang) ?? []), Name.content.trim()])
	})
	offering.names.forEach((offered) => {
		const names = listNames.get(offered.lang.toLowerCase())
		if (!names?.includes(offered.name))
			errs.addError({
				code: "SLO002",
				message: `the ${dvbisld.e_ServiceListName.elementize()} of the registry offering in ${languageOf(offered.lang)} (${offered.name.quote()}) is not ${names ? `the ${dvbi.e_Name.elementize()} of the service list (${names.map((n) => n.quote()).join(", ")})` : `a ${dvbi.e_Name.elementize()} of the service list`}`,
				line: ServiceList.line,
				key: "registry offering",
				clause: "A177r8 clause 5.3.5, table 12",
				description: "ServiceListOffering.ServiceListName is the name of the Service List. It shall be the same as ServiceList.Name.",
			})
	})

	if (offering.standardVersion && isA177specification_URN(offering.standardVersion)) {
		const offered = a177versionFromURN(offering.standardVersion)
		if (revision.known && offered.known && revision != offered)
			errs.addError({
				code: "SLO003",
				message: `the service list was requested with a ${dvbisld.e_ServiceListURI.elementize()} for ${offering.standardVersion.quote()}, but its namespace is of A177r${revision}`,
				line: ServiceList.line,
				key: "registry offering",
				clause: "A177r8 clause 4.6.1.1, 4.6.1.4, 5.3.5",
				description:
					"ServiceListURI@standardVersion signals the DVB-I standard version that the Service List at that URI is compatible with, and the XML namespaces used in a Service List shall be consistent with the DVB-I standard version signalled for it.",
			})
	}
}
