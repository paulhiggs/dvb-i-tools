/**
 * registry.ts
 *
 *  DVB-I-tools
 *  Copyright (c) 2026, Paul Higgs
 *  BSD-2-Clause license, see LICENSE.txt file
 *
 * An example of dvb-i-slepr (issue #313): a service list registry that answers queries from its registry document (a Service
 * List Entry Points document), with an HTTP server of node:http, or with no server at all.
 *
 *     node registry.ts <registry document file or URL> [port]
 *
 * With a port, it answers GET /query?... on it until it is stopped. Without, it answers a few queries and shows the result.
 * In dvb-i-tools itself: node --conditions=source examples/registry.ts registries/slepr-main.xml
 */

import { createServer } from "node:http"
import SLEPR, { DEFAULT_PROCESSING, setProblemReporter } from "dvb-i-slepr"
import type { RegistryQuery, RegistryResponse } from "dvb-i-slepr"

const [source, port] = process.argv.slice(2)
if (!source) {
	console.error("node registry.ts <registry document file or URL> [port]")
	process.exit(2)
}
setProblemReporter((message) => console.error(`problem: ${message}`))

// the registry loads the languages, countries and genres it checks a query against (synchronously, unless the options say
// otherwise), and is then given its document: from a file or URL, or with useServiceListRegistry() as a string
const registry = new SLEPR(DEFAULT_PROCESSING)
if (!(await registry.loadServiceListRegistry(source))) process.exit(1)

// a query is the parameters of A177 clause 5.1.3.2, as URLSearchParams gives them: a parameter given more than once is an array
// (Object.fromEntries() defines each parameter as a property of its own, so that one named __proto__ is not the prototype)
const queryOf = (params: URLSearchParams): RegistryQuery =>
	Object.fromEntries(
		[...new Set(params.keys())].map((key) => {
			const values = params.getAll(key)
			return [key, values.length == 1 ? values[0] : values]
		})
	)

if (port) {
	createServer((req, res) => {
		const url = new URL(req.url ?? "/", "http://localhost")
		if (req.method != "GET" || url.pathname != "/query") {
			res.writeHead(404).end()
			return
		}
		// the response is returned, not sent, so the server decides how it is sent. It depends on the A177 revision of a
		// DVB-I User-Agent (A177r8 clause 4.6.2), so it varies by the headers that it names
		const response: RegistryResponse = registry.processServiceListRequest(queryOf(url.searchParams), req.headers["user-agent"])
		res.writeHead(response.status, { "Content-Type": response.contentType, ...(response.vary.length > 0 ? { Vary: response.vary.join(", ") } : {}) })
		res.end(response.body)
	}).listen(Number(port), () => console.log(`the registry answers http://localhost:${port}/query`))
} else {
	const show = (query: string, userAgent?: string) => {
		const response = registry.processServiceListRequest(queryOf(new URLSearchParams(query)), userAgent)
		const offerings = response.body.match(/<(\w+:)?ServiceListOffering[ >]/g)?.length ?? 0
		console.log(
			`/query?${query}${userAgent ? ` (${userAgent})` : ""}: ${response.status}, ${response.status == 200 ? `${offerings} service lists` : response.parseErr?.join("; ")}`
		)
	}
	show("")
	show("", "DVB-I/A177r6 (;Example;Receiver;1.0;1.0;;)")
	show("TargetCountry=DEU")
	show("Delivery=dvb-dash&Delivery=dvb-t")
	show("regulatorListFlag=maybe")
	console.log(`${registry.stats().numRequests} queries answered`)
}
