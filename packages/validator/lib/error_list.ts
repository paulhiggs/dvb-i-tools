/**
 * error_list.ts
 *
 *  DVB-I-tools
 *  Copyright (c) 2021-2026, Paul Higgs
 *  BSD-2-Clause license, see LICENSE.txt file
 *
 * Manages errors and warnings for the application
 */

import { datatypeIs, DefaultProperty, HasProperty } from "dvb-i-common/internal/utils.ts"
import type { ValidationTiming } from "./safe_fetch.ts"
import { marketFindingOf, marketSeverityOf } from "./safe_fetch.ts"
import type { ServiceCoverage } from "./schedule_coverage.ts"
import type { ImageDetails } from "./image_details.ts"
import type { XmlElement } from "libxml2-wasm"

/**
 * the type of a finding (ErrorType.type, ReportedErrorType.type): ERROR, WARNING and INFORMATION are the findings about the
 * document, FATAL a document that cannot be validated (not XML, not a DVB-I document, or of a revision a market refuses),
 * APPLICATION a problem of the validator itself, reported with the errors, DEBUG a message for its developers, and SUPPRESSED a
 * finding that the market of the validation suppresses
 */
export const ERROR: string = "(E)",
	DEBUG: string = "(D)",
	WARNING: string = "(W)",
	INFORMATION: string = "(I)",
	APPLICATION: string = "(A)",
	FATAL: string = "(F)",
	// a finding that the market of the validation suppresses (issue #119): it is listed, but not counted as an error,
	// warning or information
	SUPPRESSED: string = "(S)"

// the type of a finding for each severity a market can give (markets.ts), and the name of each type
const MARKET_TYPES: Record<string, string> = { error: ERROR, warning: WARNING, information: INFORMATION, suppressed: SUPPRESSED }
const TYPE_NAMES: Record<string, string> = { [ERROR]: "an error", [WARNING]: "a warning", [INFORMATION]: "information", [SUPPRESSED]: "suppressed" }

const MAX_FRAGMENT_LINES: number = 6 // the maximum number of lines in an element to display when that element has an error

const nthIndexOf = (string: string, pattern: string, n: number): number => {
	let i = -1
	while (n-- && i++ < string.length) {
		i = string.indexOf(pattern, i)
		if (i < 0) break
	}
	return i
}

type ErrorKeyType = {
	key: string
	count: number
}

/** a finding, as it is kept in the lists of an ErrorList (fatals, errors, warnings, informationals and suppressed) */
export type ErrorType = {
	/** its type: FATAL, ERROR, APPLICATION, WARNING, INFORMATION or SUPPRESSED */
	type: string
	/** its code, such as "SL005", which identifies the rule. The codes are stable: a code is never given another meaning */
	code: string
	/** what was found, in English */
	message: string
	/** the text of the element the finding is about (only kept by a list made with markup), or null when it is about no element */
	element?: string | null
	/** the line of the document the finding is about, when it is about one */
	line?: number
}

/** the description of a code, and the clause of the specification it checks (ErrorList.errorDescriptions) */
export type ErrorDescriptionType = {
	/** the code described */
	code: string
	/** a finding may give only its clause */
	description?: string
	/** the clause of the specification that the finding checks, such as "A177r8 clause 5.5.2, table 22". Several are separated by "; " */
	clause?: string
	/** where the clause can be read */
	url?: string
}

/** a finding as it is given to ErrorList.addError() */
export type ReportedErrorType = {
	/** its type (default ERROR) */
	type?: string
	/** its code, such as "SL005" */
	code: string
	/** what was found */
	message: string
	/** the category of the finding, counted in countsFatal, countsErr, countsWarn and countsInfo */
	key?: string
	/** the element the finding is about, or its text */
	fragment?: string | XmlElement
	/** the elements the finding is about: it is reported once for each */
	fragments?: Array<string | XmlElement>
	/** the elements the finding is about: it is reported once, and marked on each */
	multiElementError?: Array<XmlElement | null>
	/** the line the finding is about, when fragment is text or not given */
	line?: number
	/** a description of the code, kept in errorDescriptions */
	description?: string
	/** the clause of the specification that the finding checks, kept in errorDescriptions */
	clause?: string
	/** list the finding (default true). When false, it is only marked on the document */
	reportInTable?: boolean
}

