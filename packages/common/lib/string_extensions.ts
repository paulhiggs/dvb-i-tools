/**
 * string_extensions.ts
 *
 *  DVB-I-tools
 *  Copyright (c) 2026, Paul Higgs
 *  BSD-2-Clause license, see LICENSE.txt file
 *
 * Context specific things to do with strings
 */

// the methods this module adds to String, declared here so that the declarations published with the module carry them
declare global {
	interface String {
		quote(): string
		elementize(): string
		HTMLize(): string
		attribute(elemName?: string): string
	}
}

/**
 * encapsulate the specified string in quotes
 *
 * @returns {string} the string encapsulated in quotes
 */
String.prototype.quote = function (): string {
	return `"${this}"`
}

/**
 * convert characters in the string to HTML entities
 */
const ESCAPES: Record<string, string> = {
	"&": "&amp;",
	"<": "&lt;",
	">": "&gt;",
	'"': "&quot;",
	"'": "&#x27;",
	"`": "&#x60;",
	"=": "&#x3D;",
	"-": "&#8209;",
}
const escapeChar = (chr: string): string => ESCAPES[chr]
const BAD_CHARS = /[&<>"'`=-]/g
String.prototype.HTMLize = function (): string {
	return this.replace(BAD_CHARS, escapeChar)
}

/**
 * express the name of at atribute in the form of element@attribute
 *
 * @param {string} elemName  the name of the element (optional)
 * @returns {string} the attribute expressed in the form of element@attribute
 */
String.prototype.attribute = function (elemName: string = ""): string {
	return `${elemName}@${this}`
}

/**
 * express the name of an element in the form of <element>
 *
 * @returns {string} the element expressed in the form of <element>
 */
String.prototype.elementize = function (): string {
	return `<${this}>`
}

export {}
