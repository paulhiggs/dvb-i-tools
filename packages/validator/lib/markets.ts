/**
 * markets.ts
 *
 *  DVB-I-tools
 *  Copyright (c) 2026, Paul Higgs
 *  BSD-2-Clause license, see LICENSE.txt file
 *
 * The markets: the settings of a market deployment (such as Germany) that a validation can be made for, instead of the A177
 * baseline (issue #119). They are defined in markets.json, which is loaded once, checked and frozen. A validation is
 * made for one market or none (ValidationRequest.market), and the settings that apply to a document are those of its A177
 * revision (currentMarket() in safe_fetch.ts)
 */

import { existsSync } from "fs"
import { join } from "path"

import chalk from "chalk"
import fetchS from "sync-fetch"
import { XmlDocument } from "libxml2-wasm"

import { A177Revision } from "dvb-i-common/internal/revisions.ts"
import { dvbi } from "dvb-i-common/internal/DVB-I_definitions.ts"
import { Markets, schemaURL, schemasPath } from "./validator_data_locations.ts"
import { fetch_options } from "dvb-i-common/internal/globals.ts"
import type { LoadOptions } from "dvb-i-common/internal/globals.ts"
import { readmyfile } from "dvb-i-common/internal/utils.ts"
import { IMAGE_VARIANTS, isImageVariant } from "dvb-i-common/internal/image_variant_definitions.ts"
import { NO_REVISION, permittedUserAgentRevisions, userAgentNameProblem, userAgentRevisionProblem } from "./user_agent.ts"
import type { UserAgentNames } from "./user_agent.ts"

// initialise string formatting extensions
import "dvb-i-common/internal/string_extensions.ts"

// a schema that a market uses instead of the one of A177, for the documents of one revision
export type MarketSchema = Readonly<{ filename: string; schema: XmlDocument }>

// the values that a market can change. MARKET_DEFAULTS has those of A177
export type MarketParameters = {
	schedule: {
		daysBefore: number // the days of programme guide needed before today (issue #122, #139 DE-1)
		daysAfter: number // the days needed after today (today itself is always needed)
	}
	lcn: {
		min: number // the lowest channel number of an LCN table (LCN@channelNumber, LCNRange@start/@end)
		max: number // the highest
	}
	postcode: {
		digits?: number // the number of digits of every postcode of the market's regions (none in A177)
	}
	icecast: {
		contentTypes?: readonly string[] // the media types an Icecast service instance can have (none in A177, #139 DE-6)
	}
	imageVariants: {
		required?: readonly string[] // the image variants that every service logo is also available in (none in A177, #153, #139 DE-3)
	}
	dvbt: {
		originalNetworkIds?: readonly number[] // the original_network_ids that the market expects for DVB-T services (none in A177, #143 IT-13, #263)
	}
	// the parts of the User-Agent of a validation that replace the configuration's, and its default revision (issue #208)
	userAgent: Partial<UserAgentNames> & { revision?: string }
}

// the kinds of image a market can stipulate a size for (decision 11 of issue #119), by their HowRelated
export const IMAGE_KINDS = ["serviceListLogo", "serviceLogo", "contentGuideSourceLogo", "promotionalStillImage"] as const
export type MarketImageKind = (typeof IMAGE_KINDS)[number]
// what a market stipulates for a kind of image: its exact width, and optionally height (decision 27), the largest file size it
// recommends (decision 28), and the aspect ratio it recommends, such as "16:9" (#143 IT-3)
export type MarketImage = Readonly<{ width?: number; height?: number; maxBytes?: number; aspect?: string }>
const IMAGE_NUMBERS = ["width", "height", "maxBytes"],
	IMAGE_KEYS = [...IMAGE_NUMBERS, "aspect"]
const ASPECT_RATIO = /^[1-9][0-9]*:[1-9][0-9]*$/

// the rules a market can enable, each with its own codes (market_checks.ts)
export const MARKET_RULES = [
	"serviceLogoRequired",
	"dvbsDirectTuning",
	"hbbtvInControl",
	"outOfServiceBannerRequired",
	"serviceTypeRequired",
	"displayNameRequired",
	"contentGuideSourceRequired",
	"serviceInstanceRequired",
	"lcnRangeRequired",
	"terrestrialBroadcastOnly",
] as const
export type MarketRule = (typeof MARKET_RULES)[number]