export type ErrorListOptions = {
	/** keep a marked up copy of the document and the fragment text of each error */
	markup?: boolean
	/** keep only the number of times each code is reported, not the individual messages */
	summaryOnly?: boolean
}

/** the name of a list of findings of one severity */
export type SeverityList = "fatals" | "errors" | "warnings" | "informationals" | "suppressed"

/** the number of times each code has been reported, in order of first report */
export type CodeCounts = Record<SeverityList, Record<string, number>>

type DebugMessageType = {
	code: string
	message: string
}

// the empty arrays and counts of a list that keeps only a summary. They are shared by every such list until something is
// added, when the list makes its own (see #store(), #debugMessage() and addNested()). Most of the lists of a large
// traversal are of documents skipped because a traversal limit was reached, which only ever have one warning, and many
// traversed documents have no findings (dvb-i-tools #99). They are frozen, so adding to them by mistake fails
const NOTHING: readonly never[] = Object.freeze([])
const NO_CODES: Readonly<Record<string, number>> = Object.freeze({})
const NO_CODE_COUNTS: Readonly<CodeCounts> = Object.freeze({ fatals: NO_CODES, errors: NO_CODES, warnings: NO_CODES, informationals: NO_CODES, suppressed: NO_CODES })
// the counts of a list that has reported one code once, shared by all such lists: one for each code and severity
const ONLY_CODE = new Map<string, CodeCounts>()
const onlyCode = (list: SeverityList, code: string): CodeCounts => {
	const key = `${list} ${code}`
	let counts = ONLY_CODE.get(key)
	if (!counts) {
		counts = Object.freeze({ ...NO_CODE_COUNTS, [list]: Object.freeze({ [code]: 1 }) }) as CodeCounts
		ONLY_CODE.set(key, counts)
	}
	return counts
}

/**
 * the results of the validation of a document: its findings, in a list for each severity, the description and clause of each
 * code reported, and the results of the documents it traversed into. A validation adds to the list it is given, so a new list
 * is made for each document. Add to it only with addError() and addNested()
 */
export default class ErrorList {
	/** the number of findings of each category (ReportedErrorType.key) that are fatal */
	countsFatal: ErrorKeyType[]
	/** the number of findings of each category that are errors */
	countsErr: ErrorKeyType[]
	/** the number of findings of each category that are warnings */
	countsWarn: ErrorKeyType[]
	/** the number of findings of each category that are information */
	countsInfo: ErrorKeyType[]

	/** the findings that stopped the validation of the document */
	fatals: ErrorType[]
	/** the errors: what the specification does not permit (and the problems of the validator itself, of type APPLICATION) */
	errors: ErrorType[]
	/** the warnings: what the specification permits but advises against, or what is likely to be a mistake */
	warnings: ErrorType[]
	/** the messages for the developers of the validator */
	debugs: DebugMessageType[]
	/** the information: what is worth knowing about the document, such as an out of date schema */
	informationals: ErrorType[]
	/** the findings that the market suppresses, each with its type in A177 at the end of its message */
	suppressed: ErrorType[]

	/** the description and clause of each code reported, once for each code */
	errorDescriptions: ErrorDescriptionType[]

	/** the lines of the document, each with the findings about it, when the list is made with markup */
	markupXML?: { value: string; ix: number; validationErrors?: string[] }[]

	/** the results of the documents traversed into from this one, each a list that keeps only the count of each code */
	nestedErrors: ErrorList[]

