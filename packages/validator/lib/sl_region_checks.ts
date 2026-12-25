/**
 * sl_region_checks.ts
 *
 *  DVB-I-tools
 *  Copyright (c) 2021-2026, Paul Higgs
 *  BSD-2-Clause license, see LICENSE.txt file
 *
 * The rules of a <Region> of the <RegionList> of a service list, and of the regions it contains (A177r8 clause 5.6.2.1,
 * table 38), which are recorded for the rules of the target regions (issue #328, from sl_check.ts)
 */

import type { XmlElement } from "libxml2-wasm"

import { slVersions, dvbi } from "dvb-i-common/internal/DVB-I_definitions.ts"
import ErrorList from "./error_list.ts"
import { DuplicatedValue } from "dvb-i-common/internal/utils.ts"
import { isPostcode } from "dvb-i-common/internal/pattern_checks.ts"
import { keys, parameterCheck } from "./common_errors.ts"
import { checkXMLLangs } from "./multilingual_element.ts"
import { checkMarketPostcodes } from "./market_checks.ts"
import { SL_SchemaVersion } from "./sl_data_versions.ts"
import { FoundDocumentItems } from "./sl_check.ts"
import type { ServiceListReferences } from "./sl_common.ts"

// initialise string formatting extensions
import {} from "dvb-i-common/internal/string_extensions.ts"

/**
 * parses the region element, checks the values and adds it and its children (through recursion) to the linear list of region ids
 *
 * @param {ServiceListReferences} refs  what the checker loads, and its rules that are not moved
 * @param {XmlElement} Region           The <Region> element to process
 * @param {number}    depth            The current depth in the hierarchial structure of regions
 * @param {FoundDocumentItems}      documentInfo
 *                       knownRegionIDs The list of region IDs that have been found
 * @param {string[] | null} countries
 * @param {ErrorList}  errs             The class where errors and warnings relating to the service list processing are stored
 */
export function addRegion(refs: ServiceListReferences, Region: XmlElement, depth: number, documentInfo: FoundDocumentItems, countries: string[] | null, errs: ErrorList) {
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
				else if (!refs.knownCountries.isISO3166code(country))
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
	Region.forEachNamedChildElement(dvbi.e_Region, (RegionChild) => addRegion(refs, RegionChild, depth + 1, documentInfo, countriesSpecified, errs))
}
