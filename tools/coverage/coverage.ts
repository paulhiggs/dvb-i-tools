/**
 * coverage.ts
 *
 *  DVB-I-tools
 *  Copyright (c) 2026, Paul Higgs
 *  BSD-2-Clause license, see LICENSE.txt file
 *
 * Generates COVERAGE.md (#242): the clauses of A177r8 and of the specifications it refers to, and the findings of the
 * validator that cite them, with the codes that cite no specification and the findings that the testsuite does not raise.
 *
 *   node tools/coverage/coverage.ts --a177 <A177r8 draft .docx> [--raised <folder>]
 *
 * The A177 draft is not in the repository. The findings come from two sources: every addError() call in lib/, and the
 * findings raised when each test file of the testsuite runs with the collect.ts preload. With --raised, the JSON files
 * of an earlier run in that folder (raised-<test>.json) are used and the tests are not run again.
 */
import { spawnSync } from "node:child_process"
import { mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { basename, dirname, join, posix, resolve } from "node:path"
import { parseArgs } from "node:util"
import { inflateRawSync } from "node:zlib"
import { pathToFileURL } from "node:url"

import { XmlDocument, type XmlAttribute, type XmlElement } from "libxml2-wasm"

const REPO = join(import.meta.dirname, "..", "..")
const OUT = join(REPO, "COVERAGE.md")
const TEST_FILES = ["documents", "app", "expressions", "lookups", "languages", "revisions", "traversal", "images", "signatures", "query", "limits"]

const TYPES: Record<string, string> = {
	"(E)": "error",
	"(W)": "warning",
	"(I)": "information",
	"(F)": "fatal",
	"(A)": "application",
	"(D)": "debug",
	ERROR: "error",
	WARNING: "warning",
	INFORMATION: "information",
	FATAL: "fatal",
	APPLICATION: "application",
	DEBUG: "debug",
}
const typeName = (t: string) => TYPES[t] ?? t.toLowerCase()
const DOC_TYPES = new Set(["error", "warning", "information", "fatal"])

const { values: args } = parseArgs({ options: { a177: { type: "string" }, raised: { type: "string" } } })
if (!args.a177) {
	console.error("usage: node tools/coverage/coverage.ts --a177 <A177r8 draft .docx> [--raised <folder>]")
	process.exit(1)
}

// ---------------------------------------------------------------- the text of the A177 draft
/** the content of one file of a zip archive (a .docx) */
function unzip(zip: Buffer, name: string): string {
	const eocd = zip.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]))
	if (eocd == -1) throw new Error("not a zip file")
	let p = zip.readUInt32LE(eocd + 16)
	for (let i = zip.readUInt16LE(eocd + 10); i > 0; i--) {
		const method = zip.readUInt16LE(p + 10),
			size = zip.readUInt32LE(p + 20),
			nameLen = zip.readUInt16LE(p + 28),
			extraLen = zip.readUInt16LE(p + 30),
			commentLen = zip.readUInt16LE(p + 32),
			local = zip.readUInt32LE(p + 42)
		if (zip.toString("utf8", p + 46, p + 46 + nameLen) == name) {
			const start = local + 30 + zip.readUInt16LE(local + 26) + zip.readUInt16LE(local + 28)
			const data = zip.subarray(start, start + size)
			return (method == 0 ? data : inflateRawSync(data)).toString("utf8")
		}
		p += 46 + nameLen + extraLen + commentLen
	}
	throw new Error(`${name} is not in the archive`)
}

const W = { w: "http://schemas.openxmlformats.org/wordprocessingml/2006/main" }
const NOT_DELETED = "not(ancestor::w:del) and not(ancestor::w:moveFrom)"

/** the paragraphs of the document, with each heading marked "## <text>" and each annex heading "## ANNEX\t<text>" */
function docxLines(file: string): string[] {
	const zip = readFileSync(file)
	const styleNames = new Map<string, string>()
	{
		using styles = XmlDocument.fromString(unzip(zip, "word/styles.xml"))
		for (const s of styles.find("//w:style", W) as XmlElement[]) {
			const id = (s.get("@w:styleId", W) as XmlAttribute | null)?.value
			const name = (s.get("w:name/@w:val", W) as XmlAttribute | null)?.value
			if (id) styleNames.set(id, name ?? "")
		}
	}
	using doc = XmlDocument.fromString(unzip(zip, "word/document.xml"))
	const lines: string[] = []
	for (const p of doc.find(`//w:p[${NOT_DELETED}]`, W) as XmlElement[]) {
		const styleId = (p.get("w:pPr/w:pStyle/@w:val", W) as XmlAttribute | null)?.value
		const style = (styleId ? (styleNames.get(styleId) ?? "") : "").toLowerCase()
		const text = (p.find(`.//*[(self::w:t or (self::w:tab and not(ancestor::w:pPr))) and ${NOT_DELETED}]`, W) as XmlElement[])
			.map((n) => (n.name == "tab" ? "\t" : n.content))
			.join("")
		const level = style.match(/^heading (\d)$/)
		if (style == "heading 9" || (style.startsWith("heading") && /^annex/i.test(text.trim()))) lines.push(`## ANNEX\t${text}`)
		else if (level) lines.push(`## ${text}`)
		else lines.push(text)
	}
	return lines
}