// what each rule checks, and its codes, for the /markets page (decision 31 of issue #119)
export const MARKET_RULE_DESCRIPTIONS: Readonly<Record<MarketRule, Readonly<{ codes: readonly string[]; text: string }>>> = Object.freeze({
	serviceLogoRequired: { codes: ["MKT002"], text: "every Service has a service logo in its own RelatedMaterial (a logo only in a ServiceInstance does not count)" },
	dvbsDirectTuning: { codes: ["MKT004"], text: "every DVBSDeliveryParameters has the parameters for direct tuning: OrbitalPosition, Frequency, Polarization and SymbolRate" },
	hbbtvInControl: {
		codes: ["MKT006", "MKT007"],
		text: "a linked application that controls the presentation of the service is referenced as an XML AIT, and when the XML AITs are checked, that AIT has an HbbTV application",
	},
	outOfServiceBannerRequired: { codes: ["MKT008"], text: "every Service has an out-of-service banner in its own RelatedMaterial" },
	serviceTypeRequired: { codes: ["MKT009"], text: "every Service has a ServiceType" },
	displayNameRequired: { codes: ["MKT010"], text: "every ServiceInstance has a DisplayName" },
	contentGuideSourceRequired: { codes: ["MKT011"], text: "every Service has a content guide source: its own, or that of the service list" },
	serviceInstanceRequired: { codes: ["MKT012"], text: "every Service has at least one ServiceInstance" },
	lcnRangeRequired: { codes: ["MKT013"], text: "every LCNTable has at least one LCNRange" },
	terrestrialBroadcastOnly: { codes: ["MKT018"], text: "no ServiceInstance is delivered by satellite or cable (DVBSDeliveryParameters or DVBCDeliveryParameters)" },
})

// the severity a market gives a code instead of A177's: "suppressed" for findings that are listed, marked as suppressed by
// the market, but not counted as errors, warnings or information, or "off" for findings that do not apply to the market
// (they are not reported at all)
export type MarketSeverity = "error" | "warning" | "information" | "suppressed" | "off"
export const MARKET_SEVERITIES: readonly MarketSeverity[] = ["error", "warning", "information", "suppressed", "off"]

/**
 * the codes whose severity a market cannot change (decision 20 of issue #119): a document that cannot be parsed (fatal), and
 * the XSD validation, whose findings all have one code for each type of document. A market relaxes a schema rule with its
 * own schema instead. Each is the code given to SchemaLoad() or SchemaCheck(), which add suffixes to it (SL001-1, SL005:8)
 */
export const NOT_OVERRIDABLE: readonly string[] = ["SL001", "SR001", "CG001", "PL001", "AIT001", "SL005", "SR005", "CG003", "PL005", "AIT005", "MKT001"]

// a severity key: a code (SL264), which starts with the letters and 3 digits that every code has, or a prefix of codes
// followed by * (SI020-1-*, SL24*), which has at least the letters and one digit
const SEVERITY_KEY = /^[A-Z]{2,6}[0-9]{3}[A-Za-z0-9:._-]*$/,
	SEVERITY_PREFIX_KEY = /^[A-Z]{2,6}[0-9][A-Za-z0-9:._-]*\*$/

// the settings for the documents of one A177 revision
export type MarketSettings = Readonly<{
	market?: string // the id of the market, or undefined for the A177 baseline
	schemas: Readonly<{ serviceList?: MarketSchema; serviceListRegistry?: MarketSchema }>
	parameters: Readonly<{ [P in keyof MarketParameters]: Readonly<MarketParameters[P]> }>
	severity: Readonly<Record<string, MarketSeverity>> // the severity of codes, by code or prefix* (see marketSeverity())
	images: Readonly<Partial<Record<MarketImageKind, MarketImage>>> // what the market stipulates for each kind of image
	rules: Readonly<Partial<Record<MarketRule, boolean>>> // the rules the market enables
}>

// the A177 baseline: no market. A market file holds only what a market changes
export const MARKET_DEFAULTS: MarketSettings = deepFreeze({
	market: undefined,
	schemas: {},
	parameters: {
		schedule: { daysBefore: 28, daysAfter: 28 }, // A177r8 clause 6.1
		lcn: { min: dvbi.MIN_LCN, max: dvbi.MAX_LCN }, // A177 table 23
		postcode: {}, // A177 permits any postcode format
		icecast: {}, // A177 does not limit the media types of an Icecast stream
		imageVariants: {}, // A177 makes no image variant mandatory
		dvbt: {}, // A177 does not limit the original_network_id
		userAgent: {}, // the values of the configuration
	},
	severity: {},
	images: {},
	rules: {},
})

