/**
 * slr_query.mts
 *
 *  DVB-I-tools
 *  Copyright (c) 2026, Paul Higgs
 *  BSD-2-Clause license, see LICENSE.txt file
 *
 * The query of a service list registry (A177r8bis clause 5.1.3.2): its parameters, and which offerings of a registry
 * response match it. Used both by the validator's own registry (slepr.mts), to answer a query, and by the service list
 * registry checker, to check a response against the query it was requested with (issue #173), so that the two agree.
 * - several values of one parameter are alternatives (OR)
 * - an offering with no value for a parameter matches it (Delivery is mandatory in an offering, so it always filters)
 * - a parameter that is not in the query does not filter
 * - when no offering matches, there is no ProviderOffering
 * - without inlineImages=true, "only HTTP URLs ... to graphical elements will be provided in the response"
 */

import type { XmlElement } from "libxml2-wasm"

import { dvbi, dvbisld } from "./DVB-I_definitions.mts"
import { tva } from "./TVA_definitions.mts"
import { isTVAAudioLanguageType } from "./pattern_checks.mts"
import { IMAGE_VARIANT_PARAMETER, isImageVariant } from "./image_variants.mts"

export const DVB_DASH_DELIVERY = "dvb-dash",
	DVB_T_DELIVERY = "dvb-t",
	DVB_S_DELIVERY = "dvb-s",
	DVB_C_DELIVERY = "dvb-c",
	DVB_IPTV_DELIVERY = "dvb-iptv",
	DVB_APPLICATION_DELIVERY = "application";

// the delivery systems a Delivery value selects, by the child elements of <Delivery>
const DELIVERY_ELEMENTS: Record<string, string[]> = {
	[DVB_DASH_DELIVERY]: [dvbisld.e_DASHDelivery],
	[DVB_T_DELIVERY]: [dvbisld.e_DVBTDelivery],
	[DVB_C_DELIVERY]: [dvbisld.e_DVBCDelivery],
	[DVB_S_DELIVERY]: [dvbisld.e_DVBSDelivery],
	[DVB_IPTV_DELIVERY]: [dvbisld.e_RTSPDelivery, dvbisld.e_MulticastTSDelivery],
	[DVB_APPLICATION_DELIVERY]: [dvbisld.e_ApplicationDelivery],
};

// the query parameters of a registry, in the order of clause 5.1.3.2
export const REGISTRY_QUERY_PARAMETERS = [
	dvbi.e_TargetCountry,
	dvbisld.a_regulatorListFlag,
	dvbi.e_Delivery,
	dvbi.e_Language,
	dvbi.e_Genre,
	dvbi.e_ProviderName,
	dvbisld.q_inlineImages,
	IMAGE_VARIANT_PARAMETER,
];

// the values of each parameter of a query, from either form of its name ("Delivery=dvb-t" or "Delivery[]=dvb-t")
export type RegistryQueryValues = Partial<Record<string, string[]>>;

export type ParsedRegistryQuery = {
	values: RegistryQueryValues;
	unknown: string[]; // the parameters that a registry does not define
};

/**
 * the parameters of a query
 *
 * @param {Iterable<[string, unknown]>} entries  the query, as name and value pairs (a value may be an array)
 * @returns {ParsedRegistryQuery} the values of each parameter, and the names that are not parameters of a registry
 */
export function parseRegistryQuery(entries: Iterable<[string, unknown]>): ParsedRegistryQuery {
	const values: RegistryQueryValues = {},
		unknown: string[] = [];
	for (const [key, value] of entries) {
		const name = key.endsWith("[]") ? key.slice(0, -2) : key;
		if (!REGISTRY_QUERY_PARAMETERS.includes(name)) {
			unknown.push(key);
			continue;
		}
		const list = Array.isArray(value) ? value : [value];
		values[name] = [...(values[name] ?? []), ...list.map((v) => (typeof v == "string" ? v : String(v)))];
	}
	return { values, unknown };
}

// the parameters of the query of a URL
export const registryQueryOfURL = (url: URL): ParsedRegistryQuery => parseRegistryQuery(url.searchParams.entries());

// the checks of a value that need reference data
export type RegistryValueChecks = {
	isCountry: (country: string) => boolean;
	isGenre: (genre: string) => boolean;
};

/**
 * the problems of a query that a registry answers with 400 (Bad Request): an undefined parameter, or an invalid value
 *
 * @param {ParsedRegistryQuery} query   the query
 * @param {RegistryValueChecks} checks  the checks of the values that need reference data
 * @returns {string[]} a description of each problem
 */