type Clause = { id: string; title: string; shall: number; should: number; tables: string[]; schema: boolean; void: boolean }

const lines = docxLines(args.a177)
const start = lines.findIndex((l) => l.startsWith("## 1\tScope"))
if (start == -1) throw new Error(`${args.a177} has no heading "1 Scope"`)

const heads: { line: number; id: string; title: string }[] = []
lines.forEach((l, i) => {
	if (i < start || !l.startsWith("## ")) return
	if (l.startsWith("## ANNEX\t")) {
		const m = l
			.slice(9)
			.trim()
			.match(/^Annex ([A-Z])\s*\(([^)]*)\)\s*:\s*(.*)/)
		if (m) heads.push({ line: i, id: `Annex ${m[1]}`, title: `${m[3].trim()} (${m[2]})` })
		return
	}
	const cols = l.slice(3).split("\t")
	if (cols.length >= 2) heads.push({ line: i, id: cols[0].trim().replace(/\.$/, ""), title: cols.slice(1).join(" ").trim() })
})

/** the specifications of the references clauses: [n] -> name */
const refs = new Map<string, string>()
for (const l of lines) {
	const m = l.match(/^\[(i?\.?\d+)\]\t([^:"]+?)(?::|\s\(|$)/)
	if (!m || refs.has(m[1])) continue
	const name = m[2]
		.trim()
		.replace(/[,.]+$/, "")
		.replace(/[®™]/g, "")
		.replace(/^DVB Bluebook /, "")
		.replace(/^CI Plus specification.*/i, "CI Plus specification")
		.replace(/^W3C Recommendation$/, "W3C")
	if (name.toLowerCase() != "void") refs.set(m[1], name)
}

const ID = String.raw`[0-9A-Z][0-9a-z]*(?:\.[0-9a-z]+)*`
const clauses: Clause[] = []
const tableClause = new Map<string, string>()
/** "<spec>|<clause>" -> the A177 clauses that refer to it */
const extRefs = new Map<string, Set<string>>()
const addTo = <K, V>(m: Map<K, Set<V>>, k: K, v: V) => (m.get(k) ?? m.set(k, new Set()).get(k)!).add(v)
const sk = (spec: string, clause: string) => `${spec}|${clause}`

heads.forEach((h, k) => {
	const body = lines.slice(h.line + 1, k + 1 < heads.length ? heads[k + 1].line : lines.length)
	const text = body.join("\n")
	const tables: string[] = []
	for (const l of body) {
		const m = l.match(/^\s*Table (\d+[a-z]?|[A-Z]\.\d+[a-z]?):\s*(.*)/)
		if (m) {
			tables.push(m[1])
			tableClause.set(m[1], h.id)
		}
	}
	clauses.push({
		id: h.id,
		title: h.title,
		shall: (text.match(/\bshall\b/g) ?? []).length,
		should: (text.match(/\bshould\b/g) ?? []).length,
		tables,
		schema: /<(xs:)?complexType|<(xs:)?simpleType|<(xs:)?element name=/.test(text) || body.some((l) => l.startsWith("Table ") && /fields$/.test(l)),
		void: h.title.toLowerCase().startsWith("void"),
	})
	// references to other specifications: "clause(s) X (and Y) of <spec> [n]", or "<spec> [n]"
	const re = new RegExp(String.raw`((?:clauses?|tables?|annex|section)\s+${ID}(?:\s*(?:,|and|to|or)\s*(?:clauses?\s+)?${ID})*)\s+(?:of|in)\s+[^\[\]\n]{2,80}?\[(\d+)\]`, "g")
	for (const m of text.matchAll(re)) {
		const spec = refs.get(m[2])
		if (!spec) continue
		const kind = m[1].match(/^(clause|table|annex|section)/)![1]
		for (const c of m[1].replace(/^(clauses?|tables?|annex|section)\s+/, "").match(new RegExp(ID, "g")) ?? []) {
			if (["and", "to", "or"].includes(c)) continue
			addTo(extRefs, sk(spec, kind == "clause" || kind == "section" ? c : `${kind} ${c}`), h.id)
		}
	}
	for (const m of new Set([...text.matchAll(/\[(\d+)\]/g)].map((x) => x[1]))) if (refs.has(m)) addTo(extRefs, sk(refs.get(m)!, ""), h.id)
})
const clauseIds = new Set(clauses.map((c) => c.id))

// ---------------------------------------------------------------- the findings raised by the testsuite
let raisedDir = args.raised
if (!raisedDir) {
	raisedDir = mkdtempSync(join(tmpdir(), "dvbi-coverage-"))
	const preload = pathToFileURL(join(import.meta.dirname, "collect.ts")).href
	for (const t of TEST_FILES) {
		console.log(`running testsuite/test-${t}.ts`)
		const run = spawnSync(process.execPath, ["--conditions=source", "--import", preload, `testsuite/test-${t}.ts`], {
			cwd: REPO,
			stdio: "ignore",
			env: { ...process.env, COVERAGE_OUT: join(raisedDir, `raised-${t}.json`) },
		})
		if (run.status != 0) console.warn(`  testsuite/test-${t}.ts did not pass (exit ${run.status}): the coverage is of the tests that ran`)
	}
	console.log(`the findings raised are in ${raisedDir}`)
}

type Raised = { code: string; type: string; clauses: Set<string>; sites: Set<string>; count: number; message: string }
const raised = new Map<string, Raised>() // "<code>|<type>"
for (const f of readdirSync(raisedDir).filter((f) => /^raised-.*\.json$/.test(f))) {
	for (const r of JSON.parse(readFileSync(join(raisedDir, f), "utf8"))) {
		const type = typeName(r.type),
			k = `${r.code}|${type}`
		const x = raised.get(k) ?? raised.set(k, { code: r.code, type, clauses: new Set(), sites: new Set(), count: 0, message: r.message }).get(k)!
		for (const c of r.clauses) x.clauses.add(c)
		for (const s of r.sites) x.sites.add(s.replace(/\\/g, "/"))
		x.count += r.count
	}
}

// ---------------------------------------------------------------- the addError() calls in the code
const sources = new Map<string, string[]>()
const source = (file: string) => sources.get(file) ?? sources.set(file, readFileSync(join(REPO, file), "utf8").split("\n")).get(file)!

/** the clause expression of the addError() call at file:line */
function clauseExpr(file: string, line: number): string {
	const L = source(file)
	let depth = 0
	for (let k = line - 1; k < Math.min(line + 40, L.length); k++) {
		const t = L[k]
		const m = t.match(/\bclause:\s*(.+?),?\s*$/)
		if (m && (k > line - 1 || t.includes("addError"))) return m[1].replace(/,$/, "").trim()
		if (/\bclause(,|\s*\})/.test(t) && !t.includes("clause:")) {
			// a parameter with a default, such as clause: string = "A177r8 clause 6.10.5" (#273): the nearest above the call
			for (let p = line - 1; p >= Math.max(0, line - 400); p--) {
				const d = L[p].match(/\bclause:\s*string\s*=\s*("[^"]*")/)
				if (d) return d[1]
				if (/^\t(?:\/\*\s*private\s*\*\/\s*)?#?\w+\(|^(?:export\s+)?function\s/.test(L[p]) && !/clause/.test(L[p])) break
			}
			return "(given by the caller)"
		}
		depth += (t.match(/\(/g) ?? []).length - (t.match(/\)/g) ?? []).length
		if (k > line - 1 && depth <= 0) break
	}
	return ""
}

/**
 * the references written as string literals in the clause expression of the addError() call at file:line, or in the
 * constant that the expression names (its nearest declaration above the call). The parts of a template literal that
 * are set at run time are left out.
 */
function literalRefs(file: string, line: number, expr: string): string[] {
	let e = expr
	// a clause chosen by a function of the same file, such as responseClause(requestType): the literals of its body and of the
	// constant tables it reads (#242)
	const call = e.match(/^([A-Za-z_]\w*)\(/)
	if (call) e = functionLiterals(file, call[1])
	const named = e.match(/^[A-Za-z_]\w*$/)
	if (named) {
		const declaration = new RegExp(String.raw`\b(?:const|let|var)\s+${named[0]}\s*=|^\s*,?\s*${named[0]}\s*=\s*[^=]`)
		const L = source(file)
		let k = line - 1
		while (k >= 0 && !declaration.test(L[k])) k--
		e = k >= 0 ? L[k].slice(L[k].search(new RegExp(String.raw`\b${named[0]}\s*=`))) : ""
	}
	return [...e.matchAll(/"([^"]*)"|`([^`]*)`/g)].map((m) => (m[1] ?? m[2].replace(/\$\{[^}]*\}/g, "…")).trim()).filter((s) => SPEC.test(s))
}

/** the text of the declaration of a function or of a constant table of a file, from its name to its closing brace */
function declarationText(file: string, name: string): string {
	const L = source(file)
	const start = L.findIndex((t) => new RegExp(String.raw`^\s*(?:export\s+)?(?:const|function)\s+${name}\b`).test(t))
	if (start < 0) return ""
	if (!/[{[]\s*$/.test(L[start])) return L[start]
	let end = start + 1
	while (end < L.length && !/^[}\]]/.test(L[end])) end++
	return L.slice(start, end + 1).join("\n")
}

/**
 * the file that declares a name used in a file: the file itself, or the module of lib/ it imports the name from, such as
 * responseClause() of request_checks.ts (#328)
 */
function declaringFile(file: string, name: string): string {
	if (declarationText(file, name)) return file
	const text = source(file).join("\n")
	for (const m of text.matchAll(/import\s*(?:type\s*)?\{([^}]*)\}\s*from\s*"((?:\.{1,2}|dvb-i-[a-z]+\/internal)\/[^"]+\.ts)"/g))
		if (m[1].split(",").some((n) => n.replace(/^\s*type\s+/, "").trim() == name)) {
			// a module of another package, imported by its name (dvb-i-common/internal/utils.ts), is in packages/<name>/lib/ (#313)
			const named = m[2].match(/^dvb-i-([a-z]+)\/internal\/(.+)$/)
			return named ? `packages/${named[1]}/lib/${named[2]}` : posix.join(posix.dirname(file), m[2])
		}
	return file
}

/** the string literals of a function of a file (or of the module it imports it from), and of the constant tables (UPPER_CASE names) that it reads */
function functionLiterals(file: string, name: string): string {
	const home = declaringFile(file, name)
	const body = declarationText(home, name)
	const tables = [...new Set([...body.matchAll(/\b([A-Z][A-Z0-9_]{2,})\b/g)].map((m) => m[1]))].map((t) => declarationText(home, t))
	return [body, ...tables].join("\n")
}

type Static = { site: string; file: string; line: number; code: string; type: string; clause: string; msg: string }
const statics: Static[] = []
const libFiles = ["packages/common/lib", "packages/validator/lib", "packages/slepr/lib", "lib", "lib/routes"].flatMap((d) =>
	readdirSync(join(REPO, d))
		.filter((f) => f.endsWith(".ts") && !f.endsWith(".d.ts"))
		.sort()
		.map((f) => `${d}/${f}`)
)
for (const file of libFiles) {
	const s = source(file).join("\n")
	for (const m of s.matchAll(/addError\(\s*\{/g)) {
		let i = m.index + m[0].length,
			depth = 1
		while (depth && i < s.length) {
			if (s[i] == "{") depth++
			else if (s[i] == "}") depth--
			i++
		}
		const body = s.slice(m.index + m[0].length, i - 1)
		const line = s.slice(0, m.index).split("\n").length
		const code = body.match(/\bcode:\s*([^,\n]+)/)?.[1].trim() ?? "(code given by the caller)"
		if (source(file)[line - 1].trimStart().startsWith("//") || code.startsWith("code:")) continue
		statics.push({
			site: `${file}:${line}`,
			file,
			line,
			code: code.replace(/^["`]|["`]$/g, ""),
			type: typeName(body.match(/\btype:\s*([A-Z_]+)/)?.[1] ?? "ERROR"),
			clause: /\bclause(:|,|\s*\})/.test(body) ? clauseExpr(file, line) : "",
			msg: (body.match(/\bmessage:\s*([^\n]+)/)?.[1] ?? "").slice(0, 200).trim().replace(/,$/, ""),
		})
	}
}

const siteCodes = new Map<string, Set<string>>() // site -> "<code>|<type>"
for (const [k, r] of raised) for (const s of r.sites) addTo(siteCodes, s, k)

// ---------------------------------------------------------------- the references in a clause
const SPEC = /(A177(?:r\d+)?(?:bis)?|A179r\d+|A184|ETSI (?:TS|EN) \d{3} \d{3}(?:-\d+)*|CTA-\d+(?:-[A-Z])?|IETF (?:BCP|RFC) \d+|ISO\/IEC [\d-]+|SVTA|DVB Bugzilla \d+)/

/** [specification, clause] for each reference in a clause string */
function parseRefs(s: string): [string, string][] {
	const out: [string, string][] = []
	const parts = [...s.matchAll(new RegExp(SPEC, "g"))]
	parts.forEach((p, n) => {
		const spec = p[1]
		const seg = s.slice(p.index + spec.length, n + 1 < parts.length ? parts[n + 1].index : s.length)
		const name = spec.startsWith("A177") ? "A177" : spec
		let found = false
		for (const m of seg.matchAll(new RegExp(String.raw`(clauses?|annex|table|section|item)\s+(${ID}(?:\s*,\s*\d+(?:\.\d+)+)*)`, "gi"))) {
			const kind = m[1].toLowerCase().replace(/s$/, "")
			for (const c of m[2].split(/\s*,\s*/)) {
				if (kind == "item") continue
				if (name == "A177" && kind == "table") out.push([name, tableClause.get(c) ?? `table ${c}`])
				else if (name == "A177" && kind == "annex") out.push([name, c.includes(".") ? c : `Annex ${c}`])
				else out.push([name, kind == "clause" || kind == "section" ? c : `${kind} ${c}`])
				found = true
			}
		}
		if (!found) out.push([name, ""])
	})
	return out
}

// perCode: the references of each code. Codes raised at one place with clauses given by their callers (such as AllowedValue())
// each cite only their own (#242)
type Finding = { codes: string[]; type: string; refs: string[]; perCode: Map<string, Set<string>>; expr: string; site: string; raised: boolean; msg: string }
const findings: Finding[] = []
for (const st of statics) {
	const keys = [...(siteCodes.get(st.site) ?? [])].sort()
	const refsOf = new Set<string>()
	const literals = st.clause && !st.clause.startsWith("(") ? literalRefs(st.file, st.line, st.clause) : []
	const perCode = new Map<string, Set<string>>()
	for (const k of keys) {
		const own = perCode.get(k.split("|")[0]) ?? perCode.set(k.split("|")[0], new Set()).get(k.split("|")[0])!
		for (const c of [...raised.get(k)!.clauses, ...literals]) own.add(c)
	}
	if (!keys.length) perCode.set(st.code, new Set(literals))
	for (const set of perCode.values()) for (const c of set) refsOf.add(c)
	findings.push({
		codes: keys.length ? keys.map((k) => k.split("|")[0]) : [st.code],
		type: st.type,
		refs: [...refsOf].sort(),
		perCode,
		expr: st.clause,
		site: st.site,
		raised: keys.length > 0,
		msg: st.msg,
	})
}
const knownSites = new Set(statics.map((s) => s.site))
for (const r of raised.values()) {
	// raised from a place that the scan does not have, such as a helper that builds the finding
	if ([...r.sites].some((s) => knownSites.has(s))) continue
	// a finding made up by a test (testsuite/test-app.ts), which the validator does not report
	if (![...r.sites].some((s) => s.startsWith("lib/") || s.startsWith("packages/"))) continue
	findings.push({
		codes: [r.code],
		type: r.type,
		refs: [...r.clauses].sort(),
		perCode: new Map([[r.code, new Set(r.clauses)]]),
		expr: "",
		site: [...r.sites].sort()[0] ?? "",
		raised: true,
		msg: r.message,
	})
}

const cited = new Map<string, Set<string>>() // "<spec>|<clause>" -> codes
for (const f of findings) for (const [code, set] of f.perCode) for (const s of set) for (const [spec, c] of parseRefs(s)) addTo(cited, sk(spec, c), code)

// ---------------------------------------------------------------- output
const natural = (s: string) => s.replace(/\d+/g, (d) => d.padStart(6, "0"))
const byNatural = (a: string, b: string) => (natural(a) < natural(b) ? -1 : natural(a) > natural(b) ? 1 : 0)
const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/\|/g, "\\|").replace(/\n/g, " ")
const codeEsc = (s: string) => "`" + s.replace(/`/g, "") + "`"
function link(site: string) {
	if (!site) return ""
	const i = site.lastIndexOf(":"),
		file = site.slice(0, i),
		line = site.slice(i + 1)
	return `[${basename(file)}:${line}](${file}#L${line})`
}
function codesCell(codes: Iterable<string>, limit = 12) {
	const c = [...new Set(codes)].sort(byNatural)
	const shown = c.slice(0, limit).map(codeEsc).join(", ")
	return c.length > limit ? `${shown} and ${c.length - limit} more` : shown
}
type MarketReference = { id?: string; title?: string; url?: string }
type Market = { id: string; name?: string; references?: MarketReference[]; findings?: Record<string, { reference?: string; clause?: string; page?: number | string }> }
const markets: Market[] = JSON.parse(readFileSync(join(REPO, "packages", "validator", "markets.json"), "utf8"))
const refLink = (r: MarketReference) => (r.url ? `[${r.title ?? ""}](${r.url})` : (r.title ?? ""))
// the markets whose findings describe a code, with a clause of their own profile (#242)
const marketsOf = new Map<string, string[]>()
for (const mk of markets) for (const code of Object.keys(mk.findings ?? {})) marketsOf.set(code, [...(marketsOf.get(code) ?? []), mk.id])
const marketCited = (f: Finding) => f.codes.every((c) => marketsOf.has(c))
const marketCell = (f: Finding) => `the profile of ${[...new Set(f.codes.flatMap((c) => marketsOf.get(c)!))].sort().join(" and ")} ([Market findings](#market-findings))`
const refCell = (f: Finding) => (f.refs.length ? f.refs.map(esc).join("<br>") : f.expr ? `set at run time: \`${esc(f.expr)}\`` : marketCited(f) ? marketCell(f) : "")
const findingCodes = (f: Finding) => (f.raised ? codesCell(f.codes, 8) : codeEsc(f.codes[0]))
const fkey = (a: Finding, b: Finding) => byNatural(a.codes[0].replace("${", "~"), b.codes[0].replace("${", "~"))
const shortMsg = (f: Finding) => esc(f.msg.replace(/\s+/g, " ").slice(0, 110))

const out: string[] = []
const w = (s = "") => out.push(s)

w("# Coverage of A177 and related specifications")
w()
w(
	"This document maps the clauses of DVB Bluebook A177r8 (ETSI TS 103 770), and the clauses of other specifications that it refers to, to the findings that the validator reports. It also lists the codes that cite no specification. Use it to find requirements that are not checked yet, and findings that need a reference ([#239](https://github.com/paulhiggs/dvb-i-tools/issues/239), [#242](https://github.com/paulhiggs/dvb-i-tools/issues/242))."
)
w()
w("The **Notes** columns are left empty, for the results of a manual investigation.")
w()
w("## How it was made")
w()
w(
	`Generated on ${new Date().toISOString().slice(0, 10)} by \`npm run coverage\` ([tools/coverage/coverage.ts](tools/coverage/coverage.ts)), from the code of this repository and these specifications:`
)
w()
// the drafts of A177 have the same file name, so the folder of the draft (e.g. TM-I0380r27_A177r8bis) names its revision
const draftFolder = basename(dirname(resolve(args.a177)))
const draftName = /^TM-/i.test(draftFolder) ? `${draftFolder}/${basename(args.a177)}` : basename(args.a177)
w(`- **A177r8:** the draft \`${draftName}\`. Clause numbers are those of A177r8; a finding that cites an earlier revision is listed under the clause of the same number.`)
w("- **ETSI TS 102 822-3-1 (TV-Anytime):** the v1.15.1 draft (TM-I0480r1).")
w("- **ETSI TS 102 796 (HbbTV):** v1.8.1, the HbbTV 2.0.5 draft of 2026-02-25.")
w("- **A179r2 (DVB-HB):** July 2023.")
w("- **CTA-5004:** CMCD version 1.")
w("- **CTA-5004-B:** CMCD version 2.")
w()
w("The findings come from two sources:")
w()
w(
	"- **Run time:** every test file of the testsuite was run with `ErrorList.addError()` wrapped, to record each finding raised: its code, type and clause, and the `addError()` call it came from. This gives the actual codes of the calls that build their code from a prefix, such as `` `${errCode}-21` ``. The test documents that expect each code are listed in the testsuite's [TESTS.md](https://github.com/paulhiggs/dvb-i-tools.testsuite/blob/main/TESTS.md#codes)."
)
w(
	"- **The code:** every `errs.addError()` call in `lib/`, and the references written in its clause expression (or in the constant that the expression names). A call that the testsuite never reaches is shown with the code as it is written, and listed in [Findings that the testsuite does not raise](#findings-that-the-testsuite-does-not-raise)."
)
w()
w("The line numbers are those of the code when the document was generated.")
w()
w("Three limits apply:")
w()
w(
	"- A requirement can be checked without being cited. XSD validation and the element tables (`dvbiEC`, `dvbiEA`, `tvaEC`, `tvaEA`) check the structure that the schema and the field tables give, and their findings cite no clause. The **Schema** column marks the clauses that define a schema type or a fields table."
)
w(
	"- A finding of a market cites the market's own profile (`markets.json`), not A177. These findings are listed in [Market findings](#market-findings), and a code that the findings of a market describe is not listed as citing no specification."
)
w("- The shall and should counts are of the words in the clause's own text, its tables and notes included, and not of its subclauses.")
w()

const requirement = (c: Clause) => (c.shall || c.should) && !c.void
const docFindings = findings.filter((f) => DOC_TYPES.has(f.type))
const noRef = docFindings.filter((f) => !f.refs.length && !f.expr && !marketCited(f))
const notRaised = docFindings.filter((f) => !f.raised)
w("## Summary")
w()
w("| | Count |")
w("|---|---|")
w(`| A177r8 clauses | ${clauses.length} |`)
w(`| A177r8 clauses with a shall or should statement | ${clauses.filter(requirement).length} |`)
w(`| A177r8 clauses that a finding cites | ${clauses.filter((c) => cited.has(sk("A177", c.id))).length} |`)
w(`| A177r8 clauses with a shall or should statement that no finding cites | ${clauses.filter((c) => requirement(c) && !cited.has(sk("A177", c.id))).length} |`)
w(`| Places in the code that report a finding about a document (\`addError()\` calls) | ${docFindings.length} |`)
w(`| Of these, places that cite no specification | ${noRef.length} |`)
w(`| Of these, places that the testsuite does not reach | ${notRaised.length} |`)
w()

w("## A177r8 clauses")
w()
w("**Status** is one of these:")
w()
w("- **Cited:** at least one finding cites the clause.")
w(
	"- **Not cited:** the clause has a shall or should statement, but no finding cites it. It may still be checked by the XSD or the element tables (see **Schema**), or by a finding that cites another clause."
)
w("- **No requirement:** the clause has no shall or should statement, or is void.")
w()
w("| Clause | Title | Shall | Should | Tables | Schema | Codes | Status | Notes |")
w("|---|---|---|---|---|---|---|---|---|")
for (const c of clauses) {
	const codes = cited.get(sk("A177", c.id)) ?? new Set<string>()
	const status = codes.size ? "Cited" : requirement(c) ? "**Not cited**" : "No requirement"
	w(`| ${c.id} | ${esc(c.title)} | ${c.shall || ""} | ${c.should || ""} | ${c.tables.join(", ")} | ${c.schema ? "yes" : ""} | ${codesCell(codes)} | ${status} | |`)
}
w()
const otherA177 = [...cited.keys()]
	.filter((k) => k.startsWith("A177|") && !clauseIds.has(k.slice(5)))
	.map((k) => k.slice(5))
	.sort(byNatural)
if (otherA177.length) {
	w("These A177 references are cited by findings, but are not clauses of A177r8 (a table without its clause, or a clause of an earlier revision):")
	w()
	w("| Reference | Codes | Notes |")
	w("|---|---|---|")
	for (const k of otherA177) w(`| ${k || "(no clause given)"} | ${codesCell(cited.get(sk("A177", k))!)} | |`)
	w()
}

w("## Related specifications")
w()
w(
	"Each row is a clause of another specification that A177r8 refers to, or that a finding cites. **Referred to from** gives the clauses of A177r8 that refer to it. A row without a clause is a reference to the specification as a whole."
)
w()
w("**Status** is **Cited** when a finding cites the clause, and **Not cited** when no finding does.")
w()
const specs = new Map<string, Map<string, Set<string>>>()
const specRow = (spec: string, c: string) => {
	const m = specs.get(spec) ?? specs.set(spec, new Map()).get(spec)!
	return m.get(c) ?? m.set(c, new Set()).get(c)!
}
for (const [k, from] of extRefs) {
	const [spec, c] = k.split("|")
	for (const a of from) specRow(spec, c).add(a)
}
for (const k of cited.keys()) {
	const [spec, c] = k.split("|")
	if (spec != "A177") specRow(spec, c)
}
for (const spec of [...specs.keys()].sort(byNatural)) {
	w(`### ${spec}`)
	w()
	w("| Clause | Referred to from | Codes | Status | Notes |")
	w("|---|---|---|---|---|")
	const rows = specs.get(spec)!
	for (const c of [...rows.keys()].sort(byNatural)) {
		const codes = cited.get(sk(spec, c)) ?? new Set<string>()
		w(`| ${c || "(whole specification)"} | ${[...rows.get(c)!].sort(byNatural).join(", ")} | ${codesCell(codes)} | ${codes.size ? "Cited" : "**Not cited**"} | |`)
	}
	w()
}

w("## Codes and the clauses they cite")
w()
w(
	"Every place in the code that reports a finding about a document, with the codes it reports and the references it cites. A code written with `${…}` is not raised by the testsuite, so its actual value is not known. Application and debug findings, which report a fault of the validator itself, are not listed."
)
w()
w("| Codes | Type | Reference | Where | Raised by the testsuite |")
w("|---|---|---|---|---|")
for (const f of [...docFindings].sort(fkey)) w(`| ${findingCodes(f)} | ${f.type} | ${refCell(f)} | ${link(f.site)} | ${f.raised ? "yes" : "**no**"} |`)
w()

w("## Codes not attributed to a specification clause")
w()
w("These errors, warnings, information and fatal findings cite no specification. Each is for one of these reasons:")
w()
w("- **A reference is still to be found.** These are listed by group in [#242](https://github.com/paulhiggs/dvb-i-tools/issues/242).")
w("- **The finding is not about the content of the document.** Examples are retrieval and traversal findings, server options, and what was not checked.")
w("- **The finding is generic,** such as XSD validation, XML parsing, and the element and attribute tables. Its caller knows the table, but does not pass it on.")
w()
w("| Codes | Type | Message | Where | Raised by the testsuite | Notes |")
w("|---|---|---|---|---|---|")
for (const f of [...noRef].sort(fkey)) w(`| ${findingCodes(f)} | ${f.type} | ${shortMsg(f)} | ${link(f.site)} | ${f.raised ? "yes" : "**no**"} | |`)
w()

w("## Findings that the testsuite does not raise")
w()
w("These places in the code report a finding that no test document causes, so the finding is not tested. A place may also be unreachable.")
w()
w("| Code | Type | Reference | Message | Where | Notes |")
w("|---|---|---|---|---|---|")
for (const f of [...notRaised].sort(fkey)) w(`| ${codeEsc(f.codes[0])} | ${f.type} | ${refCell(f)} | ${shortMsg(f)} | ${link(f.site)} | |`)
w()

w("## Market findings")
w()
w(
	"A market (`markets.json`, [#119](https://github.com/paulhiggs/dvb-i-tools/issues/119)) profiles A177 for a deployment: it can limit the revisions, change parameters, add rules and change the severity of a finding. The `/markets` page of the validator describes each market. The findings that a market adds, or describes, cite the market's own profiling documents:"
)
w()
for (const mk of markets) w(`- **${mk.id}** (${mk.name ?? ""}): ${(mk.references ?? []).map(refLink).join("; ")}`)
w()
w("| Market | Code | Reference | Notes |")
w("|---|---|---|---|")
for (const mk of markets) {
	const titles = new Map((mk.references ?? []).map((r) => [r.id, refLink(r)]))
	for (const [code, f] of Object.entries(mk.findings ?? {}).sort((a, b) => byNatural(a[0], b[0]))) {
		const ref = titles.get(f.reference) ?? f.reference ?? ""
		const where = `${f.clause ?? ""}${f.page ? `, page ${f.page}` : ""}`
		w(`| ${mk.id} | \`${code}\` | ${esc(ref)}: ${esc(where)} | |`)
	}
}
w()

// keep the notes written by hand in the Notes column (the last) of the rows of the earlier COVERAGE.md. A row is
// known by its heading and its first two cells, so it keeps its notes when its codes or its line numbers change.
// Rows that share these, such as two `${errCode}-21` errors, are told apart by their third cell (#282).
const cells = (row: string) => row.split(/(?<!\\)\|/).slice(1, -1)
function rowKeys(md: string[], visit: (key: string, row: string, i: number) => void) {
	let heading = "",
		hasNotes = false
	const rows: { key: string; third: string; row: string; i: number }[] = []
	md.forEach((l, i) => {
		if (/^#{2,3} /.test(l)) heading = l
		else if (md[i + 1]?.startsWith("|---"))
			hasNotes = cells(l).at(-1)?.trim() == "Notes" // the header of a table
		else if (hasNotes && l.startsWith("| ") && !l.startsWith("|---")) {
			const c = cells(l)
			rows.push({ key: `${heading}|${c[0].trim()}|${c[1].trim()}`, third: c.length > 3 ? c[2].trim() : "", row: l, i })
		}
	})
	const uses = new Map<string, number>()
	for (const r of rows) uses.set(r.key, (uses.get(r.key) ?? 0) + 1)
	for (const r of rows) visit(uses.get(r.key)! > 1 ? `${r.key}|${r.third}` : r.key, r.row, r.i)
}
const notes = new Map<string, string>()
// read at once, rather than checked first, so that the file cannot change between the two (issue #276)
let earlier: string | undefined
try {
	earlier = readFileSync(OUT, "utf8")
} catch {
	// there is no COVERAGE.md yet, so no notes to keep
}
if (earlier)
	rowKeys(earlier.split("\n"), (key, row) => {
		const note = cells(row).at(-1)!.trim()
		if (note) notes.set(key, note)
	})
rowKeys(out, (key, row, i) => {
	const note = notes.get(key)
	if (note === undefined || !row.endsWith("| |")) return
	out[i] = `${row.slice(0, -1)}${note} |`
	notes.delete(key)
})
for (const [key, note] of notes) console.warn(`a note of the earlier COVERAGE.md has no row now, and is not kept: ${key} -> ${note}`)

writeFileSync(OUT, out.join("\n"), { encoding: "utf8" })
console.log(`${OUT}: ${out.length} lines; ${clauses.length} clauses; ${findings.length} findings; ${noRef.length} without a reference; ${notRaised.length} not raised`)
