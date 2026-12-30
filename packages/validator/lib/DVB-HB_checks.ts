/**
 * DVB-HB_checks.ts
 *
 *  DVB-I-tools
 *  Copyright (c) 2026, Paul Higgs
 *  BSD-2-Clause license, see LICENSE.txt file
 *
 * Check the DVB-HB extension of Service List Entry Points (DVB BlueBook A179r2 clause 9.2.2), the
 * description of a DVB-HB Local Server, for what the schema cannot express (issue #247)
 */
import { dvbhb } from "./DVB-HB_definitions.ts"
import { WARNING } from "./error_list.ts"
import { mlLanguage, NO_DOCUMENT_LANGUAGE } from "./multilingual_element.ts"
import { DuplicatedValue } from "dvb-i-common/internal/utils.ts"
import ErrorList from "./error_list.ts"
import type { XmlElement } from "libxml2-wasm"
import "dvb-i-common/internal/string_extensions.ts"

const TABLE_2 = "A179r2 clause 7.2, table 2"

// the lengths that A179r2 table 2 recommends ("Should be < N characters")
const RECOMMENDED_LENGTHS: { element: string; below: number }[] = [
	{ element: dvbhb.e_ModelName, below: 32 },
	{ element: dvbhb.e_FriendlyName, below: 64 },
	{ element: dvbhb.e_Manufacturer, below: 64 },
	{ element: dvbhb.e_ModelNumber, below: 32 },
	{ element: dvbhb.e_SerialNumber, below: 32 },
	{ element: dvbhb.e_ModelDescription, below: 128 },
]

// the elements that A179r2 table 2 permits more than once, each in a different language
const MULTILINGUAL: string[] = [dvbhb.e_FriendlyName, dvbhb.e_Manufacturer, dvbhb.e_ModelDescription]

/**
 * check the DVB-HB extension of <ServiceListEntryPoints>, with extensionName="DVB-HB"
 *
 * @param {XmlElement} Extension  the <Extension> element
 * @param {ErrorList}  errs       errors found in validaton
 * @param {string}     errCode    error code prefix to use
 */
export function checkHBServiceListEntryPoints(Extension: XmlElement, errs: ErrorList, errCode: string): void {
	const Entity = Extension.getAnyNs(dvbhb.e_HBLocalServerEntity)
	if (!Entity) return

	const DeviceType = Entity.getAnyNs(dvbhb.e_DeviceType)
	if (DeviceType && DeviceType.content.trim() != dvbhb.HBLocalServerDeviceType)
		errs.addError({
			code: `${errCode}-1`,
			message: `${dvbhb.e_DeviceType.elementize()} of a Profile B DVB-HB Local Server must be ${dvbhb.HBLocalServerDeviceType.quote()}, not ${DeviceType.content.quote()}`,
			fragment: DeviceType,
			key: "DVB-HB device type",
			clause: TABLE_2,
			description: `The DeviceType of a Profile B DVB-HB Local Server, which exposes an extended Service List Entry Points document, shall be set to ${dvbhb.HBLocalServerDeviceType}.`,
		})

	MULTILINGUAL.forEach((name) => {
		const languages = new Set<string>()
		Entity.forEachNamedChildElement(name, (child) => {
			const lang = mlLanguage(child)
			if (DuplicatedValue(languages, lang.toLowerCase()))
				errs.addError({
					code: `${errCode}-2`,
					message: `${lang == NO_DOCUMENT_LANGUAGE ? "default language" : `xml:lang=${lang.quote()}`} already specified for ${name.elementize()} of the DVB-HB Local Server`,
					fragment: child,
					key: "duplicate @xml:lang",
					clause: TABLE_2,
					description: "FriendlyName, Manufacturer and ModelDescription can be given more than once, as long as each has a different @xml:lang value.",
				})
		})
	})

	RECOMMENDED_LENGTHS.forEach((limit) => {
		Entity.forEachNamedChildElement(limit.element, (child) => {
			if (child.content.length >= limit.below)
				errs.addError({
					type: WARNING,
					code: `${errCode}-3`,
					message: `${limit.element.elementize()} of the DVB-HB Local Server should be less than ${limit.below} characters (it has ${child.content.length})`,
					fragment: child,
					key: "DVB-HB text length",
					clause: TABLE_2,
					description: "A179r2 recommends lengths for the texts that describe a DVB-HB Local Server, as for a UPnP device description (ISO/IEC 29341-1-1).",
				})
		})
	})
}
