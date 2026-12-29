/**
 * language_tags.ts
 *
 *  DVB-I-tools
 *  Copyright (c) 2026, Paul Higgs
 *  BSD-2-Clause license, see LICENSE.txt file
 *
 * checks a language tag against the IANA Language Subtag Registry, as IETF BCP 47 (RFC 5646) defines it (issue #375): its
 * form (clause 2.1), whether each of its subtags is registered and the tag is "valid" (clause 2.2.9), whether its extended
 * language and variant subtags have their prefixes (clauses 2.2.2, 2.2.5 and 3.1.8), and the deprecated tags and subtags
 * and their preferred values (clauses 3.1.6 and 3.1.7). Tags are compared without regard to case (clause 2.1.1).
 *
 * The extension subtags (other than their singletons) and the private use subtags are not looked up: the registry does not
 * hold them.
 */

/** the types of the records of the registry (RFC 5646 clause 3.1.3) */
export type LanguageRecordType = "language" | "extlang" | "script" | "region" | "variant" | "grandfathered" | "redundant"

/** a record of the IANA Language Subtag Registry, as LanguageTagIndex.add() is given it */
export type LanguageRecord = {
	/** its type */
	type: LanguageRecordType
	/** its subtag, or a range such as "qaa..qtz", or the whole tag of a grandfathered or redundant record */
	value: string
	/** the Prefix fields: the subtags that an extended language or a variant subtag is used after */
	prefixes: string[]
	/** whether it has a Deprecated field */
	deprecated: boolean
	/** its Preferred-Value, if any */
	preferred?: string
}

/** what checkTag() found about a tag, other than its form */
export type LanguageTagFinding = {
	/**
	 * - unregistered: the subtag is not in the registry
	 * - repeated: the variant or singleton appears more than once
	 * - prefix: the extended language or variant subtag is not used after one of its prefixes
	 * - deprecated: the tag or subtag is deprecated (preferred gives what replaces it, if the registry says)
	 * - preferred: the registry gives a preferred value for a tag or subtag that is not deprecated (an extended language)
	 * - grandfathered: the tag is a grandfathered tag of the registry, which is not deprecated
	 */
	kind: "unregistered" | "repeated" | "prefix" | "deprecated" | "preferred" | "grandfathered"
	/** the subtag (or the whole tag) as the tag gives it */
	subtag: string
	/** the type of the subtag: language, extlang, script, region, variant, singleton, grandfathered or redundant */
	type: string
	/** the preferred value, for deprecated and preferred */
	preferred?: string
	/** the prefixes of the subtag, for prefix */
	prefixes?: string[]
}

/** the result of checkTag() */
export type LanguageTagCheck = {
	/** the tag has the form of a Language-Tag of RFC 5646 clause 2.1 */
	wellFormed: boolean
	/** the tag is well formed and valid as RFC 5646 clause 2.2.9 defines it */
	valid: boolean
	/** the tag is a grandfathered or redundant tag of the registry, as a whole */
	registeredTag?: "grandfathered" | "redundant"
	/** what was found, in the order of the subtags */
	findings: LanguageTagFinding[]
}

type IndexedRecord = Omit<LanguageRecord, "value" | "type">
type IndexedRange = { type: LanguageRecordType; start: string; end: string; record: IndexedRecord }

const ALPHA = (length: string) => new RegExp(`^[a-z]{${length}}$`)
const IS = {
	language: ALPHA("2,3"),
	reservedOrRegistered: ALPHA("4,8"),
	extlang: ALPHA("3"),
	script: ALPHA("4"),
	region: /^(?:[a-z]{2}|\d{3})$/,
	variant: /^(?:[a-z0-9]{5,8}|\d[a-z0-9]{3})$/,
	singleton: /^[a-wyz0-9]$/,
	extension: /^[a-z0-9]{2,8}$/,
	privateUse: /^[a-z0-9]{1,8}$/,
}

/**
 * an index of the records of the IANA Language Subtag Registry, which checks language tags against them
 */
export class LanguageTagIndex {
	#subtags = new Map<string, IndexedRecord>() // by type and subtag in lower case: "region:gb"
	#ranges: IndexedRange[] = [] // the ranges of private use: qaa..qtz, Qaaa..Qabx, QM..QZ, XA..XZ
	#tags = new Map<string, IndexedRecord & { type: LanguageRecordType }>() // grandfathered and redundant tags, in lower case

	/** removes every record */
	clear(): void {
		this.#subtags.clear()
		this.#ranges = []
		this.#tags.clear()
	}

	/**
	 * the number of records indexed
	 *
	 * @returns {number} the number of subtags, ranges and tags
	 */
	get size(): number {
		return this.#subtags.size + this.#ranges.length + this.#tags.size
	}

	/**
	 * adds a record of the registry
	 *
	 * @param {LanguageRecord} record  the record
	 */
	add(record: LanguageRecord): void {
		const { type, value, ...indexed } = record
		const key = value.toLowerCase()
		if (type == "grandfathered" || type == "redundant") this.#tags.set(key, { type, ...indexed })
		else if (key.includes("..")) {
			const [start, end] = key.split("..")
			this.#ranges.push({ type, start, end, record: indexed })
		} else this.#subtags.set(`${type}:${key}`, indexed)
	}

