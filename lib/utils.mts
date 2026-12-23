/**
 * utils.mts
 *
 *  DVB-I-tools
 *  Copyright (c) 2021-2026, Paul Higgs
 *  BSD-2-Clause license, see LICENSE.txt file
 *
 * some useful utility functions that may be used by more than one class
 */

import { readFileSync } from "fs"
import type { ReadFileSyncOptions } from "fs"
import chalk from "chalk"
import { XmlElement } from "libxml2-wasm"

import { APPLICATION } from "./error_list.mts"
import ErrorList from "./error_list.mts"

// initialise string formatting extensions
import {} from "./string_extensions.mts"

/**
 * replace ENTITY strings with a generic characterSet
 *
 * Only well formed references are replaced: named (&amp;), decimal (&#233;) and hexadecimal (&#xE9;).
 * Note that XmlElement.content has already decoded the references in the XML document, so for that text
 * this only affects references that were themselves escaped (e.g. &amp;amp; in the document)
 *
 * @param {string} str    string containing HTML or XML entities (starts with & ends with ;)
 * @returns {string} the string with entities replaced with a single character '*'
 */
const ENTITY_REFERENCE = /&(?:#[0-9]+|#x[0-9a-f]+|[a-z][a-z0-9]*);/gi
export const unEntity = (str: string): string => str.replace(ENTITY_REFERENCE, "*")

/**
 * checks is an object has none of its own properties
 *
 * @param {Object} object   The object to check
 * @returns {Booolean} true if the object does not contain ant local properties
 */
export function isEmpty(object: Record<string, unknown>): boolean {
	//	for (const key in object) {
	//		if (HasProperty(object, key)) return false;
	//	}
	return Object.keys(object).length == 0
}

/**
 * a value from a request, as it can be written to a log: a line break is removed and another control character replaced, so that the
 * value cannot add or change lines of the log (CodeQL js/log-injection, issue #276)
 *
 * @param {unknown} value  the value
 * @returns {string} the value, on one line
 */
export function forLog(value: unknown): string {
	// the line breaks are removed as CodeQL's documentation of js/log-injection does, so that it sees the value as sanitised
	return String(value)
		.replace(/\n|\r/g, "")
		.replace(/\p{Cc}/gu, "?")
}

/**
 * Synchronously reads a file (if it exists)
 *
 * @param {string} filename  The name of the file to read
 * @param {ReadFileSyncOptions} options  Options to pass to readFileSync
 * @returns {Buffer} the buffer containing the data from the file, or null if there is a problem reading
 */
export function readmyfile(filename: string, options: ReadFileSyncOptions): string | Buffer | null {
	// read at once, rather than checked first, so that the file cannot change between the two (issue #276)
	try {
		return readFileSync(filename, options)
	} catch (err) {
		// a folder is not a file to read, and is not reported, as before
		if ((err as NodeJS.ErrnoException).code != "EISDIR") console.log(chalk.magenta(err))
	}
	return null
}

/**
 * Check the argument passed to a validation function.
 * Likely not needed in a TypeScript based solution but we need to ensure that we are "checking" the properly named XmlElement
 *
 * @param {string} functionName  the name of the function that is calling this check
 * @param {XmlElement | null} node  the XmlElement being used in validation
 * @param {string[] | string | null} expectedType  the name of names that the @node needs to be
 * @param {ErrorList} errs  the class where errors and warnings relating to the service list processing are stored
 * @param {string} errCode  the prefix to use for any errors found
 * @returns {boolean} true if @node is an XmlElement and has the correct name, else false
 */
export function parameterCheck(functionName: string, node: XmlElement | null, expectedType: string | string[] | null, errs: ErrorList, errCode: string): boolean {
	if (!node) {
		errs.addError({
			type: APPLICATION,
			code: `${errCode}-a`,
			message: `${functionName}() called with ${expectedType}==null`,
		})
		return false
	}
	if (!(node instanceof XmlElement)) {
		errs.addError({
			type: APPLICATION,
			code: `${errCode}-b`,
			message: `${functionName}() called with type ${(node as XmlElement).constructor.name} instead of XmlElement`,
		})
		return false
	}
	if (expectedType)
		if (Array.isArray(expectedType) ? !expectedType.includes(node.name) : node.name != expectedType) {
			errs.addError({
				type: APPLICATION,
				code: `${errCode}-c`,
				message: `${functionName}() called with wrong element type ${node.name}, expected ${expectedType}`,
			})
			return false
		}
	return true
}

/**
 * determines if the specified value is already in the array and adds it if it is not
 *
 * @param {Set<sting>}found  an array on non-duplicated values
 * @param {string} val the value whose existance is to be checked
 * @returns {boolean} true if @val is already present in @found, else false
 */
export function DuplicatedValue<TYPE>(found: Set<TYPE>, val: TYPE): boolean {
	const included = found.has(val)
	if (!included) found.add(val)
	return included
}

export function DumpString(str: string): string {
	const t: string[] = []
	for (let i = 0; i < str.length; i++) t.push(str.charCodeAt(i).toString(16))
	return `"${str}" --> ${t.join(" ")}`
}

// ------------ functions imported from legacy phlib

/*
 * formatters
 */

/**
 * encapsulate the specified string in quotes
 *
 * @param {string} str  the string to be encapsulated in quotes
 * @returns {string} the string encapsulated in quotes
 */
export const quote = (str: string): string => str.quote()

/**
 * express the name of an element in the form of <element>
 *
 * @param {string} elem  the name of the element
 * @returns {string} the element expressed in the form of <element>
 */
export const elementize = (elem: string): string => elem.elementize()

/**
 * express the name of at atribute in the form of element@attribute
 *
 * @param {string} attr  the name of the attribute
 * @param {string} elem  the name of the element (optional)
 * @returns {string} the attribute expressed in the form of element@attribute
 */
export const attribute = (attr: string, elem: string = ""): string => attr.attribute(elem)

/**
 * convert characters in the string to HTML entities
 */
export const HTMLize = (str: string): string => str.HTMLize()

/**
 * escape the characters that are significant in HTML text and quoted attribute values.
 * Unlike HTMLize(), the text is otherwise unchanged (e.g. hyphens are kept) so it is safe for URLs placed in attributes
 *
 * @param {unknown} value  the value to be escaped (converted to a string, null/undefined become "")
 * @returns {string} the escaped string
 */
const HTML_ESCAPES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#x27;", "`": "&#x60;" }
export const escapeHTML = (value: unknown): string => (value === null || value === undefined ? "" : String(value).replace(/[&<>"'`]/g, (chr) => HTML_ESCAPES[chr]))

/**
 * return the type of the argument passed
 *
 * @param {unknown} arg the argument whose type we are interested in
 * @param {string} requiredType  the desired type
 * @returns {boolean | string} the type of the argument or a boolean if the type matches the requiredType
 */
export function datatypeIs(arg: unknown, requiredType: string | null = null): boolean | string | undefined {
	if (arg === null || arg === undefined)
		// ensure null is not identified as an object
		return undefined
	if (Array.isArray(arg)) return requiredType ? requiredType == "array" : "array"
	const typ = typeof arg
	return requiredType ? requiredType == typ : typ
}

/**
 * Check if an object is empty
 *
 * @param {unknown} objectName the object to check for member attributes
 * @returns {boolean} true if the object is empty
 */
export const isObjectEmpty = (objectName: unknown): boolean => {
	return (objectName && Object.keys(objectName).length === 0 && objectName.constructor === Object) as boolean
}

/**
 * Checks if a string contains any hexadecimal characters
 *
 * @param {string} str the string to check
 * @returns {boolean} true if the string contains hexadecimal characters, false otherwise
 */
export function containsHex(str: string | null | undefined): boolean {
	if (!str) return false
	str = str.toLowerCase()
	for (let i = 0; i < str.length; i++) if (str[i] >= "a" && str[i] <= "f") return true
	return false
}

const _HexRegexp: RegExp = new RegExp(`^(?<hex_ind>(0x))?(?<value>[0-9a-fA-F]+)$`)
export function HexOrDecValue(str: string): number {
	const res = str.match(_HexRegexp)
	return parseInt(res?.groups?.value as string, res?.groups?.hex_ind == "0x" || containsHex(res?.groups?.value) ? 16 : 10)
}

/**
 * Checks if the named property exists in the object and is not undefined
 *
 * @param {*} obj        The object to check for the property
 * @param {string} prop  The name of the property to check for
 * @returns {boolean} true if the property exists in the object and is not undefined
 **/
export const HasProperty = (obj: unknown, prop: string): boolean => Object.prototype.hasOwnProperty.call(obj, prop)

/**
 * Sets the default value of a property in an object if the property does not exist or is undefined
 *
 * @param {*} obj        The object to set the property in
 * @param {string} prop  The name of the property to set
 * @param {*} defaultValue  The default value to set if the property does not exist or is undefined
 **/
export const DefaultProperty = (obj: Record<string, unknown>, prop: string, defaultValue: unknown): void => {
	if (!HasProperty(obj, prop)) (obj as Record<string, unknown>)[prop] = defaultValue
}

/**
 * Throw a nice error if there is a problem fetching the information
 *
 * @param {Response} response
 * @returns {Response} the response if it is OK, otherwise throws an error
 */
export function handleErrors(response: Response): Response {
	if (response && !response.ok) throw Error(`fetch() returned (${response.status}) ${response.statusText.quote()}`)
	return response
}