export function registryQueryProblems(query: ParsedRegistryQuery, checks: RegistryValueChecks): string[] {
	const problems = query.unknown.map((key) => `invalid argument - ${key}`);
	const { values } = query;
	const checkAll = (name: string, valid: (value: string) => boolean) => values[name]?.forEach((value) => !valid(value) && problems.push(`invalid ${name} [${value}]`));
	const single = (name: string) => (values[name]?.length ?? 0) > 1 && problems.push(`only a single &${name} can be specified`);
	const isBoolean = (value: string) => ["true", "false"].includes(value);

	checkAll(dvbisld.a_regulatorListFlag, isBoolean);
	single(dvbisld.a_regulatorListFlag);
	checkAll(dvbisld.q_inlineImages, isBoolean);
	single(dvbisld.q_inlineImages);
	// the image variant (A177r8 clause 5.2.8.2.1, issue #153): one of the values of table 8
	checkAll(IMAGE_VARIANT_PARAMETER, isImageVariant);
	single(IMAGE_VARIANT_PARAMETER);
	checkAll(dvbi.e_TargetCountry, checks.isCountry);
	checkAll(dvbi.e_Language, isTVAAudioLanguageType);
	checkAll(dvbi.e_Delivery, (system) => Object.keys(DELIVERY_ELEMENTS).includes(system));
	checkAll(dvbi.e_Genre, checks.isGenre);
	// the value space of ProviderName is not constrained
	return problems;
}

/**
 * whether a <ProviderOffering> matches the ProviderName of a query: one of the names of its <Provider>, exactly
 *
 * @param {XmlElement}          ProviderOffering  the provider offering
 * @param {RegistryQueryValues} values            the values of the query
 * @returns {boolean} true if the provider is one of those requested, or no ProviderName is requested
 */
export function providerMatches(ProviderOffering: XmlElement, values: RegistryQueryValues): boolean {
	const names = values[dvbi.e_ProviderName];
	if (!names) return true;
	let matched = false;
	ProviderOffering.getAnyNs(dvbisld.e_Provider)?.forEachNamedChildElement(dvbi.e_Name, (Name) => {
		if (names.includes(Name.content)) matched = true;
	});
	return matched;
}

// the values of the child elements of an offering
const childValues = (offering: XmlElement, name: string, value: (child: XmlElement) => string[]): string[] => {
	const found: string[] = [];
	offering.forEachNamedChildElement(name, (child) => found.push(...value(child)));
	return found;
};

/**
 * the first parameter of a query that a <ServiceListOffering> does not match: regulatorListFlag (whose default is false),
 * Language and TargetCountry (without regard to case), Genre (its @href), and Delivery (a delivery system of its
 * <Delivery>). An offering with no value for Language, TargetCountry or Genre matches it
 *
 * @param {XmlElement}          ServiceListOffering  the offering
 * @param {RegistryQueryValues} values               the values of the query
 * @returns {string | undefined} the name of the parameter the offering does not match, or undefined if it matches them all
 */
export function offeringMismatch(ServiceListOffering: XmlElement, values: RegistryQueryValues): string | undefined {
	const flag = values[dvbisld.a_regulatorListFlag];
	if (flag && flag[0] != ServiceListOffering.attrAnyNsValueOr(dvbisld.a_regulatorListFlag, "false")) return dvbisld.a_regulatorListFlag;

	// an offering that gives none of the values of a parameter matches it, as does one that gives one of those requested
	const matches = (requested: string[] | undefined, given: string[], caseless: boolean) => {
		if (!requested || given.length == 0) return true;
		const norm = (value: string) => (caseless ? value.toLowerCase() : value);
		const wanted = requested.map(norm);
		return given.some((value) => wanted.includes(norm(value)));
	};
	if (!matches(values[dvbi.e_Language], childValues(ServiceListOffering, dvbi.e_Language, (e) => [e.content.trim()]), true)) return dvbi.e_Language;
	// a <TargetCountry> can signal several countries: its pattern is "\c\c\c(,\c\c\c)*"
	if (!matches(values[dvbi.e_TargetCountry], childValues(ServiceListOffering, dvbi.e_TargetCountry, (e) => e.content.split(",").map((c) => c.trim())), true)) return dvbi.e_TargetCountry;
	if (!matches(values[dvbi.e_Genre], childValues(ServiceListOffering, tva.e_Genre, (e) => [e.attrAnyNsValueOr(tva.a_href, "")!]), false)) return dvbi.e_Genre;

	const delivery = values[dvbi.e_Delivery];
	if (delivery) {
		const Delivery = ServiceListOffering.getAnyNs(dvbi.e_Delivery);
		if (!Delivery || !delivery.some((system) => (DELIVERY_ELEMENTS[system] ?? []).some((element) => Delivery.hasChild(element)))) return dvbi.e_Delivery;
	}
	return undefined;
}

// whether a query asks for inline images (inlineImages=true): without it, only HTTP URLs are given for images
export const wantsInlineImages = (values: RegistryQueryValues): boolean => values[dvbisld.q_inlineImages]?.[0]?.toLowerCase() == "true";

// an image given inline, as an RFC 2397 data: URI
export const RFC2397_PREFIX = "data:";
export const isInlineImage = (uri: string): boolean => uri.trim().toLowerCase().startsWith(RFC2397_PREFIX);