	/**
	 * when only a summary is kept (for traversed documents), the number of times each code is reported replaces the
	 * individual messages in fatals/errors/warnings/informationals, and no error descriptions or category counts are kept
	 */
	codeCounts?: CodeCounts

	// true when a marked up copy of the document and the text of each error's fragment are kept. Only the document that a
	// validation was requested for needs them (for the report and the archive), so they are not kept for traversed
	// documents. Private fields are not included when the list is serialised to JSON
	#keepMarkup: boolean

	/** where the document came from: its URL or file name */
	source?: string
	/** the type of the document or request */
	type?: string
	/** a description of the document */
	description?: string

	/**
	 * for a traversed document, the number of times its URL was referenced during the validation. It is only validated
	 * (and reported) once
	 */
	references?: number

	/** for the document a validation was requested for: how long the validation took, and the retrievals it made */
	timing?: ValidationTiming
	/** the market the document was validated for (issue #119), if any */
	market?: { id: string; name: string }
	/** the User-Agent of the requests made, if any were: its A177 revision, or "none", and the value of the header (issue #208) */
	userAgent?: { revision: string; value: string }
	/** the image_variant of the requests of the validation (issue #153), if any */
	imageVariant?: string
	/**
	 * the checks that depend on the request and were not made, as the URL the document was requested with was not given (issue
	 * #271): for the document a validation was requested for, and only when one of them applies to it
	 */
	checksNotMade?: string[]

	/** for a service list validated with traversal: the coverage of the schedule of each service (issue #122) */
	scheduleCoverage?: ServiceCoverage[]

	/** the details of the images checked, including those of traversed documents, when they are asked for (issue #203) */
	images?: ImageDetails[]