/** a market: the settings of a deployment of DVB-I, such as a country's profile of A177 (issue #119) */
export type Market = Readonly<{
	/** its id, which ValidationOptions.market names, such as "DE" */
	id: string
	/** its name */
	name: string
	/** what the market is, in a sentence or two */
	description?: string
	/** the image that shows the market in the pages, a file of icon/flags without .svg (issue #265) */
	flag?: string
	/** the documents the market's settings come from */
	references?: readonly MarketReference[]
	/** the considerations behind the settings, which the settings do not say themselves */
	notes?: readonly string[]
	/** what a code means for the market, and where its documents say so */
	findings: Readonly<Record<string, MarketFinding>>
	/** the A177 revisions the market permits, in order (decision 29), or undefined for all */
	permitted?: readonly A177Revision[]
	/** whether the market permits a document of the A177 revision */
	permits: (revision: A177Revision) => boolean
	/** the settings of the market for a document of the A177 revision */
	settings: (revision: A177Revision) => MarketSettings
}>

// a document that a market's settings come from, such as its implementation profile
export type MarketReference = Readonly<{ id?: string; title: string; url: string }>
const REFERENCE_KEYS = ["id", "title", "url"]

// what a code means for a market, with the clause of its document that it comes from, and a link to it (#139)
export type MarketFinding = Readonly<{ description: string; clause: string; url: string }>
const FINDING_KEYS = ["reference", "clause", "page", "description"]

// a markets file that cannot be used: the start-up stops
export class MarketsError extends Error {}

// the checks of the values of each parameter
const positiveWholeNumber = (value: unknown): string | undefined =>
	typeof value == "number" && Number.isInteger(value) && value > 0 ? undefined : "must be a positive whole number"