	#lookup(type: LanguageRecordType, subtag: string): IndexedRecord | undefined {
		return this.#subtags.get(`${type}:${subtag}`) ?? this.#ranges.find((r) => r.type == type && r.start.length == subtag.length && r.start <= subtag && subtag <= r.end)?.record
	}

	/**
	 * checks a language tag: its form, and each of its subtags against the registry
	 *
	 * @param {string} tag  the language tag, in any case
	 * @returns {LanguageTagCheck} whether it is well formed and valid, and what was found
	 */
	checkTag(tag: string): LanguageTagCheck {
		const findings: LanguageTagFinding[] = []
		// a tag that is not well formed has no findings, even of the subtags looked up before its form was found to be wrong
		const notWellFormed: LanguageTagCheck = { wellFormed: false, valid: false, findings: [] }
		const lower = tag.toLowerCase()

		// a grandfathered tag is valid as a whole, and is not parsed (some do not have the form of a Language-Tag)
		const whole = this.#tags.get(lower)
		if (whole?.type == "grandfathered") {
			if (whole.deprecated) findings.push({ kind: "deprecated", subtag: tag, type: "grandfathered", preferred: whole.preferred })
			else findings.push({ kind: "grandfathered", subtag: tag, type: "grandfathered", preferred: whole.preferred })
			return { wellFormed: true, valid: true, registeredTag: "grandfathered", findings }
		}

		const original = tag.split("-")
		const parts = lower.split("-")
		if (parts.some((part) => !IS.privateUse.test(part))) return notWellFormed
		let i = 0
		const at = (test: RegExp) => i < parts.length && test.test(parts[i])
		const check = (type: LanguageRecordType, index: number): IndexedRecord | undefined => {
			const record = this.#lookup(type, parts[index])
			if (!record) findings.push({ kind: "unregistered", subtag: original[index], type })
			else if (record.deprecated) findings.push({ kind: "deprecated", subtag: original[index], type, preferred: record.preferred })
			return record
		}
		// the subtags before the one at index, for its prefixes
		const hasPrefix = (index: number, prefixes: string[]) =>
			prefixes.length == 0 ||
			prefixes.some((prefix) =>
				prefix
					.toLowerCase()
					.split("-")
					.every((subtag) => parts.slice(0, index).includes(subtag))
			)

		if (parts[0] == "x") {
			// a tag of private use only (clause 2.2.7)
			if (parts.length < 2) return notWellFormed
			return { wellFormed: true, valid: true, findings }
		}

		// the primary language subtag (clause 2.2.1): 2 or 3 letters, or 4 (reserved) or 5 to 8 (registered) letters
		if (at(IS.language)) {
			check("language", i++)
			// up to three extended language subtags (clause 2.2.2), each with its prefix
			for (let extlangs = 0; extlangs < 3 && at(IS.extlang); extlangs++) {
				const record = check("extlang", i)
				if (record && !hasPrefix(i, record.prefixes)) findings.push({ kind: "prefix", subtag: original[i], type: "extlang", prefixes: record.prefixes })
				if (record?.preferred && !record.deprecated) findings.push({ kind: "preferred", subtag: original.slice(0, i + 1).join("-"), type: "extlang", preferred: record.preferred })
				i++
			}
		} else if (at(IS.reservedOrRegistered)) check("language", i++)
		else return notWellFormed

		if (at(IS.script)) check("script", i++)
		if (at(IS.region)) check("region", i++)
		const variants = new Set<string>()
		while (at(IS.variant)) {
			if (variants.has(parts[i])) findings.push({ kind: "repeated", subtag: original[i], type: "variant" })
			variants.add(parts[i])
			const record = check("variant", i)
			if (record && !hasPrefix(i, record.prefixes)) findings.push({ kind: "prefix", subtag: original[i], type: "variant", prefixes: record.prefixes })
			i++
		}
		// extensions (clause 2.2.6): a singleton and one or more subtags of 2 to 8 characters, which are not looked up
		const singletons = new Set<string>()
		while (at(IS.singleton)) {
			if (singletons.has(parts[i])) findings.push({ kind: "repeated", subtag: original[i], type: "singleton" })
			singletons.add(parts[i++])
			if (!at(IS.extension)) return notWellFormed
			while (at(IS.extension)) i++
		}
		// private use (clause 2.2.7)
		if (i < parts.length && parts[i] == "x") {
			if (++i == parts.length) return notWellFormed
			i = parts.length
		}
		if (i < parts.length) return notWellFormed

		// a redundant tag is valid as its subtags are, and may be deprecated as a whole (e.g. sgn-GB, whose preferred value is bfi)
		if (whole?.type == "redundant" && whole.deprecated) {
			// it replaces the preferred value of its extended language (zh-yue), which is the same
			const extlang = findings.findIndex((f) => f.kind == "preferred" && f.preferred?.toLowerCase() == whole.preferred?.toLowerCase())
			if (extlang >= 0) findings.splice(extlang, 1)
			findings.push({ kind: "deprecated", subtag: tag, type: "redundant", preferred: whole.preferred })
		}
		const valid = !findings.some((f) => f.kind == "unregistered" || f.kind == "repeated")
		return { wellFormed: true, valid, registeredTag: whole ? "redundant" : undefined, findings }
	}
}
