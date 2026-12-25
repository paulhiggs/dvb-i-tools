/**
 * market_description.ts
 *
 *  DVB-I-tools
 *  Copyright (c) 2026, Paul Higgs
 *  BSD-2-Clause license, see LICENSE.txt file
 *
 * A description of each market, for the /markets page and its JSON (decision 31 of issue #119). It is made from the
 * market's settings, so that the page says what the validator does for the market. Only what a market changes from A177 is
 * described, beside the A177 value. The market's own description, references and notes add what the settings do not say
 */

import { basename } from "path"

import { A177Revision } from "dvb-i-common/internal/revisions.ts"
import { IMAGE_KINDS, MARKET_DEFAULTS, MARKET_RULE_DESCRIPTIONS, MARKET_RULES } from "dvb-i-validator/internal/markets.ts"
import type { Market, MarketFinding, MarketImage, MarketImageKind, MarketParameters, MarketReference, MarketSettings } from "dvb-i-validator/internal/markets.ts"

// a value a market changes, with A177's
export type ParameterDescription = { name: string; text: string; value: string; a177: string }

// the settings of a market for a range of A177 revisions
export type RevisionDescription = {
	revisions: string // e.g. "A177r6", or "A177r3 to A177r5"
	schemas: { kind: string; file: string }[]
	parameters: ParameterDescription[]
	images: ({ kind: string } & MarketImage)[]
	severity: { code: string; severity: string }[]
	rules: { rule: string; codes: readonly string[]; text: string }[]
}

export type MarketDescription = {
	id: string
	name: string
	default: boolean // the market of a validation whose request names none (issue #209)
	description?: string
	references: readonly MarketReference[]
	notes: readonly string[]
	findings: ({ code: string } & MarketFinding)[] // what codes mean for the market, and where its references say so
	permitted?: string[] // the A177 revisions the market permits, or none for all
	revisions: RevisionDescription[] // the ranges of revisions whose settings differ from A177's
}

// what each parameter is, and the codes that use it
const PARAMETER_TEXTS: { [P in keyof MarketParameters]: { [Q in keyof MarketParameters[P]]: string } } = {
	schedule: {
		daysBefore: "the days of programme guide needed before today (SL201)",
		daysAfter: "the days of programme guide needed after today, which is always needed (SL202)",
	},
	lcn: { min: "the lowest channel number of an LCN table (SL264, SL266, SL267)", max: "the highest channel number of an LCN table (SL264, SL266, SL267)" },
	postcode: { digits: "the number of digits of a postcode (MKT003)" },
	icecast: { contentTypes: "the media types of an Icecast service instance (MKT005)" },
	imageVariants: { required: "the image variants that every service logo is also available in (MKT014 to MKT016)" },
	dvbt: { originalNetworkIds: "the original_network_ids expected for DVB-T service instances, in decimal (MKT017)" },
	userAgent: {
		vendorName: "the vendor name in the User-Agent of the validator's requests",
		modelName: "the model name in the User-Agent",
		familyName: "the family name in the User-Agent",
		hardwareVersion: "the hardware version in the User-Agent",
		revision: "the A177 revision in the User-Agent, unless the request asks for another, or none to not identify a DVB-I client",
	},
}

// the kinds of image, as named on the page
export const IMAGE_KIND_NAMES: Readonly<Record<MarketImageKind, string>> = Object.freeze({
	serviceListLogo: "service list logo",
	serviceLogo: "service logo",
	contentGuideSourceLogo: "content guide source logo",
	promotionalStillImage: "promotional still image (programme guide)",
})

const SCHEMA_NAMES: Record<string, string> = { serviceList: "service list", serviceListRegistry: "service list registry response" }

const shown = (value: unknown): string => (value == undefined ? "none" : Array.isArray(value) ? value.join(", ") : String(value))

// the settings of a revision, as described (without the schemas themselves, only their files)
function describeSettings(settings: MarketSettings): Omit<RevisionDescription, "revisions"> {
	const parameters: ParameterDescription[] = []
	for (const group of Object.keys(PARAMETER_TEXTS) as (keyof MarketParameters)[])
		for (const [name, text] of Object.entries(PARAMETER_TEXTS[group])) {
			const value = (settings.parameters[group] as Record<string, unknown>)[name],
				a177 = (MARKET_DEFAULTS.parameters[group] as Record<string, unknown>)[name]
			// A177 does not give the parts of the User-Agent: without the market's, they are those of the configuration
			if (group == "userAgent") {
				if (value != undefined) parameters.push({ name: `${group}.${name}`, text: text as string, value: shown(value), a177: "as configured" })
			} else if (shown(value) != shown(a177)) parameters.push({ name: `${group}.${name}`, text: text as string, value: shown(value), a177: shown(a177) })
		}
	return {
		schemas: Object.entries(settings.schemas).map(([kind, schema]) => ({ kind: SCHEMA_NAMES[kind] ?? kind, file: basename((schema as { filename: string }).filename) })),
		parameters,
		images: IMAGE_KINDS.filter((kind) => settings.images[kind]).map((kind) => ({ kind: IMAGE_KIND_NAMES[kind], ...settings.images[kind] })),
		severity: Object.entries(settings.severity).map(([code, severity]) => ({ code, severity })),
		rules: MARKET_RULES.filter((rule) => settings.rules[rule]).map((rule) => ({ rule, ...MARKET_RULE_DESCRIPTIONS[rule] })),
	}
}

const A177_SETTINGS = JSON.stringify(describeSettings(MARKET_DEFAULTS))

/**
 * the description of a market: its revisions are grouped in ranges of the same settings, and only those whose settings differ
 * from A177's are given (for a market that permits only some revisions, only those)
 *
 * @param {Market}  market     the market
 * @param {boolean} isDefault  it is the default market of the deployment
 * @returns {MarketDescription} its description
 */
export function describeMarket(market: Market, isDefault = false): MarketDescription {
	const revisions: RevisionDescription[] = []
	let range: { first: A177Revision; last: A177Revision; settings: string } | undefined
	const close = () => {
		if (range && range.settings != A177_SETTINGS)
			revisions.push({ revisions: range.first == range.last ? range.first.label : `${range.first.label} to ${range.last.label}`, ...JSON.parse(range.settings) })
		range = undefined
	}
	for (const revision of market.permitted ?? A177Revision.all) {
		const settings = JSON.stringify(describeSettings(market.settings(revision)))
		if (range && range.settings == settings && A177Revision.all.indexOf(range.last) + 1 == A177Revision.all.indexOf(revision)) range.last = revision
		else {
			close()
			range = { first: revision, last: revision, settings }
		}
	}
	close()
	return {
		id: market.id,
		name: market.name,
		default: isDefault,
		...(market.description ? { description: market.description } : {}),
		references: market.references ?? [],
		notes: market.notes ?? [],
		findings: Object.entries(market.findings).map(([code, finding]) => ({ code, ...finding })),
		...(market.permitted ? { permitted: market.permitted.map((r) => r.label) } : {}),
		revisions,
	}
}
