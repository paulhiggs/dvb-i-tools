/**
 * validate-service-list.ts
 *
 *  DVB-I-tools
 *  Copyright (c) 2026, Paul Higgs
 *  BSD-2-Clause license, see LICENSE.txt file
 *
 * An example of dvb-i-validator (issue #313): validates a service list, from a file or a small one of its own, for a market
 * or none, and lists the findings by type with the clause each one checks.
 *
 *     node validate-service-list.ts [service list file] [market id]
 *
 * In dvb-i-tools itself: node --conditions=source examples/validate-service-list.ts
 */

import { readFileSync } from "node:fs"
import { configureFetchPolicy, createValidator, definedMarkets, ErrorList, setProblemReporter } from "dvb-i-validator"
import type { ErrorType, ValidationOptions } from "dvb-i-validator"

// the fetch policy is set for the process, before any validation. This example retrieves nothing: the images and other
// documents that the service list refers to are not retrieved
configureFetchPolicy({ retrieveReferencedResources: false })
// a problem loading the reference data goes to the console by default: here it is written to stderr
setProblemReporter((message) => console.error(`problem: ${message}`))

// a service list of A177r8, without a Name, so that it has an error to show
const EXAMPLE = `<?xml version="1.0" encoding="UTF-8"?>
<ServiceList xmlns="urn:dvb:metadata:servicediscovery:2026" id="tag:example.com,2026:list" version="1" xml:lang="en">
	<StandardVersion>urn:dvb:metadata:dvbi:standardversion:8</StandardVersion>
	<ProviderName>Example provider</ProviderName>
</ServiceList>`

const [file, market] = process.argv.slice(2)
// the checkers are created once (which loads the schemas and the reference data), and validate any number of documents. Only
// the service list checker is needed here (a service list's content guides, playlists and XML AITs need their checkers when
// it is traversed: createValidator() with no checkers named creates all of them)
const validator = createValidator({ checkers: { serviceList: true } })

if (market && !definedMarkets().some((m) => m.id.toLowerCase() == market.toLowerCase())) {
	console.error(
		`no market ${market}: the markets are ${definedMarkets()
			.map((m) => `${m.id} (${m.name})`)
			.join(", ")}`
	)
	process.exit(2)
}

// give the bytes of the document (a Buffer or Uint8Array), not a string decoded from them: its encoding is taken from the
// document itself, as XML says
const document = file ? readFileSync(file) : Buffer.from(EXAMPLE)
const options: ValidationOptions = { market, images: "no", traverse: false }
const errs = new ErrorList()
await validator.serviceList!.doValidateServiceList(document, errs, options)

// each finding has its type, its code and its message, and the line of the document it is about. The description of a
// code and the clause it checks are kept once for each code, in errorDescriptions
const clauseOf = (code: string): string | undefined => errs.errorDescriptions.find((d) => d.code == code)?.clause
const list = (title: string, findings: ErrorType[]) => {
	if (findings.length == 0) return
	console.log(`${title} (${findings.length})`)
	for (const f of findings) {
		const clause = clauseOf(f.code)
		console.log(`  ${f.code}${f.line ? ` line ${f.line}` : ""}: ${f.message}${clause ? ` [${clause}]` : ""}`)
	}
}
list("fatal", errs.fatals)
list("errors", errs.errors)
list("warnings", errs.warnings)
list("information", errs.informationals)
console.log(`${file || "the example service list"}${market ? ` (market ${market})` : ""}: ${errs.countsSummary()}`)
