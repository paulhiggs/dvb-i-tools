/**
 * test-fuzz.ts
 *
 *  DVB-I-tools
 *  Copyright (c) 2026, Paul Higgs
 *  BSD-2-Clause license, see LICENSE.txt file
 *
 * property-based tests (fuzzing, #276) of the code that reads what a client or a document gives, with
 * fast-check: each property is checked with many generated values, and a value that breaks it is reduced to a small one,
 * which the failure gives. The properties are that the code does not throw on any input, and what its result promises:
 * - the header of an image (readImageInfo()), from a retrieved image or an upload
 * - the encoding of a document (decodeXmlDocument()), before it is parsed
 * - the query of a registry request (parseRegistryQuery())
 * - the URL of a retrieval (checkFetchURL()), the addresses it connects to (lookupPermittedAddress(), #364), and the image
 *   variant added to a URL (withImageVariant())
 * - a value written to the log (forLog()) and a value put in a page (html)
 * - a language tag checked against the IANA Language Subtag Registry (checkTag(), #375)
 *
 * FUZZ_RUNS sets the number of values of each property (100 by default, as fast-check gives): a larger number, such as 100000,
 * searches further.
 *
 * It is kept in the validator's repository, not in the testsuite submodule with the other tests, as it reads none of the
 * testsuite's files, and so that it can be run without the submodule (npm run test-fuzz). The OpenSSF Scorecard also only
 * finds the fuzzing of a repository in its own files (#276). The testsuite's runner (test-runner.ts) runs it with the others
 */
import { test, describe } from "node:test"
import assert from "node:assert/strict"
import * as fc from "fast-check"

import { readImageInfo } from "dvb-i-validator/internal/image_format.ts"
import { decodeXmlDocument } from "dvb-i-validator/internal/document_encoding.ts"
import { parseRegistryQuery, REGISTRY_QUERY_PARAMETERS } from "dvb-i-common/internal/slr_query.ts"
import { checkFetchURL, configureFetchPolicy, isPrivateHost, lookupPermittedAddress, resolveHostsWith } from "dvb-i-validator/internal/safe_fetch.ts"
import { IMAGE_VARIANT_PARAMETER, withImageVariant } from "dvb-i-validator/internal/image_variants.ts"
import { forLog } from "dvb-i-common/internal/utils.ts"
import { LoadLanguages } from "dvb-i-common"
import { html } from "../lib/HTML.ts"

const RUNS = Number(process.env.FUZZ_RUNS ?? 100)
const check = (property: Parameters<typeof fc.assert>[0]) => fc.assert(property, { numRuns: RUNS })

// bytes, and bytes that start as a file of a format starts, so that the reading of each format's header is reached
const SIGNATURES = [
	[0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], // PNG
	[0xff, 0xd8, 0xff], // JPEG
	[0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50], // WebP (RIFF....WEBP)
	[0x47, 0x49, 0x46, 0x38, 0x39, 0x61], // GIF89a
	[0x42, 0x4d], // BMP
	[...Buffer.from("<svg ")],
]
const imageBytes = fc.oneof(
	fc.uint8Array({ maxLength: 512 }),
	fc.tuple(fc.constantFrom(...SIGNATURES), fc.uint8Array({ maxLength: 512 })).map(([signature, rest]) => Uint8Array.from([...signature, ...rest]))
)

// bytes, and bytes of a document with a byte order mark or an encoding declaration, so that each way of choosing an encoding is reached
const BYTE_ORDER_MARKS = [[0xef, 0xbb, 0xbf], [0xfe, 0xff], [0xff, 0xfe], []]
const ENCODINGS = ["UTF-8", "utf-16", "UTF-16LE", "ISO-8859-1", "windows-1252", "Shift_JIS", "nonsense", ""]
const documentBytes = fc.oneof(
	fc.uint8Array({ maxLength: 512 }),
	fc
		.tuple(fc.constantFrom(...BYTE_ORDER_MARKS), fc.constantFrom(...ENCODINGS), fc.uint8Array({ maxLength: 256 }))
		.map(([bom, encoding, rest]) => Uint8Array.from([...bom, ...Buffer.from(`<?xml version="1.0" encoding="${encoding}"?>`), ...rest]))
)

