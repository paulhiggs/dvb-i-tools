/**
 * collect.ts
 *
 *  DVB-I-tools
 *  Copyright (c) 2026, Paul Higgs
 *  BSD-2-Clause license, see LICENSE.txt file
 *
 * A preload for a test file of the testsuite, used by coverage.ts (#242): it records every finding raised while the
 * tests run, with its code, type and clause and the addError() call it came from, and writes them as JSON to the file
 * named by the COVERAGE_OUT environment variable when the process exits.
 *
 *   COVERAGE_OUT=raised.json node --import ./tools/coverage/collect.ts testsuite/test-documents.ts
 */
import { writeFileSync } from "node:fs"
import { fileURLToPath, pathToFileURL } from "node:url"

type Finding = { code?: string; type?: string; clause?: string; message?: string }
type Raised = { code: string; type: string; clauses: Set<string>; sites: Set<string>; count: number; message: string }

const root = pathToFileURL(process.cwd() + "/").href
// the module that the tests load: an import of dvb-i-validator resolves to its real path in packages/ (#313)
const { default: ErrorList } = await import(new URL("packages/validator/lib/error_list.ts", root).href)
const rootPath = fileURLToPath(root).replace(/\\/g, "/")

const seen = new Map<string, Raised>()
const original = ErrorList.prototype.addError
ErrorList.prototype.addError = function (e: Finding) {
	if (e?.code) {
		const type = e.type ?? "error"
		const key = `${e.code}|${type}`
		let r = seen.get(key)
		// the port of a local test server is chosen at random, so it is not kept: COVERAGE.md is then the same for every run
		const message = String(e.message ?? "")
			.replace(/\b(127\.0\.0\.1|localhost|\[::1\]):\d+/g, "$1:<port>")
			.slice(0, 160)
		if (!r) seen.set(key, (r = { code: e.code, type, clauses: new Set(), sites: new Set(), count: 0, message }))
		r.count++
		if (e.clause) r.clauses.add(e.clause)
		// the caller of addError(): the first frame in lib/ or a package that is not error_list.ts
		for (const frame of (new Error().stack ?? "").split("\n").slice(2)) {
			const m = frame.match(/(file:\/\/\/[^)\s]+?):(\d+):\d+/)
			if (!m) continue
			const path = fileURLToPath(m[1]).replace(/\\/g, "/")
			const site = path.startsWith(rootPath) ? path.slice(rootPath.length) : ""
			if (!/^(lib|packages\/[^/]+\/lib)\//.test(site) || path.endsWith("error_list.ts")) continue
			r.sites.add(`${site}:${m[2]}`)
			break
		}
	}
	return original.call(this, e)
}

process.on("exit", () => {
	const out = process.env.COVERAGE_OUT
	if (out) writeFileSync(out, JSON.stringify([...seen.values()].map((r) => ({ ...r, clauses: [...r.clauses], sites: [...r.sites] }))))
})
