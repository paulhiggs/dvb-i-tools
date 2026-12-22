/**
 * document_encoding.mts
 *
 *  DVB-I-tools
 *  Copyright (c) 2026, Paul Higgs
 *  BSD-2-Clause license, see LICENSE.txt file
 *
 * The characters of an XML document from its bytes (issue #294). XML 1.0 (Fifth Edition) clause 4.3.3 gives the encoding: the
 * byte order mark, else the encoding declaration, else UTF-8. Bytes that are not valid in that encoding are a fatal error (clause
 * 4.3.3: "It is a fatal error ... for an entity including an encoding declaration to be presented to the XML processor in an
 * encoding other than that named in the declaration, or for an entity which begins with neither a Byte Order Mark nor an encoding
 * declaration to use an encoding other than UTF-8"). A177 states no encoding of its own: its examples declare UTF-8.
 *
 * The encodings are those of the WHATWG Encoding Standard (TextDecoder), which reads ISO-8859-1 as windows-1252. The charset of
 * a Content-Type is not used.
 */

// the encoding each byte order mark gives
const BYTE_ORDER_MARKS: readonly { bytes: readonly number[]; encoding: string }[] = [
	{ bytes: [0xef, 0xbb, 0xbf], encoding: "utf-8" },
	{ bytes: [0xff, 0xfe], encoding: "utf-16le" },
	{ bytes: [0xfe, 0xff], encoding: "utf-16be" },
]

// the encoding declaration of the XML declaration (XML 1.0 clause 4.3.3, EncName)
const ENCODING_DECLARATION = /^\uFEFF?<\?xml\s[^>]*?\bencoding\s*=\s*(["'])([A-Za-z][A-Za-z0-9._-]*)\1/

// the names of US-ASCII, which TextDecoder reads as windows-1252, so its bytes are checked here
const US_ASCII = ["us-ascii", "ascii", "iso646-us", "ansi_x3.4-1968"]

export type EncodingProblem =
	| { kind: "invalid"; encoding: string; line: number } // a byte is not valid in the encoding of the document
	| { kind: "unsupported"; encoding: string } // the encoding declared is not one that can be read
	| { kind: "conflict"; bom: string; declared: string } // the byte order mark and the encoding declaration differ

export type DecodedDocument = {
	text: string // the characters of the document, without a byte order mark
	encoding: string // the encoding it was read in
	problem?: EncodingProblem
}

/**
 * the encoding a name gives, or undefined when it is not one that can be read
 * @param {string} name  the name of an encoding (UTF-8, ISO-8859-1...)
 * @returns {string | undefined}  the canonical name of the encoding
 */
function encodingOf(name: string): string | undefined {
	try {
		return new TextDecoder(name).encoding
	} catch {
		// TextDecoder throws a RangeError for a name it does not know
		return undefined
	}
}

/**
 * the line of the first character that could not be decoded
 * @param {string} text  the characters decoded, with U+FFFD for each sequence that is not valid
 * @returns {number}  its line, from 1
 */
function lineOfReplacement(text: string): number {
	const at = text.indexOf("\uFFFD")
	let line = 1
	for (let i = text.indexOf("\n"); i != -1 && i < at; i = text.indexOf("\n", i + 1)) line++
	return line
}

/**
 * the characters of an XML document, in the encoding that XML 1.0 clause 4.3.3 gives it
 * @param {Uint8Array} bytes  the document
 * @returns {DecodedDocument}  its characters, and any problem with its encoding. The characters are given in any case: a
 *                             sequence of bytes that is not valid is U+FFFD
 */
export function decodeXmlDocument(bytes: Uint8Array): DecodedDocument {
	const bom = BYTE_ORDER_MARKS.find((b) => b.bytes.every((byte, i) => bytes[i] == byte))?.encoding
	// the XML declaration is in ASCII characters, which windows-1252 reads as they are in any encoding that is not UTF-16
	const head = new TextDecoder(bom ?? "windows-1252").decode(bytes.subarray(0, 1024))
	const declared = ENCODING_DECLARATION.exec(head)?.[2]

	let encoding = bom ?? "utf-8",
		problem: EncodingProblem | undefined = undefined
	if (declared) {
		const named = encodingOf(declared)
		if (!named) problem = { kind: "unsupported", encoding: declared }
		else if (bom && !(named == bom || (bom.startsWith("utf-16") && named.startsWith("utf-16")))) problem = { kind: "conflict", bom, declared }
		else if (!bom) encoding = named
	}

	try {
		const text = new TextDecoder(encoding, { fatal: true }).decode(bytes)
		if (!problem && declared && US_ASCII.includes(declared.toLowerCase())) {
			const at = bytes.findIndex((b) => b > 0x7f)
			if (at != -1) return { text, encoding, problem: { kind: "invalid", encoding: declared, line: bytes.subarray(0, at).filter((b) => b == 0x0a).length + 1 } }
		}
		return { text, encoding, ...(problem ? { problem } : {}) }
	} catch {
		// a byte that is not valid in the encoding
		const text = new TextDecoder(encoding).decode(bytes)
		return { text, encoding, problem: problem ?? { kind: "invalid", encoding: declared ?? encoding.toUpperCase(), line: lineOfReplacement(text) } }
	}
}

/**
 * the characters of a document with the name of its encoding declaration replaced by UTF-8, for the XML parser: a string
 * is already characters, which the parser is given in UTF-8, and it would otherwise read them again in the encoding declared
 * @param {string} text  the characters of a document
 * @returns {string}  the same characters, with UTF-8 in any encoding declaration
 */
export const withUtf8Declaration = (text: string): string =>
	text.replace(/^(\uFEFF?<\?xml\s[^>]*?\bencoding\s*=\s*)(["'])[A-Za-z][A-Za-z0-9._-]*\2/, (_match, before: string, quote: string) => `${before}${quote}UTF-8${quote}`)