describe("Fuzzing (property-based tests)", () => {
	test("the header of any bytes is read without an exception, as a known format with sensible dimensions", () =>
		check(
			fc.property(imageBytes, (bytes) => {
				const info = readImageInfo(Buffer.from(bytes))
				assert.ok(["png", "jpeg", "webp", "gif", "bmp", "svg", "unknown"].includes(info.format), info.format)
				for (const dimension of [info.width, info.height]) if (dimension !== undefined) assert.ok(Number.isInteger(dimension) && dimension >= 0, String(dimension))
			})
		))

	test("any bytes are decoded as a document without an exception, and without a byte order mark", () =>
		check(
			fc.property(documentBytes, (bytes) => {
				const decoded = decodeXmlDocument(bytes)
				assert.equal(typeof decoded.text, "string")
				assert.ok(!decoded.text.startsWith("\uFEFF"), "the byte order mark is not part of the text")
				assert.ok(decoded.encoding.length > 0)
			})
		))

	test("any query of a registry is parsed without an exception, and only a registry's parameters are kept", () =>
		check(
			fc.property(
				fc.array(fc.tuple(fc.oneof(fc.string(), fc.constantFrom(...REGISTRY_QUERY_PARAMETERS)), fc.oneof(fc.string(), fc.array(fc.string()), fc.anything())), { maxLength: 12 }),
				(entries) => {
					const parsed = parseRegistryQuery(entries)
					for (const name of Object.keys(parsed.values)) assert.ok((REGISTRY_QUERY_PARAMETERS as string[]).includes(name), name)
					for (const name of parsed.unknown) assert.ok(!(REGISTRY_QUERY_PARAMETERS as string[]).includes(name), name)
				}
			)
		))

	test("any URL is accepted or refused for retrieval without an exception, and only http(s) is accepted", () =>
		check(
			fc.property(fc.oneof(fc.string(), fc.webUrl(), fc.anything()), (url) => {
				const refused = checkFetchURL(url)
				assert.ok(refused === null || typeof refused == "string")
				if (refused === null) assert.match(String(url), /^https?:/i)
			})
		))

	test("the addresses of any host name are connected to only when none of them is private, unless private addresses are allowed", async () => {
		const address = fc.oneof(
			fc.ipV4().map((ip) => ({ address: ip, family: 4 })),
			fc.ipV6().map((ip) => ({ address: ip, family: 6 }))
		)
		try {
			await fc.assert(
				fc.asyncProperty(fc.array(address, { maxLength: 6 }), fc.boolean(), async (addresses, allowPrivate) => {
					configureFetchPolicy({ allowPrivateAddresses: allowPrivate })
					resolveHostsWith(async () => addresses)
					const { error, found } = await new Promise<{ error: NodeJS.ErrnoException | null; found: unknown }>((resolve) =>
						lookupPermittedAddress("host.test", { all: true }, (error, found) => resolve({ error, found }))
					)
					if (addresses.length == 0) assert.equal(error?.code, "ENOTFOUND")
					else if (!allowPrivate && addresses.some((a) => isPrivateHost(a.address))) assert.equal(error?.code, "EPRIVATEADDRESS")
					else assert.deepEqual([error, found], [null, addresses])
				}),
				{ numRuns: RUNS }
			)
		} finally {
			resolveHostsWith()
			configureFetchPolicy({ allowPrivateAddresses: false })
		}
	})

	test("an image variant is added to any URL once, before its fragment, and the rest of the URL is kept", () =>
		check(
			fc.property(fc.oneof(fc.webUrl({ withQueryParameters: true, withFragments: true }), fc.string()), fc.string({ minLength: 1 }), (url, variant) => {
				const result = withImageVariant(url, variant)
				if (url.includes(`${IMAGE_VARIANT_PARAMETER}=`)) return // a URL that has one already may be kept as it is
				const hash = url.indexOf("#")
				const base = hash < 0 ? url : url.slice(0, hash)
				assert.ok(result.startsWith(base), "the URL before its fragment is kept")
				if (hash >= 0) assert.ok(result.endsWith(url.slice(hash)), "the fragment is kept, at the end")
				assert.ok(result.includes(`${IMAGE_VARIANT_PARAMETER}=${encodeURIComponent(variant)}`), "the variant is added, encoded")
			})
		))

	test("any value is written to the log on one line, without control characters", () =>
		check(
			fc.property(fc.oneof(fc.string({ unit: "binary" }), fc.anything()), (value) => {
				const logged = forLog(value)
				assert.doesNotMatch(logged, /[\r\n]/)
				assert.doesNotMatch(logged, /\p{Cc}/u)
			})
		))

	test("any value put in a page is escaped, so that it cannot add markup", () =>
		check(
			fc.property(fc.string({ unit: "binary" }), (value) => {
				const markup = String(html`<td>${value}</td>`)
				assert.doesNotMatch(markup.slice("<td>".length, -"</td>".length), /[<>"'`]/)
			})
		))

	test("any language tag is checked without an exception, and a valid tag is well formed and has no subtag that is not registered", () => {
		const languages = LoadLanguages({ useURLs: false, async: false, verbose: false })
		// tags made of subtags of the right lengths, which reach the lookups, as well as any string
		const subtag = fc.stringMatching(/^[a-zA-Z0-9]{1,8}$/)
		const tag = fc.oneof(
			fc.string({ unit: "binary" }),
			fc.array(subtag, { minLength: 1, maxLength: 8 }).map((parts) => parts.join("-"))
		)
		check(
			fc.property(tag, (value) => {
				const result = languages.checkTag(value)
				if (result.valid) assert.equal(result.wellFormed, true)
				if (result.valid) assert.ok(!result.findings.some((f) => f.kind == "unregistered" || f.kind == "repeated"))
				if (!result.wellFormed) assert.deepEqual(result.findings, [])
				// the case of a tag does not change the result (RFC 5646 clause 2.1.1): of a tag of ASCII, as the case of another
				// character can change its length (ß, SS)
				if ([...value].every((c) => c.charCodeAt(0) < 0x80)) assert.equal(languages.checkTag(value.toUpperCase()).valid, result.valid)
			})
		)
	})
})