const wholeNumber = (value: unknown): string | undefined => (typeof value == "number" && Number.isInteger(value) && value >= 0 ? undefined : "must be a whole number")
// a list of media types, such as ["audio/mpeg", "audio/aac"]
const mediaTypes = (value: unknown): string | undefined =>
	Array.isArray(value) && value.length > 0 && value.every((v) => typeof v == "string" && /^[a-z0-9][a-z0-9!#$&^_.+-]*\/[a-z0-9][a-z0-9!#$&^_.+-]*$/i.test(v))
		? undefined
		: "must be a list of media types"
// a list of image variants of table 8 of A177r8 clause 5.2.8.2.1, each once
const imageVariantList = (value: unknown): string | undefined =>
	Array.isArray(value) && value.length > 0 && value.every((v) => typeof v == "string" && isImageVariant(v)) && new Set(value).size == value.length
		? undefined
		: `must be a list of image variants (${IMAGE_VARIANTS.map((v) => v.value).join(", ")}), each once`
// a list of 16-bit identifiers, such as [8572], each once
const identifierList = (value: unknown): string | undefined =>
	Array.isArray(value) && value.length > 0 && value.every((v) => wholeNumber(v) == undefined && v <= 0xffff) && new Set(value).size == value.length
		? undefined
		: "must be a list of whole numbers up to 65535, each once"
const PARAMETER_CHECKS: { [P in keyof MarketParameters]: { [Q in keyof MarketParameters[P]]: (value: unknown) => string | undefined } } = {
	schedule: { daysBefore: wholeNumber, daysAfter: wholeNumber },
	lcn: { min: positiveWholeNumber, max: positiveWholeNumber },
	postcode: { digits: positiveWholeNumber },
	icecast: { contentTypes: mediaTypes },
	imageVariants: { required: imageVariantList },
	dvbt: { originalNetworkIds: identifierList },
	userAgent: {
		vendorName: userAgentNameProblem,
		modelName: userAgentNameProblem,
		familyName: userAgentNameProblem,
		hardwareVersion: userAgentNameProblem,
		revision: userAgentRevisionProblem,
	},
}
const SCHEMA_KINDS = ["serviceList", "serviceListRegistry"] as const

const MARKET_KEYS = ["id", "name", "description", "flag", "references", "notes", "findings", "permitted", "revisions"],
	RANGE_KEYS = ["from", "to", "schemas", "parameters", "severity", "images", "rules"]

// the value that asks for no market, the A177 baseline, in any case (issue #209). No market can have it as its id
// the name of a flag: the name of its file in icon/flags, without .svg (issue #265)
export const FLAG_NAME = /^[A-Za-z0-9-]+$/

export const NO_MARKET = "none"
export const isNoMarket = (value: string): boolean => value.trim().toLowerCase() == NO_MARKET

const isObject = (value: unknown): value is Record<string, unknown> => typeof value == "object" && value != null && !Array.isArray(value)

function deepFreeze<T>(value: T): T {
	if (typeof value == "object" && value != null && !(value instanceof XmlDocument)) {
		Object.values(value).forEach((v) => deepFreeze(v))
		Object.freeze(value)
	}
	return value
}

// the revision named in a market's range: r0 ... r8, or latest
function revisionNamed(name: unknown): A177Revision | undefined {
	if (name == "latest") return A177Revision.latest
	return A177Revision.all.find((r) => name == `r${r.level}`)
}

/**
 * check the markets of a markets file and build them. The XSD files they name are loaded
 *
 * @param {string} text    the content of the markets file: a JSON array of markets
 * @param {string} source  where it came from, for the messages
 * @returns {Market[]} the markets
 * @throws {MarketsError} listing every problem found
 */
export function parseMarkets(text: string, source: string): readonly Market[] {
	const problems: string[] = []
	let data: unknown
	try {
		data = JSON.parse(text)
	} catch (err) {
		throw new MarketsError(`${source}: not valid JSON: ${(err as Error).message}`)
	}
	if (!Array.isArray(data)) throw new MarketsError(`${source}: must be an array of markets`)

	const schemas = new Map<string, MarketSchema>()
	const loadSchema = (file: string, where: string): MarketSchema | undefined => {
		const filename = join(schemasPath, file)
		if (!schemas.has(filename)) {
			const buf = existsSync(filename) ? (readmyfile(filename, {}) as Buffer | null) : null
			if (!buf) {
				problems.push(`${where}: the schema ${file.quote()} is not in ${schemasPath}`)
				return undefined
			}
			schemas.set(filename, Object.freeze({ filename, schema: XmlDocument.fromBuffer(buf, { url: schemaURL(filename) }) }))
		}
		return schemas.get(filename)
	}

	const ids = new Set<string>()
	const markets = data.map((m: unknown, i: number): Market | undefined => {
		let where = `${source}: market ${i + 1}`
		if (!isObject(m)) {
			problems.push(`${where} is not an object`)
			return undefined
		}
		if (typeof m.id != "string" || !/^[A-Za-z0-9_-]+$/.test(m.id)) problems.push(`${where}: id must be letters, digits, - or _`)
		else {
			where = `${source}: market ${m.id.quote()}`
			if (isNoMarket(m.id)) problems.push(`${where}: the id ${NO_MARKET.quote()} is reserved, for a validation for no market`)
			if (ids.has(m.id.toLowerCase())) problems.push(`${where} is defined more than once`)
			ids.add(m.id.toLowerCase())
		}
		Object.keys(m)
			.filter((k) => !MARKET_KEYS.includes(k))
			.forEach((k) => problems.push(`${where}: unknown property ${k.quote()}`))
		if (typeof m.name != "string" || m.name.length == 0) problems.push(`${where}: name must be given`)
		if (m.description != undefined && typeof m.description != "string") problems.push(`${where}: description must be text`)
		// the flag that shows the market in the pages: a file of icon/flags (issue #265). The pages are the server's, so whether
		// the file is there is checked by the server (checkMarkets() in config.ts), not here (issue #313)
		if (m.flag != undefined && (typeof m.flag != "string" || !FLAG_NAME.test(m.flag))) problems.push(`${where}: flag must be the name of a file of icon/flags, without .svg`)
		// the documents the market comes from: each with a title and an http(s) URL
		const referenced = new Map<string, MarketReference>() // by id
		if (m.references != undefined) {
			if (!Array.isArray(m.references)) problems.push(`${where}: references must be a list of { "title", "url" }`)
			else
				m.references.forEach((reference: unknown, r: number) => {
					const rwhere = `${where}: reference ${r + 1}`
					if (!isObject(reference)) return problems.push(`${rwhere} is not an object`)
					Object.keys(reference)
						.filter((k) => !REFERENCE_KEYS.includes(k))
						.forEach((k) => problems.push(`${rwhere}: unknown property ${k.quote()}`))
					if (typeof reference.title != "string" || reference.title.length == 0) problems.push(`${rwhere}: title must be given`)
					if (typeof reference.url != "string" || !/^https?:\/\/\S+$/.test(reference.url)) problems.push(`${rwhere}: url must be an http(s) URL`)
					if (reference.id == undefined) return
					if (typeof reference.id != "string" || reference.id.length == 0) problems.push(`${rwhere}: id must be text`)
					else if (referenced.has(reference.id)) problems.push(`${rwhere}: the id ${reference.id.quote()} is used more than once`)
					else referenced.set(reference.id, reference as MarketReference)
				})
		}
		// the considerations behind the settings: paragraphs of text
		if (m.notes != undefined && (!Array.isArray(m.notes) || !m.notes.every((note: unknown) => typeof note == "string" && note.length > 0)))
			problems.push(`${where}: notes must be a list of paragraphs of text`)
		// what each code means for the market: a description, and the clause (and page) of one of its references
		const findings: Record<string, MarketFinding> = {}
		if (m.findings != undefined) {
			if (!isObject(m.findings)) problems.push(`${where}: findings must be an object`)
			else
				Object.entries(m.findings).forEach(([code, finding]) => {
					const fwhere = `${where}: finding ${code.quote()}`,
						before = problems.length
					if (!SEVERITY_KEY.test(code)) problems.push(`${fwhere} is not a code`)
					if (!isObject(finding)) return problems.push(`${fwhere} must be an object`)
					Object.keys(finding)
						.filter((k) => !FINDING_KEYS.includes(k))
						.forEach((k) => problems.push(`${fwhere}: unknown property ${k.quote()}`))
					const { reference, clause, page, description } = finding
					const source = typeof reference == "string" ? referenced.get(reference) : undefined
					if (!source) problems.push(`${fwhere}: reference must be the id of one of the references`)
					if (typeof clause != "string" || clause.length == 0) problems.push(`${fwhere}: clause must be given`)
					if (page != undefined && positiveWholeNumber(page)) problems.push(`${fwhere}: page must be a positive whole number`)
					if (typeof description != "string" || description.length == 0) problems.push(`${fwhere}: description must be given`)
					if (!source || problems.length > before) return
					// #page= opens a PDF at the page
					findings[code] = {
						description: description as string,
						clause: `${source.title}, ${clause}${page == undefined ? "" : `, page ${page}`}`,
						url: page == undefined ? source.url : `${source.url}#page=${page}`,
					}
				})
		}
		// the revisions the market permits: a list of revision names, or every revision when there is none
		let permitted: A177Revision[] | undefined = undefined
		if (m.permitted != undefined) {
			if (!Array.isArray(m.permitted) || m.permitted.length == 0) problems.push(`${where}: permitted must be a list of A177 revisions`)
			else {
				const revisions = m.permitted.map((name: unknown) => {
					const revision = revisionNamed(name)
					if (!revision) problems.push(`${where}: permitted revision ${JSON.stringify(name)} is not a revision of A177 (r0 to r${A177Revision.latest.level}, or latest)`)
					return revision
				})
				permitted = A177Revision.all.filter((r) => revisions.includes(r))
			}
		}
		if (!Array.isArray(m.revisions) || m.revisions.length == 0) {
			problems.push(`${where}: revisions must be a list of revision ranges`)
			return undefined
		}

		// the settings of each range, in the order they are listed
		type Range = {
			from: A177Revision
			to: A177Revision
			schemas: Record<string, MarketSchema>
			parameters: Record<string, Record<string, unknown>>
			severity: Record<string, MarketSeverity>
			images: Record<string, MarketImage>
			rules: Record<string, boolean>
		}
		const ranges: Range[] = []
		m.revisions.forEach((r: unknown, j: number) => {
			const rwhere = `${where}, revision range ${j + 1}`
			if (!isObject(r)) {
				problems.push(`${rwhere} is not an object`)
				return
			}
			Object.keys(r)
				.filter((k) => !RANGE_KEYS.includes(k))
				.forEach((k) => problems.push(`${rwhere}: unknown property ${k.quote()}`))
			const from = revisionNamed(r.from),
				to = revisionNamed(r.to)
			if (!from) problems.push(`${rwhere}: from must be a revision of A177 (r0 to r${A177Revision.latest.level}, or latest)`)
			if (!to) problems.push(`${rwhere}: to must be a revision of A177 (r0 to r${A177Revision.latest.level}, or latest)`)
			if (from && to && from > to) problems.push(`${rwhere}: from is after to`)
			else if (from && to && permitted && !permitted.some((p) => from <= p && p <= to)) problems.push(`${rwhere}: includes no revision that the market permits`)

			const range: Range = { from: from ?? A177Revision.unknown, to: to ?? A177Revision.unknown, schemas: {}, parameters: {}, severity: {}, images: {}, rules: {} }
			if (r.schemas != undefined) {
				if (!isObject(r.schemas)) problems.push(`${rwhere}: schemas must be an object`)
				else
					Object.entries(r.schemas).forEach(([kind, file]) => {
						if (!(SCHEMA_KINDS as readonly string[]).includes(kind)) problems.push(`${rwhere}: unknown schema ${kind.quote()}`)
						else if (typeof file != "string" || file.length == 0) problems.push(`${rwhere}: schema ${kind.quote()} must be a file name`)
						else {
							const schema = loadSchema(file, rwhere)
							if (schema) range.schemas[kind] = schema
						}
					})
			}
			if (r.parameters != undefined) {
				if (!isObject(r.parameters)) problems.push(`${rwhere}: parameters must be an object`)
				else
					Object.entries(r.parameters).forEach(([group, values]) => {
						const checks = (PARAMETER_CHECKS as Record<string, Record<string, (value: unknown) => string | undefined>>)[group]
						if (!checks) problems.push(`${rwhere}: unknown parameter ${group.quote()}`)
						else if (!isObject(values)) problems.push(`${rwhere}: parameter ${group.quote()} must be an object`)
						else
							Object.entries(values).forEach(([name, value]) => {
								const check = checks[name]
								let problem = check ? check(value) : "is not a parameter"
								// the default revision of the User-Agent is one that a request for the market could ask for
								if (!problem && group == "userAgent" && name == "revision") {
									const revisions = [...permittedUserAgentRevisions({ permitted }), NO_REVISION]
									if (!revisions.includes((value as string).trim().toLowerCase())) problem = `must be a revision that the market permits, or "none": ${revisions.join(", ")}`
								}
								if (problem) problems.push(`${rwhere}: ${`${group}.${name}`.quote()} ${problem}`)
								else (range.parameters[group] ??= {})[name] = value
							})
					})
			}
			if (r.severity != undefined) {
				if (!isObject(r.severity)) problems.push(`${rwhere}: severity must be an object`)
				else
					Object.entries(r.severity).forEach(([key, value]) => {
						const code = key.endsWith("*") ? key.slice(0, -1) : key
						if (!(key.endsWith("*") ? SEVERITY_PREFIX_KEY : SEVERITY_KEY).test(key))
							problems.push(`${rwhere}: severity ${key.quote()} is not a code, or a prefix of codes followed by *`)
						else if (NOT_OVERRIDABLE.some((c) => (key.endsWith("*") && c.startsWith(code)) || (code.startsWith(c) && !/[0-9]/.test(code.charAt(c.length)))))
							problems.push(`${rwhere}: the severity of ${key.quote()} cannot be changed (a fatal or XSD finding)`)
						else if (!(MARKET_SEVERITIES as readonly unknown[]).includes(value))
							problems.push(`${rwhere}: severity ${key.quote()} must be one of ${MARKET_SEVERITIES.map((s) => s.quote()).join(", ")}`)
						else range.severity[key] = value as MarketSeverity
					})
			}
			if (r.images != undefined) {
				if (!isObject(r.images)) problems.push(`${rwhere}: images must be an object`)
				else
					Object.entries(r.images).forEach(([kind, value]) => {
						const iwhere = `${rwhere}: image ${kind.quote()}`
						if (!(IMAGE_KINDS as readonly string[]).includes(kind)) problems.push(`${rwhere}: unknown kind of image ${kind.quote()}`)
						else if (!isObject(value)) problems.push(`${iwhere} must be an object`)
						else {
							const unknown = Object.keys(value).filter((k) => !IMAGE_KEYS.includes(k))
							unknown.forEach((k) => problems.push(`${iwhere}: unknown property ${k.quote()}`))
							const bad = IMAGE_NUMBERS.filter((k) => value[k] != undefined && positiveWholeNumber(value[k]))
							bad.forEach((k) => problems.push(`${iwhere}: ${k} must be a positive whole number`))
							if (value.aspect != undefined && (typeof value.aspect != "string" || !ASPECT_RATIO.test(value.aspect))) {
								bad.push("aspect")
								problems.push(`${iwhere}: aspect must be a ratio, such as "16:9"`)
							}
							if (value.height != undefined && value.width == undefined) problems.push(`${iwhere}: a height needs a width`)
							else if (value.height != undefined && value.aspect != undefined) problems.push(`${iwhere}: has a height or an aspect, not both`)
							else if (value.width == undefined && value.maxBytes == undefined && value.aspect == undefined) problems.push(`${iwhere}: needs a width, maxBytes or aspect`)
							else if (unknown.length == 0 && bad.length == 0) range.images[kind] = value as MarketImage
						}
					})
			}
			if (r.rules != undefined) {
				if (!isObject(r.rules)) problems.push(`${rwhere}: rules must be an object`)
				else
					Object.entries(r.rules).forEach(([rule, value]) => {
						if (!(MARKET_RULES as readonly string[]).includes(rule)) problems.push(`${rwhere}: unknown rule ${rule.quote()}`)
						else if (typeof value != "boolean") problems.push(`${rwhere}: rule ${rule.quote()} must be true or false`)
						else range.rules[rule] = value
					})
			}
			ranges.push(range)
		})

		// the settings for each revision: the ranges that include it, merged in the order they are listed (a later range wins)
		const id = m.id as string
		const byRevision = new Map<A177Revision, MarketSettings>()
		const lcnAbove: string[] = [] // the revisions whose lcn.min is above their lcn.max
		A177Revision.all.forEach((revision) => {
			const schemas: Record<string, MarketSchema> = {}
			const parameters = structuredClone(MARKET_DEFAULTS.parameters) as Record<string, Record<string, unknown>>
			const severity: Record<string, MarketSeverity> = {}
			const images: Record<string, MarketImage> = {},
				rules: Record<string, boolean> = {}
			ranges
				.filter((range) => range.from <= revision && revision <= range.to)
				.forEach((range) => {
					Object.assign(schemas, range.schemas)
					Object.entries(range.parameters).forEach(([group, values]) => Object.assign(parameters[group], values))
					Object.assign(severity, range.severity)
					// a later range replaces what an earlier one stipulates for a kind of image
					Object.assign(images, range.images)
					Object.assign(rules, range.rules)
				})
			const { min, max } = parameters.lcn as MarketParameters["lcn"]
			if (min > max) lcnAbove.push(`r${revision.level} (${min} > ${max})`)
			byRevision.set(revision, deepFreeze({ market: id, schemas, parameters, severity, images, rules } as unknown as MarketSettings))
		})
		if (lcnAbove.length > 0) problems.push(`${where}: "lcn.min" is above "lcn.max" for ${lcnAbove.join(", ")}`)
		// a document whose revision is not known has the A177 baseline
		const unknown = deepFreeze({ ...MARKET_DEFAULTS, market: id })
		return Object.freeze({
			id,
			name: m.name as string,
			description: m.description as string | undefined,
			flag: m.flag as string | undefined,
			references: Array.isArray(m.references)
				? deepFreeze((m.references as MarketReference[]).map((r) => ({ ...(r?.id == undefined ? {} : { id: r.id }), title: r?.title, url: r?.url })))
				: undefined,
			notes: Array.isArray(m.notes) ? Object.freeze([...(m.notes as string[])]) : undefined,
			findings: deepFreeze(findings),
			permitted: permitted ? Object.freeze(permitted) : undefined,
			permits: (revision: A177Revision) => permitted == undefined || permitted.includes(revision),
			settings: (revision: A177Revision) => byRevision.get(revision) ?? unknown,
		})
	})
	if (problems.length > 0) throw new MarketsError(`the markets in ${source} cannot be used:\n  ${problems.join("\n  ")}`)
	return Object.freeze(markets as Market[])
}

let loadedMarkets: readonly Market[] | undefined = undefined

/**
 * load the markets, from markets.json, or from the repository with --urls. They are loaded once: later calls do nothing
 *
 * @param {LoadOptions} opts  where to load from
 * @throws {MarketsError} when the markets cannot be loaded or are not valid
 */
export function LoadMarkets(opts: LoadOptions): void {
	if (loadedMarkets) return
	if (opts.verbose) console.log(chalk.yellow.underline("loading markets..."))
	let text: string | undefined
	const source = opts.useURLs && Markets.url ? Markets.url : Markets.file
	if (opts.useURLs && Markets.url) {
		try {
			const resp = fetchS(Markets.url, fetch_options)
			if (!resp.ok) throw new MarketsError(`cannot retrieve the markets from ${Markets.url}: ${resp.status} ${resp.statusText}`)
			text = resp.text()
		} catch (err) {
			if (err instanceof MarketsError) throw err
			throw new MarketsError(`cannot retrieve the markets from ${Markets.url}: ${(err as Error).message}`)
		}
	} else {
		const buf = readmyfile(Markets.file, { encoding: "utf8" })
		if (buf == null) throw new MarketsError(`cannot read the markets from ${Markets.file}`)
		text = buf.toString()
	}
	loadedMarkets = parseMarkets(text, source)
	if (opts.verbose) console.log(chalk.yellow(`..${loadedMarkets.map((m) => m.id).join(", ") || "no markets"} ${chalk.green("OK")}`))
}

/**
 * the markets that are defined: those of markets.json, once createValidator() has loaded them (none before)
 *
 * @returns {readonly Market[]} the markets
 */
export const definedMarkets = (): readonly Market[] => loadedMarkets ?? []

/**
 * define markets as well as those of the markets file: for the testsuite, whose test markets are not in markets.json.
 * The file's markets are loaded first, if they are not yet
 *
 * @param {Market[]} markets  the markets, from parseMarkets()
 * @throws {MarketsError} when a market has the id of one already defined
 */
export function addMarkets(markets: readonly Market[]): void {
	LoadMarkets({ useURLs: false, async: false, verbose: false })
	const twice = markets.filter((m) => findMarket(m.id))
	if (twice.length > 0) throw new MarketsError(`the markets ${twice.map((m) => m.id.quote()).join(", ")} are already defined`)
	loadedMarkets = Object.freeze([...definedMarkets(), ...markets])
}

/**
 * the market with an id (in any case)
 *
 * @param {string} id  the id of the market
 * @returns {Market | undefined} the market, or undefined if none has the id
 */
export const findMarket = (id: string): Market | undefined => definedMarkets().find((m) => m.id.toLowerCase() == id.trim().toLowerCase())

// the markets of a deployment (ValidatorConfig): its default market (issue #209), and the markets it allows (issue #213)
export type MarketChoice = Readonly<{
	defaultMarket?: string // the market of a request that names none, undefined for none
	allowedMarkets?: readonly string[] // the ids of the markets it allows, in any case, or undefined for every market
}>

/**
 * the markets that a deployment allows (issue #213): those of markets.allowed, or every market when it is not set
 *
 * @param {MarketChoice} choice  the markets of the deployment
 * @returns {Market[]} the markets, in the order of the markets file
 */
export const allowedMarkets = (choice: MarketChoice = {}): readonly Market[] =>
	definedMarkets().filter((m) => choice.allowedMarkets == undefined || choice.allowedMarkets.some((id) => id.trim().toLowerCase() == m.id.toLowerCase()))

/**
 * the market that a request is for (issue #209): the one it names, none when it asks for none (NO_MARKET), or the default
 * market of the deployment when it does not say (no value, or an empty one). The market must be one the deployment allows
 * (issue #213)
 *
 * @param {string}       value   the value of the request, if it has one
 * @param {MarketChoice} choice  the default market of the deployment, and the markets it allows
 * @returns {object} the id of the market (undefined for none), or why the value cannot be used: a market that is not defined,
 *                   or not allowed
 */
export function chooseMarket(value: string | undefined, choice: MarketChoice = {}): { market?: string; parseErr?: string[] } {
	const id = value == undefined || value.trim().length == 0 ? choice.defaultMarket : value
	if (id == undefined || isNoMarket(id)) return {}
	const market = findMarket(id)
	if (!market) return { parseErr: [`the market ${id.quote()} is not defined: ${marketChoices(choice)}`] }
	if (!allowedMarkets(choice).includes(market)) return { parseErr: [`the market ${id.quote()} is not offered by this validator: ${marketChoices(choice)}`] }
	return { market: market.id }
}

// the values that name a market the deployment allows, or none, for the message about one that cannot be used
function marketChoices(choice: MarketChoice): string {
	const ids = allowedMarkets(choice).map((m) => m.id.quote())
	return `${ids.length > 0 ? `the markets are ${ids.join(", ")}` : "there are no markets"}, or ${NO_MARKET.quote()} for no market`
}

/**
 * the settings of a market for the documents of an A177 revision
 *
 * @param {string}       id        the id of the market, or undefined for the A177 baseline
 * @param {A177Revision} revision  the revision of the document
 * @returns {MarketSettings} the settings
 */
export const marketSettings = (id: string | undefined, revision: A177Revision): MarketSettings =>
	(id == undefined ? undefined : findMarket(id)?.settings(revision)) ?? MARKET_DEFAULTS

/**
 * the severity that a market's settings give a code (decision 21 of issue #119): the entry for the code itself, or else the
 * entry for the longest prefix* that the code starts with
 *
 * @param {MarketSettings} settings  the settings of the market for the revision of the document
 * @param {string}         code      the code of the finding
 * @returns {MarketSeverity | undefined} the severity, or undefined when the market does not change it
 */
export function marketSeverity(settings: MarketSettings, code: string): MarketSeverity | undefined {
	const exact = settings.severity[code]
	if (exact) return exact
	let best: string | undefined = undefined
	for (const key of Object.keys(settings.severity)) if (key.endsWith("*") && code.startsWith(key.slice(0, -1)) && (best == undefined || key.length > best.length)) best = key
	return best ? settings.severity[best] : undefined
}