	/**
	 * @param {string}           location     where the document came from (URL or file name)
	 * @param {string}           type         the type of document or request
	 * @param {string}           description  a printable description of the document
	 * @param {ErrorListOptions} options
	 *                             markup     keep a marked up copy of the document and the fragment text of each error
	 *                                        (default false)
	 *                           summaryOnly  keep only the number of times each code is reported (default false)
	 */
	constructor(location?: string, type?: string, description?: string, options: ErrorListOptions = {}) {
		this.#keepMarkup = options.markup ?? false
		// a list that keeps only a summary never adds to the category counts, the findings or the code descriptions, so they
		// share one empty array instead of each having their own: a validation with traversal can keep tens of thousands of
		// these lists (dvb-i-tools #99). Its debug messages, nested lists and code counts are shared until it has some
		const empty = <T>(): T[] => (options.summaryOnly ? (NOTHING as unknown as T[]) : [])
		this.countsFatal = empty()
		this.countsErr = empty()
		this.countsWarn = empty()
		this.countsInfo = empty()
		this.fatals = empty()
		this.errors = empty()
		this.warnings = empty()
		this.debugs = empty()
		this.informationals = empty()
		this.suppressed = empty()
		if (this.#keepMarkup) this.markupXML = []
		this.errorDescriptions = empty()

		this.nestedErrors = empty()
		if (options.summaryOnly) this.codeCounts = NO_CODE_COUNTS as CodeCounts
		this.source = location
		this.type = type
		this.description = description
	}

	/**
	 * @param {string} sourceLoc  where the document came from (URL or file name)
	 */
	setLocation(sourceLoc: string) {
		this.source = sourceLoc
	}

	/**
	 * @param {string} sourceType  the type of the document or request
	 */
	setType(sourceType: string) {
		this.type = sourceType
	}

	/**
	 * an error list for the document a validation was requested for, keeping the marked up copy of the document
	 */
	static withMarkup(): ErrorList {
		return new ErrorList(undefined, undefined, undefined, { markup: true })
	}

	/**
	 * an error list for a document reached by traversal, which is only reported by its compact summary
	 */
	static summaryOnly(location: string, type: string, description: string): ErrorList {
		return new ErrorList(location, type, description, { summaryOnly: true })
	}

	/**
	 * loads the text that can be marked up with any validation errors/warnings etc (only if this list keeps markup)
	 * @param {string} doc   The document received for validation
	 */
	loadDocument(doc: string) {
		if (this.#keepMarkup) this.markupXML = doc.split("\n").map((str, index) => ({ value: str, ix: index + 1 }))
	}

	/**
	 * attach an error message to a particular line in the received text
	 * @param {string} type     the type of error message, e.g. APPLICATION, ERROR, WARNING...
	 * @param {string} code     the short code of the error
	 * @param {string} message  the verbose error message
	 * @param {number} lineNo  the line number in the received text to attach the error to
	 */
	/* private method */ #setError(type: string, code: string, message: string, lineNo: number) {
		const found = this.markupXML?.find((line) => line.ix == lineNo)
		if (found) {
			if (!found.validationErrors) found.validationErrors = []
			found.validationErrors.push(`${type} ${code}: ${message}`)
		}
	}

	/* private method*/ #incrementF(key: string) {
		if (this.codeCounts) return
		const c = this.countsFatal.find((e) => e.key == key)
		if (c) c.count++
		else this.countsFatal.push({ key: key, count: 1 })
	}
	/**
	 * count a finding of a category among the fatal findings (once added, a category is counted up by one each time)
	 *
	 * @param {string} key    the category
	 * @param {number} value  its first count (default 1)
	 */
	setF(key: string, value: number = 1) {
		if (this.codeCounts) return
		const c = this.countsFatal.find((e) => e.key == key)
		if (c) c.count++
		else this.countsFatal.push({ key: key, count: value })
	}
	/* private method*/ #increment(key: string) {
		if (this.codeCounts) return
		const c = this.countsErr.find((e) => e.key == key)
		if (c) c.count++
		else this.countsErr.push({ key: key, count: 1 })
	}
	/**
	 * count a finding of a category among the errors (once added, a category is counted up by one each time)
	 *
	 * @param {string} key    the category
	 * @param {number} value  its first count (default 1)
	 */
	set(key: string, value: number = 1) {
		if (this.codeCounts) return
		const c = this.countsErr.find((e) => e.key == key)
		if (c) c.count++
		else this.countsErr.push({ key: key, count: value })
	}
	/* private method*/ #incrementW(key: string) {
		if (this.codeCounts) return
		const c = this.countsWarn.find((e) => e.key == key)
		if (c) c.count++
		else this.countsWarn.push({ key: key, count: 1 })
	}
	/**
	 * count a finding of a category among the warnings (once added, a category is counted up by one each time)
	 *
	 * @param {string} key    the category
	 * @param {number} value  its first count (default 1)
	 */
	setW(key: string, value: number = 1) {
		if (this.codeCounts) return
		const c = this.countsWarn.find((e) => e.key == key)
		if (c) c.count++
		else this.countsWarn.push({ key: key, count: value })
	}
	/* private method*/ #incrementI(key: string) {
		if (this.codeCounts) return
		const c = this.countsInfo.find((e) => e.key == key)
		if (c) c.count++
		else this.countsInfo.push({ key: key, count: 1 })
	}
	/**
	 * count a finding of a category among the information (once added, a category is counted up by one each time)
	 *
	 * @param {string} key    the category
	 * @param {number} value  its first count (default 1)
	 */
	setI(key: string, value: number = 1) {
		if (this.codeCounts) return
		const c = this.countsInfo.find((e) => e.key == key)
		if (c) c.count++
		else this.countsInfo.push({ key: key, count: value })
	}

	/* private method */ #prettyPrint(node: XmlElement): string | null {
		// the fragment text is only kept by a list that keeps markup (i.e. not for a traversed document)
		if (!this.#keepMarkup) return null
		const t = node.toString()
		const maxLen = nthIndexOf(t, "\n", MAX_FRAGMENT_LINES)
		return maxLen == -1 ? t : `${t.slice(0, maxLen)}\n....\n`
	}

	/* private method */ #store(list: SeverityList, err: ErrorType) {
		if (this.codeCounts) {
			// the first code reported shares the counts of every list with only that code, reported once (such as the TRAV003
			// warning of every skipped document). Another report replaces them with the list's own
			if (this.codeCounts == NO_CODE_COUNTS) {
				this.codeCounts = onlyCode(list, err.code)
				return
			}
			if (Object.isFrozen(this.codeCounts)) this.codeCounts = { ...this.codeCounts }
			// with no prototype, so that a code named __proto__ (an application gives its own codes) is counted like any other
			if (Object.isFrozen(this.codeCounts[list])) this.codeCounts[list] = Object.assign(Object.create(null) as Record<string, number>, this.codeCounts[list])
			const counts = this.codeCounts[list]
			counts[err.code] = (counts[err.code] ?? 0) + 1
		} else this[list].push(err)
	}

	/* private method */ #insertErrorData(key: string | undefined, err: ErrorType) {
		switch (err.type) {
			case FATAL:
				this.#store("fatals", err)
				if (key) this.#incrementF(key)
				break
			case ERROR:
				this.#store("errors", err)
				if (key) this.#increment(key)
				break
			case APPLICATION:
				this.#store("errors", err)
				this.#increment("application process error")
				break
			case WARNING:
				this.#store("warnings", err)
				if (key) this.#incrementW(key)
				break
			case INFORMATION:
				this.#store("informationals", err)
				if (key) this.#incrementI(key)
				break
			case SUPPRESSED:
				this.#store("suppressed", err)
				break
		}
	}

	/* private method */ #count(list: SeverityList): number {
		return this.codeCounts ? Object.values(this.codeCounts[list]).reduce((a, b) => a + b, 0) : this[list].length
	}

	/* private method */ #debugMessage(err: DebugMessageType) {
		if (Object.isFrozen(this.debugs)) this.debugs = []
		this.debugs.push(err)
	}

	/**
	 * add the results of a document traversed into from this one
	 *
	 * @param {ErrorList} nested  the results of the traversed document
	 */
	addNested(nested: ErrorList): void {
		if (Object.isFrozen(this.nestedErrors)) this.nestedErrors = []
		this.nestedErrors.push(nested)
	}

	/**
	 * log an error from the service list or program metadata analysis
	 *
	 * @param {string}              e.type        (optional) ERROR(default) or WARNING
	 * @param {string}              e.code        Error code
	 * @param {string}              e.message     The error message
	 * @param {string}              e.key         (optional)The category of the message
	 * @param {string | XmlElement} e.fragment    (optional) The XML fragment (or node in the XML document) triggering the error
	 * @param {number}              e.line        (optional) the line number of the element in the XML document that triggered the error
	 * @param {string}              e.description (optional) a description of the error
	 * @param {string}              e.clause      (optional) the specification clause/section that is violated
	 */
	addError(e: ReportedErrorType) {
		const _INVALID_CALL = "invalid addError call"
		let argsOK = true
		DefaultProperty(e, "type", ERROR)
		DefaultProperty(e, "reportInTable", true)

		if (![FATAL, ERROR, WARNING, INFORMATION, APPLICATION, DEBUG].includes(e.type as string)) {
			this.#store("errors", { code: "ERR000", type: APPLICATION, message: `addError() called with invalid type property (${e.type})` })
			this.#increment(_INVALID_CALL)
			argsOK = false
		}
		if (!e.code) {
			this.#store("errors", { code: "ERR001", type: APPLICATION, message: "addError() called without code property" })
			this.#increment(_INVALID_CALL)
			e.code = "ERR001"
			argsOK = false
		}
		if (!e.message) {
			this.#store("errors", { code: "ERR002", type: APPLICATION, message: "addError() called without message property" })
			this.#increment(_INVALID_CALL)
			e.message = "no error message"
			argsOK = false
		}

		if (!argsOK) return

		// the market of the validation can change the severity of a finding, suppress it or turn it off (issue #119, decisions
		// 20-22). The code is never changed. A fatal, debug or application finding is not changed
		if ([ERROR, WARNING, INFORMATION].includes(e.type as string)) {
			const changed = marketSeverityOf(e.code)
			if (changed?.severity == "off") return
			if (changed) {
				const type = MARKET_TYPES[changed.severity]
				if (type != e.type) e = { ...e, type, message: `${e.message} (${TYPE_NAMES[e.type as string]} in A177, ${TYPE_NAMES[type]} for the market ${changed.market})` }
			}
		}

		if (e.type == DEBUG) {
			this.#debugMessage({ code: e.code, message: e.message })
		} else if (e.multiElementError) {
			/**
			 * this type of error involves multiple elements, for example when the cardinality exceeds a specified limit.
			 * each element of multiElementError is an element that is marked up, but the error message is
			 * only reported once in the error list
			 */
			this.#insertErrorData(e.key, { type: e.type as string, code: e.code, message: e.message })
			e.multiElementError.forEach((fragment) => {
				if (fragment && !datatypeIs(fragment, "string")) this.#setError(e.type as string, e.code, e.message, fragment.line)
			})
		} else if (e.fragments) {
			// note that the line of the error is derived from the fragment -- e.line is only used with the fragment is already a string
			e.fragments.forEach((fragment) => {
				const newError: ErrorType = { type: e.type as string, code: e.code, message: e.message }
				if (fragment) {
					newError.element = datatypeIs(fragment, "string") ? (fragment as string) : this.#prettyPrint(fragment as XmlElement)

					if (datatypeIs(fragment, "string")) {
						if (HasProperty(e, "line")) {
							this.#setError(e.type as string, e.code, e.message, e.line as number)
							newError.line = e.line
						}
					} else {
						newError.line = (fragment as XmlElement).line
						this.#setError(e.type as string, e.code, e.message, newError.line)
					}
					if (e.reportInTable) this.#insertErrorData(e.key, newError)
				}
			})
		} else if (e.fragment) {
			// note that the line of the error is derived from the fragment -- e.line is only used when the fragment is already a string
			const newError: ErrorType = {
				type: e.type as string,
				code: e.code,
				message: e.message,
				element: datatypeIs(e.fragment, "string") ? (e.fragment as string) : this.#prettyPrint(e.fragment as XmlElement),
			}

			if (datatypeIs(e.fragment, "string")) {
				if (HasProperty(e, "line")) {
					this.#setError(e.type as string, e.code, e.message, e.line as number)
					newError.line = e.line
				}
			} else {
				newError.line = (e.fragment as XmlElement).line
				this.#setError(e.type as string, e.code, e.message, newError.line)
			}
			if (e.reportInTable) this.#insertErrorData(e.key, newError)
		} else {
			const newError: ErrorType = { type: e.type as string, code: e.code, message: e.message, element: null }
			if (e.line) {
				this.#setError(e.type as string, e.code, e.message, e.line)
				newError.line = e.line
			}
			if (e.reportInTable) this.#insertErrorData(e.key, newError)
		}
		if (e.description) this.errorDescription({ code: e.code, description: e.description, clause: e.clause })
		else if (!this.codeCounts) {
			// a finding without a description has the one of the market of the validation, if it gives one (#139), else only its clause (#242)
			const finding = marketFindingOf(e.code)
			if (finding) this.errorDescription({ code: e.code, ...finding })
			else if (e.clause) this.errorDescription({ code: e.code, clause: e.clause })
		}
	}

	/** @returns {number} the number of fatal findings */
	numFatals(): number {
		return this.#count("fatals")
	}
	/** @returns {number} the number of errors (those of the traversed documents are in nestedErrors) */
	numErrors(): number {
		return this.#count("errors")
	}
	/** @returns {number} the number of warnings */
	numWarnings(): number {
		return this.#count("warnings")
	}
	/** @returns {number} the number of information */
	numInformationals(): number {
		return this.#count("informationals")
	}
	/** @returns {number} the number of findings that the market suppresses */
	numSuppressed(): number {
		return this.#count("suppressed")
	}

	/** @returns {number} the number of categories of fatal findings counted */
	numCountsFatal(): number {
		return this.countsFatal.length
	}
	/** @returns {number} the number of categories of errors counted */
	numCountsErr(): number {
		return this.countsErr.length
	}
	/** @returns {number} the number of categories of warnings counted */
	numCountsWarn(): number {
		return this.countsWarn.length
	}
	/** @returns {number} the number of categories of information counted */
	numCountsInfo(): number {
		return this.countsInfo.length
	}

	/**
	 * the number of times each code has been reported with a severity, in order of first report
	 *
	 * @param {SeverityList} list  the severity
	 * @returns {[string, number][]} the codes and their counts
	 */
	codesReported(list: SeverityList): [string, number][] {
		if (this.codeCounts) return Object.entries(this.codeCounts[list])
		const counts: Record<string, number> = {}
		this[list].forEach((e: ErrorType) => (counts[e.code] = (counts[e.code] ?? 0) + 1))
		return Object.entries(counts)
	}

	/**
	 * the codes reported, with the number of times of each above one: F("SL005"=2) E() W("SL010") I() S() D:0
	 *
	 * @returns {string} the summary
	 */
	compactSummary(): string {
		const summary = (list: SeverityList) =>
			this.codesReported(list)
				.map(([code, count]) => `"${code}"${count > 1 ? `=${count}` : ""}`)
				.join(", ")
		return `F(${summary("fatals")}) E(${summary("errors")}) W(${summary("warnings")}) I(${summary("informationals")}) S(${summary("suppressed")}) D:${this.debugs.length}`
	}

	/**
	 * the number of findings of each severity: F:0 E:2 W:1 I:0 S:0 D:0
	 *
	 * @returns {string} the summary
	 */
	countsSummary(): string {
		return `F:${this.numFatals()} E:${this.numErrors()} W:${this.numWarnings()} I:${this.numInformationals()} S:${this.numSuppressed()} D:${this.debugs.length} `
	}

	/**
	 * the most severe type of finding in the list: 5 fatal, 4 error, 3 warning, 2 information, 1 debug, 0 none (the findings that
	 * a market suppresses do not count)
	 *
	 * @returns {number} the severity
	 */
	severity(): number {
		if (this.numFatals() > 0) return 5
		else if (this.numErrors() > 0) return 4
		else if (this.numWarnings() > 0) return 3
		else if (this.numInformationals() > 0) return 2
		else if (this.debugs.length > 0) return 1
		return 0
	}

	/**
	 * built up descriptive information on the errors found in the analysis
	 *
	 * @param {string}  e.code         Error code, should be the same as @e.code passed to addError
	 * @param {string}  e.description  (optional) A long form description of the stated error code
	 * @param {string}  e.clause      (optional) the specification clause/section that is violated. A code reported with different clauses lists each of them
	 * @param {string}  e.url          (optional) where the clause can be read
	 */
	errorDescription(e: ErrorDescriptionType) {
		if (this.codeCounts || !e.code || !(e.description || e.clause)) return
		const found = this.errorDescriptions.find((element) => e.code == element.code)
		if (!found) {
			this.errorDescriptions.push({ ...e })
			return
		}
		if (e.description) {
			if (!found.description) found.description = e.description
			else if (found.description.indexOf(e.description) == -1) found.description += `\n${e.description}`
		}
		// the clause of a market's finding goes with its link, so is not added to
		if (e.clause && !found.url) {
			if (!found.clause) found.clause = e.clause
			else if (!found.clause.split("; ").includes(e.clause)) found.clause += `; ${e.clause}`
		}
	}
}
