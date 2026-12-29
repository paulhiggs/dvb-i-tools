/**
 * safe_fetch.ts
 *
 *  DVB-I-tools
 *  Copyright (c) 2026, Paul Higgs
 *  BSD-2-Clause license, see LICENSE.txt file
 *
 * A single place to retrieve documents whose location is supplied by a client or found in a validated document.
 * The retrieval policy (allowed URL schemes, private/local addresses, response size, timeout) and the limits
 * on traversing into referenced documents are applied here, and network work is deferred until the synchronous
 * validation rules have run (see ValidationScope).
 */

import { BlockList, isIP } from "node:net"
import type { LookupFunction } from "node:net"
import { AsyncLocalStorage } from "node:async_hooks"
import { lookup as dnsLookup } from "node:dns/promises"
import type { LookupAddress } from "node:dns"

import { Agent, fetch } from "undici"
import type { Response } from "undici"

import { DEFAULT_IMAGE_TIMEOUT_MS, fetch_options } from "dvb-i-common/internal/globals.ts"
import type { SignaturePolicy } from "./certificate_utils.ts"
import type ErrorList from "./error_list.ts"
import type { ImageDetails } from "./image_details.ts"
import { findMarket, marketSettings, marketSeverity } from "./markets.ts"
import type { MarketFinding, MarketSettings, MarketSeverity } from "./markets.ts"
import { DEFAULT_USER_AGENT_SETTINGS, chooseUserAgentRevision, validationUserAgent } from "./user_agent.ts"
import type { UserAgentSettings } from "./user_agent.ts"
import type { A177Revision } from "dvb-i-common/internal/revisions.ts"
import type IANAlanguages from "dvb-i-common/internal/IANA_languages.ts"

// the most documents a validation traverses, unless the validation sets its own limit. The server sets its own with
// traversal.maxDocuments of the configuration file (maxTraversalDocuments of the fetch policy, issue #147)
export const DEFAULT_MAX_TRAVERSAL = 100

export type FetchPolicy = {
	/** when false, URLs whose host is a loopback, private, link-local etc. address are refused */
	allowPrivateAddresses: boolean
	/** the parts of the User-Agent of the retrievals that the request and its market do not give (issue #208) */
	userAgent: UserAgentSettings
	/** responses larger than this are rejected */
	maxResponseBytes: number
	/** milliseconds */
	timeout: number
	/** milliseconds, for the retrieval of an image, which can be large (issue #192) */
	imageTimeout: number
	/** maximum nesting of documents traversed from the document being validated */
	maxTraversalDepth: number
	/** maximum number of documents traversed during a single validation */
	maxTraversalDocuments: number
	/** maximum number of retrievals in progress at once (across all validations), and how far each validation retrieves ahead */
	fetchConcurrency: number
	/** retrieve referenced images and check them (format, dimensions, server scaling). Each image is checked once per validation */
	checkImages: boolean
	/** maximum number of retrievals in progress at once from one host (within fetchConcurrency) */
	fetchesPerHost: number
	/** check the certificate chain of an HTTPS connection against a signature policy (TLS_checks.ts) */
	checkConnectionCertificates: boolean
	/** check the X-JWS-Signature of a response against a signature policy (JWS_checks.ts) */
	checkResponseSignatures: boolean
	/**
	 * retrieve the resources that a document refers to, for their content digests, signature policies and image checks
	 * (checkReferencedResource()). The test documents turn it off, as the URLs in them are made up (issue #123)
	 */
	retrieveReferencedResources: boolean
}

const policy: FetchPolicy = {
	allowPrivateAddresses: false,
	userAgent: DEFAULT_USER_AGENT_SETTINGS,
	maxResponseBytes: 10 * 1024 * 1024,
	timeout: fetch_options.timeout as number,
	imageTimeout: DEFAULT_IMAGE_TIMEOUT_MS,
	maxTraversalDepth: 10,
	maxTraversalDocuments: DEFAULT_MAX_TRAVERSAL,
	// 16 and 8 (issue #156): 8 at once per host was 39% faster than 4 on the BMT testbed without slowing its servers, and 16 in
	// all keeps room for other validations, as one host can take 8
	fetchConcurrency: 16,
	checkImages: false,
	fetchesPerHost: 8,
	checkConnectionCertificates: false,
	checkResponseSignatures: false,
	retrieveReferencedResources: true,
}

/*
 * limit on the number of retrievals in progress. Waiting for a slot does not count towards the retrieval timeout
 */
let activeFetches = 0
const waitingFetches: (() => void)[] = []

async function acquireFetchSlot(): Promise<void> {
	if (activeFetches < Math.max(1, policy.fetchConcurrency)) {
		activeFetches++
		return
	}
	await new Promise<void>((resolve) => waitingFetches.push(resolve))
}

function releaseFetchSlot(): void {
	const next = waitingFetches.shift()
	if (next)
		next() // the slot passes directly to the next waiting retrieval
	else activeFetches--
}

/*
 * limit on the number of retrievals in progress from one host, so that one server (e.g. an image server referenced by
 * every programme) is not sent more requests at once than it can answer within the timeout. A retrieval waits for its
 * host slot before taking one of the fetchConcurrency slots, so retrievals from other hosts are not held up
 */
const hostFetches = new Map<string, { active: number; waiting: (() => void)[] }>()

async function acquireHostSlot(host: string): Promise<void> {
	let state = hostFetches.get(host)
	if (!state) hostFetches.set(host, (state = { active: 0, waiting: [] }))
	if (state.active < Math.max(1, policy.fetchesPerHost)) {
		state.active++
		return
	}
	await new Promise<void>((resolve) => state.waiting.push(resolve))
}

function releaseHostSlot(host: string): void {
	const state = hostFetches.get(host)
	if (!state) return
	const next = state.waiting.shift()
	if (next) next()
	else if (--state.active == 0) hostFetches.delete(host)
}

/**
 * update the fetch policy - unspecified values are unchanged
 */
export function configureFetchPolicy(update: Partial<FetchPolicy>): void {
	Object.assign(policy, update)
}

export const currentFetchPolicy = (): Readonly<FetchPolicy> => ({ ...policy })

// address ranges that should not be reachable from a public validator
const privateRanges = new BlockList()
;[
	["0.0.0.0", 8], // "this" network
	["10.0.0.0", 8], // RFC 1918
	["100.64.0.0", 10], // carrier grade NAT
	["127.0.0.0", 8], // loopback
	["169.254.0.0", 16], // link-local, includes cloud metadata services
	["172.16.0.0", 12], // RFC 1918
	["192.0.0.0", 24], // IETF protocol assignments
	["192.168.0.0", 16], // RFC 1918
	["198.18.0.0", 15], // benchmarking
	["224.0.0.0", 4], // multicast
	["240.0.0.0", 4], // reserved, includes broadcast
].forEach(([net, prefix]) => privateRanges.addSubnet(net as string, prefix as number, "ipv4"))
;[
	["::", 128], // unspecified
	["::1", 128], // loopback
	["fc00::", 7], // unique local
	["fe80::", 10], // link-local
	["ff00::", 8], // multicast
].forEach(([net, prefix]) => privateRanges.addSubnet(net as string, prefix as number, "ipv6"))

// IPv4-mapped IPv6 addresses, as written (::ffff:127.0.0.1) or as normalised by URL (::ffff:7f00:1)
const IPV4_MAPPED = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i,
	IPV4_MAPPED_HEX = /^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/i

/**
 * determine if the host part of a URL names this machine or a private/local network address.
 * Only literal addresses and "localhost" are recognised here: a name that resolves to a private address is refused when it is
 * connected to, by lookupPermittedAddress() (issue #364)
 *
 * @param {string} hostname  the hostname from a URL object (IPv6 addresses may be enclosed in [])
 * @returns {boolean} true if the host is a local or private address
 */
export function isPrivateHost(hostname: string): boolean {
	let host = hostname
		.toLowerCase()
		.replace(/^\[|\]$/g, "")
		.replace(/\.$/, "")
	if (host == "localhost" || host.endsWith(".localhost")) return true
	const mapped = host.match(IPV4_MAPPED)
	if (mapped) host = mapped[1]
	const mappedHex = host.match(IPV4_MAPPED_HEX)
	if (mappedHex) {
		const hi = parseInt(mappedHex[1], 16),
			lo = parseInt(mappedHex[2], 16)
		host = `${hi >> 8}.${hi & 0xff}.${lo >> 8}.${lo & 0xff}`
	}
	switch (isIP(host)) {
		case 4:
			return privateRanges.check(host, "ipv4")
		case 6:
			return privateRanges.check(host, "ipv6")
	}
	return false
}

/**
 * check if a URL may be fetched under the current policy
 *
 * @param {unknown} url  the URL to check
 * @returns {string | null} null if the URL can be fetched, otherwise the reason it cannot
 */
export function checkFetchURL(url: unknown): string | null {
	if (typeof url != "string" || url.length == 0) return "URL not specified"
	let parsed: URL
	try {
		parsed = new URL(url)
	} catch {
		return `${url} is not a valid URL`
	}
	if (!["http:", "https:"].includes(parsed.protocol)) return `${url} is not an HTTP(S) URL`
	if (!policy.allowPrivateAddresses && isPrivateHost(parsed.hostname)) return `retrieval from local or private addresses is not permitted (${parsed.hostname})`
	return null
}

/*
 * The addresses that a retrieval connects to (issue #364). checkFetchURL() refuses a URL whose host is written as a private
 * address. A host name is resolved when the connection is made, and the connection is refused if any of its addresses is
 * private, so that a name that resolves to one (or that resolves to a public address when it is checked and to a private one
 * when it is connected to) is not reached. A redirect is followed by safeFetch() one hop at a time, and each URL is checked
 * with checkFetchURL(), as the connection to an address written in the URL makes no lookup.
 */

// the addresses a host name resolves to: DNS, or what a test gives with resolveHostsWith()
type HostResolver = (hostname: string) => Promise<LookupAddress[]>
const DNS_RESOLVER: HostResolver = (hostname) => dnsLookup(hostname, { all: true, verbatim: true })
let resolveHost: HostResolver = DNS_RESOLVER

/**
 * resolve host names with resolver instead of DNS, for the tests (issue #364), or with DNS again when it is not given
 *
 * @param {HostResolver} resolver  gives the addresses of a host name
 */
export function resolveHostsWith(resolver?: HostResolver): void {
	resolveHost = resolver ?? DNS_RESOLVER
}

// a connection refused because the host name resolves to a private address
class PrivateAddressError extends Error {
	readonly code = "EPRIVATEADDRESS"
}

/**
 * the lookup of the connections of a retrieval (the agent of safeFetch(), and the TLS connections of TLS_checks.ts): the
 * addresses of the host name, refused when one of them is private and the policy does not allow private addresses
 */
export const lookupPermittedAddress: LookupFunction = (hostname, options, callback) => {
	resolveHost(hostname)
		.then((found) => {
			if (!policy.allowPrivateAddresses) {
				const blocked = found.find((address) => isPrivateHost(address.address))
				if (blocked) throw new PrivateAddressError(`retrieval from local or private addresses is not permitted (${hostname} is ${blocked.address})`)
			}
			const family = options.family == "IPv4" ? 4 : options.family == "IPv6" ? 6 : Number(options.family) || 0
			const addresses = family ? found.filter((address) => address.family == family) : found
			if (addresses.length == 0) throw Object.assign(new Error(`getaddrinfo ENOTFOUND ${hostname}`), { code: "ENOTFOUND", hostname })
			if (options.all) callback(null, addresses)
			else callback(null, addresses[0].address, addresses[0].family)
		})
		.catch((error: NodeJS.ErrnoException) => callback(error, ""))
}

// the connections of safeFetch(), each made with lookupPermittedAddress(). It is made when the module is loaded, outside
// every validation (see networkWork())
const dispatcher = new Agent({ connect: { lookup: lookupPermittedAddress } })

// the redirects that safeFetch() follows, and how many it follows for one retrieval, as fetch() does
const REDIRECT_STATUSES = [301, 302, 303, 307, 308]
const MAX_REDIRECTS = 20

/**
 * retrieve a URL, following its redirects one at a time, each checked with checkFetchURL() (issue #364)
 *
 * @param {string} url  the URL, already checked with checkFetchURL()
 * @returns the response, and the URL it came from
 */
async function fetchFollowingRedirects(url: string, headers: Record<string, string>, signal: AbortSignal): Promise<{ resp: Response; finalUrl: string }> {
	let current = url
	for (let redirects = 0; ; redirects++) {
		const resp = await fetch(current, { headers, signal, redirect: "manual", dispatcher })
		const location = REDIRECT_STATUSES.includes(resp.status) ? resp.headers.get("location") : null
		if (location == null) return { resp, finalUrl: current }
		await resp.body?.cancel()
		if (redirects == MAX_REDIRECTS) throw new Error(`more than ${MAX_REDIRECTS} redirects retrieving ${url}`)
		let next: string
		try {
			next = new URL(location, current).href
		} catch {
			throw new Error(`${current} redirects to ${location}, which is not a valid URL`)
		}
		const refused = checkFetchURL(next)
		if (refused) throw new Error(`${current} redirects to ${next}: ${refused}`)
		current = next
	}
}

// the message of a failed retrieval: the reason a connection was refused, rather than the "fetch failed" that wraps it
function failureMessage(error: unknown): string {
	for (let cause: unknown = error; cause instanceof Error; cause = cause.cause) if (cause instanceof PrivateAddressError) return cause.message
	return `${error instanceof Error ? error.message : error}`
}

export type FetchedResponse = {
	ok: boolean
	status: number
	statusText: string
	/** the Content-Type response header */
	contentType: string | null
	/** the URL the response came from, after any redirects */
	url: string
	/** the X-JWS-Signature response header (A177r8 clause 7.7.1.2) */
	jwsSignature: string | null
	/** the Reporting-Endpoints response header (A177r8 clause 7.6.2.5) */
	reportingEndpoints: string | null
	/** the Expires response header (A177r8 clause 5.2.4.4.5) */
	expires: string | null
	/** the Cache-Control response header (A177r8 clause 5.2.4.4.5) */
	cacheControl: string | null
	text(): string
	buffer(): Buffer
}
// the result of a retrieval: the response, or why there is none (and whether that is a timeout), and how long it took
export type SafeFetchResult = { response?: FetchedResponse; error?: string; timedOut?: boolean; elapsedMs?: number }

/**
 * read a response body, stopping if it grows beyond the policy limit
 */
async function readLimitedBody(response: Response, url: string): Promise<Buffer> {
	const declared = Number(response.headers.get("content-length"))
	if (declared > policy.maxResponseBytes) throw new Error(`content size at ${url} over limit: ${policy.maxResponseBytes}`)
	if (!response.body) return Buffer.alloc(0)
	const chunks: Uint8Array[] = []
	let total = 0
	for await (const chunk of response.body) {
		total += chunk.byteLength
		if (total > policy.maxResponseBytes) throw new Error(`content size at ${url} over limit: ${policy.maxResponseBytes}`)
		chunks.push(chunk)
	}
	return Buffer.concat(chunks)
}

/**
 * perform network work other than an HTTP retrieval (e.g. a TLS handshake) within the same limits as retrievals: the
 * host's slot (fetchesPerHost) and one of the fetchConcurrency slots
 *
 * @param {string} host           the host the work connects to
 * @param {() => Promise<T>} work the network work
 * @param {ValidationHandle} validation  the validation the work is counted in (see ValidationScope.timing())
 * @param {(result: T) => string} outcomeOf  whether the work succeeded, timed out or failed, for the timing
 * @returns {Promise<T>} the result of the work
 */
/**
 * run network work outside every validation's asynchronous context. Node keeps the context in which a long-lived handle
 * is created: a pooled keep-alive socket, or the DNS resolver, which is created once by the first validation that needs
 * it and kept for the life of the process. A handle created inside a validation would then keep that validation's scope
 * reachable, and through its budget every result of the validation, long after it has finished (dvb-i-tools #99). The
 * network work does not need the context: the slots and the timing are handled by the caller
 */
const outsideValidations = AsyncLocalStorage.snapshot()
const networkWork = <T>(work: () => Promise<T>): Promise<T> => outsideValidations(work)

export async function withFetchSlots<T>(host: string, work: () => Promise<T>, validation?: ValidationHandle, outcomeOf?: (result: T) => "ok" | "timeout" | "error"): Promise<T> {
	const key = host.toLowerCase()
	const budget = (validation as TraversalBudget | undefined) ?? (runningScope.getStore() ?? openScopes.at(-1))?.budget
	await acquireHostSlot(key)
	await acquireFetchSlot()
	const started = performance.now()
	let outcome: "ok" | "timeout" | "error" = "error"
	try {
		const result = await networkWork(work)
		outcome = outcomeOf ? outcomeOf(result) : "ok"
		return result
	} finally {
		releaseFetchSlot()
		releaseHostSlot(key)
		// counted in the timing of the validation, like a retrieval
		if (budget) recordFetch(budget, key, performance.now() - started, outcome)
	}
}

/**
 * retrieve a resource, applying the fetch policy
 *
 * @param {string} url        the URL to retrieve
 * @param {number} timeoutMs  the timeout of this retrieval, instead of the policy's (e.g. imageTimeout for an image)
 * @param {ValidationOptions} options  the choices of the validation that the document is retrieved for, when it has not
 *                            started yet, for the User-Agent (issue #208). Otherwise they are those of the validation
 * @returns {Promise<SafeFetchResult>} either the response (which may have a non-2xx status) or the reason the retrieval did not happen or failed
 */
export async function safeFetch(url: string, validation?: ValidationHandle, timeoutMs?: number, options?: ValidationOptions): Promise<SafeFetchResult> {
	const refused = checkFetchURL(url)
	if (refused) return { error: refused }
	// the retrieval is counted in the timing of the validation it is made for
	const budget = (validation as TraversalBudget | undefined) ?? (runningScope.getStore() ?? openScopes.at(-1))?.budget
	const host = new URL(url).host.toLowerCase() // checkFetchURL() has parsed the URL
	const headers = { "User-Agent": requestUserAgent(options ?? budget?.request).value }
	await acquireHostSlot(host)
	await acquireFetchSlot()
	const started = performance.now()
	let outcome: "ok" | "timeout" | "error" = "error"
	const timeout = timeoutMs ?? policy.timeout
	try {
		const { resp, finalUrl, body } = await networkWork(async () => {
			const { resp, finalUrl } = await fetchFollowingRedirects(url, headers, AbortSignal.timeout(timeout))
			return { resp, finalUrl, body: await readLimitedBody(resp, finalUrl) }
		})
		outcome = "ok"
		return {
			response: {
				ok: resp.ok,
				status: resp.status,
				statusText: resp.statusText,
				contentType: resp.headers.get("content-type"),
				url: finalUrl,
				jwsSignature: resp.headers.get("x-jws-signature"),
				reportingEndpoints: resp.headers.get("reporting-endpoints"),
				expires: resp.headers.get("expires"),
				cacheControl: resp.headers.get("cache-control"),
				text: () => body.toString("utf8"),
				buffer: () => body,
			},
			elapsedMs: performance.now() - started,
		}
	} catch (error) {
		const timedOut = error instanceof Error && error.name == "TimeoutError"
		if (timedOut) outcome = "timeout"
		return {
			error: timedOut ? `timeout after ${timeout}ms retrieving ${url}` : failureMessage(error),
			timedOut,
			elapsedMs: performance.now() - started,
		}
	} finally {
		releaseFetchSlot()
		releaseHostSlot(host)
		if (budget) recordFetch(budget, host, performance.now() - started, outcome)
	}
}

/*
 * Validation scopes
 *
 * The validation rules are synchronous. Work that needs the network (traversing into referenced documents, checking
 * content digests of referenced resources) is registered with deferRetrieval() or deferTask() while the rules run, and
 * is performed when the validation calls ValidationScope.finish(). Nested validations started by those tasks open their
 * own scope, and share the traversal limits of the validation they belong to.
 *
 * A deferred task has a retrieve part (the network work) and a complete part (validating what was retrieved).
 * finish() runs the retrieve parts of up to policy.fetchConcurrency tasks ahead of the task being completed, so
 * documents download while earlier ones are validated. The complete parts run one at a time, in the order the tasks
 * were registered, so the results are reported in the same order and nesting as when the tasks ran sequentially.
 */
type DeferredTask = {
	retrieve?: () => Promise<unknown>
	complete: (retrieved: unknown) => Promise<void>
}
type SettledRetrieval = { value: unknown } | { error: unknown }

// something that records the results of a requested traversal, and counts how many times the URL is referenced
export type TraversalRequest = { references?: number }

// the retrievals made from one host during a validation
type HostFetches = { durations: number[]; timeouts: number; errors: number }

function recordFetch(budget: TraversalBudget, host: string, duration: number, outcome: "ok" | "timeout" | "error"): void {
	let fetches = budget.fetches.get(host)
	if (!fetches) budget.fetches.set(host, (fetches = { durations: [], timeouts: 0, errors: 0 }))
	fetches.durations.push(duration)
	if (outcome == "timeout") fetches.timeouts++
	else if (outcome == "error") fetches.errors++
}

export type HostTiming = {
	host: string
	requests: number
	totalMs: number // the time spent retrieving from the host (retrievals from different hosts overlap)
	averageMs: number
	p95Ms: number // 95% of the retrievals took this long or less
	maxMs: number
	timeouts: number
	errors: number // network errors other than timeouts (an HTTP error status is not counted)
}

// how long a validation took, and the retrievals it made (including those of the documents it traversed)
export type ValidationTiming = {
	durationMs: number
	documentsTraversed: number
	resourcesRetrieved: number // referenced resources (images, applications...) retrieved, each once
	imagesChecked: number
	requests: number
	timeouts: number
	errors: number
	hosts: HostTiming[] // slowest (most time spent) first
}

// how referenced images are checked: not at all, retrieved and checked (the default), also requested scaled to check that
// the server scales them (A177r8 clause 5.2.8.2.2, which doubles the image requests), and either with their pixels decoded
// for the colour checks (issue #179)
/** how the images of a document are checked (ValidationOptions.images): see IMAGE_CHECKING */
export type ImageChecking = "no" | "yes" | "scaled" | "colour" | "scaled-colour"
/**
 * the ways the images of a document can be checked: no (not retrieved), yes (retrieved, and their format and size checked),
 * scaled (also requested scaled), colour (also their pixels decoded for the colour checks) and scaled-colour (both)
 */
export const IMAGE_CHECKING: ImageChecking[] = ["no", "yes", "scaled", "colour", "scaled-colour"]
// whether a choice asks for the scaled request, and for the colour checks
export const imageScaling = (images: ImageChecking): boolean => images == "scaled" || images == "scaled-colour"
export const imageColours = (images: ImageChecking): boolean => images == "colour" || images == "scaled-colour"

/**
 * the choices made for a whole validation by the request that started it. They are set once, by the outermost validation,
 * and every document it traverses into uses the same choices (see currentRequest()). The field names are those of the
 * validators' options (e.g. SL_Validator_Options), which are the way a caller gives them
 */
export type ValidationRequest = {
	/** validate the documents referenced from the document (default false) */
	traverse: boolean
	/** the most documents to traverse (Infinity for no limit; default the fetch policy's) */
	maxTraversal: number
	/** the deepest level of documents to traverse into: at most, and by default, the fetch policy's */
	maxTraversalDepth: number
	/** check HTTPS certificate chains against signature policies, when the server does (default true) */
	connectionCertificates: boolean
	/** check X-JWS-Signature of responses against signature policies, when the server does (default true) */
	responseSignatures: boolean
	/** how referenced images are checked (default "yes") */
	images: ImageChecking
	/** keep the details of each image checked, for the results (default false, issue #203) */
	imageDetails: boolean
	/** retrieve and validate the XML AITs that the documents refer to (default false, issue #134) */
	aits: boolean
	/** the id of the market the documents are validated for (default none: the A177 baseline, issue #119) */
	market?: string
	/** the A177 revision in the User-Agent of every retrieval, or "none" (default the market's or the configuration's, issue #208) */
	uaRevision: string
	/**
	 * the id of the market whose User-Agent is used, when it is not the market of the validation: the default market of the
	 * deployment, for a document of /check that the form's market does not apply to (issue #208)
	 */
	uaMarket?: string
	/** the image_variant added to each request for a document (default none, issue #153): a value of image_variants.ts */
	imageVariant?: string
	/** report the state of each document's schema (default true) */
	report_schema_version: boolean
	/** where the outermost document is archived (default none); traversed documents are not archived */
	log_prefix?: string
}

// the choices of a request, as a caller gives them: any that are left out take their default
export type ValidationOptions = Partial<ValidationRequest>

/**
 * the id of the market a validation is for, as it is defined (e.g. "DE" for "de")
 *
 * @param {string} id  the id given, or undefined (or empty) for none
 * @returns {string | undefined} the id of the market, or undefined for none
 * @throws {Error} when no market has the id (a request names only a market that is defined: getMarket())
 */
function requestedMarket(id: string | undefined): string | undefined {
	if (id == undefined || id.trim().length == 0) return undefined
	const market = findMarket(id)
	if (!market) throw new Error(`the market "${id}" is not defined`)
	return market.id
}

/**
 * the settings of the market of the current validation, for a document of an A177 revision (issue #119). Without a market
 * (or outside a validation) they are those of A177 (MARKET_DEFAULTS)
 *
 * @param {A177Revision} revision  the A177 revision of the document
 * @returns {MarketSettings} the settings
 */
export const currentMarket = (revision: A177Revision): MarketSettings => marketSettings(currentRequest().market, revision)

/**
 * the User-Agent of the retrievals of a validation (issue #208)
 *
 * @param {ValidationOptions} options  the choices of the validation
 * @returns {object} its A177 revision, or "none", and the value of the header
 * @throws {Error} when the revision cannot be used (a request has only one that can: requestFromQuery())
 */
export function requestUserAgent(options: ValidationOptions = {}): { revision: string; value: string } {
	const id = options.uaMarket ?? options.market,
		market = id ? findMarket(id) : undefined
	const { uaRevision, parseErr } = chooseUserAgentRevision(options.uaRevision, policy.userAgent.revision, market)
	if (parseErr) throw new Error(parseErr.join("\n"))
	return { revision: uaRevision, value: validationUserAgent(uaRevision, policy.userAgent, market) }
}

/**
 * the choices for a validation, with defaults for any not given
 */
export const validationRequest = (options: ValidationOptions = {}): ValidationRequest => ({
	traverse: options.traverse ?? false,
	maxTraversal: options.maxTraversal ?? policy.maxTraversalDocuments,
	// a request can only lower the server's depth limit
	maxTraversalDepth: Math.min(options.maxTraversalDepth ?? policy.maxTraversalDepth, policy.maxTraversalDepth),
	connectionCertificates: options.connectionCertificates ?? true,
	responseSignatures: options.responseSignatures ?? true,
	images: options.images ?? "yes",
	imageDetails: options.imageDetails ?? false,
	aits: options.aits ?? false,
	market: requestedMarket(options.market),
	uaRevision: requestUserAgent(options).revision,
	uaMarket: options.uaMarket,
	imageVariant: options.imageVariant,
	report_schema_version: options.report_schema_version ?? true,
	log_prefix: options.log_prefix,
})

/**
 * read a limit on the number of documents to traverse: a positive whole number, or "unlimited"
 *
 * @param {unknown} value  the value given, e.g. in a form field
 * @returns {number | undefined} the limit (Infinity for "unlimited"), or undefined if the value is not valid
 */
export function parseTraversalLimit(value: unknown): number | undefined {
	if (typeof value != "string") return undefined
	const v = value.trim().toLowerCase()
	if (v == "unlimited") return Infinity
	return /^[1-9][0-9]*$/.test(v) ? Number(v) : undefined
}

type TraversalBudget = {
	request: ValidationRequest
	started: number // when the validation started (performance.now())
	fetches: Map<string, HostFetches> // the retrievals made for the validation, by host
	documents: number // number of documents retrieved by traversal
	traversed: Set<string> // URLs of the documents retrieved by traversal
	requested: Map<string, TraversalRequest> // the first request to traverse into each URL
	retrievals: Map<string, Promise<unknown>> // retrievals shared by the checks of a validation, by key (see sharedRetrieval())
	images: Map<string, ImageDetails> // the details of the images checked, in the order reported (see recordImageDetails())
	referenced: Set<string> // resources that have been checked, by kind and URL (see firstReference())
	observer?: ValidationObserver // follows the progress of the validation (see observeValidation())
	stopped?: boolean // set by stopAllValidations(), when the server is shutting down
}

// the validations in progress, so they can be stopped when the server shuts down
const activeValidations = new Set<TraversalBudget>()

/**
 * stop every validation in progress, e.g. when the server is shutting down: as when a validation is cancelled, the deferred
 * work not yet done is dropped, so each validation finishes with the results it has
 *
 * @returns {number} the number of validations stopped
 */
export function stopAllValidations(): number {
	for (const budget of activeValidations) budget.stopped = true
	return activeValidations.size
}

/**
 * follows the progress of a validation, e.g. to show results while a traversal is in progress (issue #104). Every method is
 * optional. The document methods are called from traversal.ts with the results (ErrorList) of each traversed document
 */
export interface ValidationObserver {
	attached?(validation: ValidationHandle): void // the validation has started (its handle gives validationTiming())
	rulesChecked?(): void // the outermost document's own rules have been checked; its deferred work (traversal...) follows
	requested?(document: ErrorList, parent: ErrorList): void // a traversal into a document has been requested
	started?(document: ErrorList): void // a traversed document has been retrieved, and is being validated
	finished?(document: ErrorList): void // a traversed document, and the documents it traversed into, have been validated
	skipped?(document: ErrorList): void // a requested document was not traversed, as a traversal limit was reached
	readonly cancelled?: boolean // when true, the validation stops: deferred work that has not been done is dropped
}

const observing = new AsyncLocalStorage<ValidationObserver>() // the observer for validations started by observeValidation()

/**
 * run work (a call to a validator) so that the validation it starts is followed by an observer
 *
 * @param {ValidationObserver} observer  the observer
 * @param {() => Promise<T>}   work      the work, which starts one (outermost) validation
 * @returns {Promise<T>} the result of the work
 */
export const observeValidation = <T>(observer: ValidationObserver, work: () => Promise<T>): Promise<T> => observing.run(observer, work)

/**
 * the reason a traversal is not performed, as reported to the user
 *   TRAV000  traversal requested or performed outside a validation (application error)
 *   TRAV001  the URL has already been traversed during this validation (only if a repeated request was not caught
 *            by repeatedTraversal(), which counts it against the first request instead)
 *   TRAV002  the maximum traversal depth has been reached
 *   TRAV003  the maximum number of traversed documents has been reached
 */
export type TraversalRefusal = {
	code: string
	message: string
}

const refusal = (code: string, url: string, reason: string): TraversalRefusal => ({ code, message: `traversal into ${url} skipped, ${reason}` })

// compare URLs in their normalised form, so trivially different spellings of the same URL are treated as one
const normaliseURL = (url: string): string => {
	try {
		return new URL(url).href
	} catch {
		return url
	}
}

// what a retrieval shared within a validation is replaced with once the validation has finished
const RELEASED: Promise<unknown> = Promise.resolve(undefined)
const runningScope = new AsyncLocalStorage<ValidationScope>() // the scope whose deferred tasks are being performed
const openScopes: ValidationScope[] = [] // scopes whose synchronous rules are being checked (innermost last)

export class ValidationScope {
	readonly depth: number // 0 for the document being validated, 1 for a document it references, ...
	// the depth counted against maxTraversalDepth: the depth, except that the next page of a paginated response (A177 clause
	// 6.9) is at the depth of the first page, so that every page of the response can be traversed
	readonly traversalDepth: number
	readonly budget: TraversalBudget // shared by all the scopes of one validation
	// the signature policies that @verificationPolicy references are resolved against: those defined by the document being
	// validated (a service list or registry), or else those of the document that traversed into it
	signaturePolicies: ReadonlyMap<string, SignaturePolicy> | undefined
	// the A177 revision whose market settings apply to the document being validated (issue #119): its own, or else that of
	// the document that traversed into it (a content guide document takes that of its service list)
	revision: A177Revision | undefined
	// the IANA Language Subtag Registry that the language tags of the document are checked against (issue #375): that of the
	// checker of the document, or else that of the document that traversed into it
	languages: IANAlanguages | undefined
	#tasks: DeferredTask[] = []
	#open = true

	private constructor(parent: ValidationScope | undefined, options: ValidationOptions, nextPage: boolean) {
		this.depth = parent ? parent.depth + 1 : 0
		this.traversalDepth = parent ? parent.traversalDepth + (nextPage ? 0 : 1) : 0
		this.signaturePolicies = parent?.signaturePolicies
		this.revision = parent?.revision
		this.languages = parent?.languages
		if (parent) this.budget = parent.budget
		else {
			this.budget = {
				request: validationRequest(options),
				started: performance.now(),
				fetches: new Map<string, HostFetches>(),
				documents: 0,
				traversed: new Set<string>(),
				requested: new Map<string, TraversalRequest>(),
				retrievals: new Map<string, Promise<unknown>>(),
				images: new Map<string, ImageDetails>(),
				referenced: new Set<string>(),
				observer: observing.getStore(),
			}
			this.budget.observer?.attached?.(this.budget)
			activeValidations.add(this.budget)
		}
	}

	/**
	 * open a scope at the start of a validation. Use with "using" so it is closed on every exit from the validation
	 *
	 * @param {ValidationOptions} options  the choices of the request, for the outermost validation. A nested validation (of a
	 *                                     traversed document) uses the choices of the validation it belongs to, and ignores these
	 * @param {boolean}           nextPage  the document is the next page of a paginated response (A177 clause 6.9), whose
	 *                                      traversal depth is that of the page that refers to it
	 */
	static open(options: ValidationOptions = {}, nextPage = false): ValidationScope {
		const scope = new ValidationScope(runningScope.getStore(), options, nextPage)
		openScopes.push(scope)
		return scope
	}

	defer(task: DeferredTask): void {
		this.#tasks.push(task)
	}

	/**
	 * close the scope to new tasks and perform the deferred tasks. Retrievals run ahead, up to policy.fetchConcurrency
	 * tasks, and the tasks are completed in the order they were registered
	 */
	async finish(): Promise<void> {
		this.#close()
		const observer = this.budget.observer
		const stopped = () => this.budget.stopped || observer?.cancelled
		if (this.depth == 0) observer?.rulesChecked?.()
		const started: { task: DeferredTask; retrieval: Promise<SettledRetrieval> }[] = []
		const startAhead = () => {
			while (started.length < Math.max(1, policy.fetchConcurrency) && this.#tasks.length > 0 && !stopped()) {
				const task = this.#tasks.shift()!
				// the retrieve part is started in this scope, so claimTraversal() counts it against this validation.
				// Its synchronous start (e.g. claiming the budget) runs now, so claims are made in registration order
				const retrieval: Promise<SettledRetrieval> = task.retrieve
					? runningScope.run(this, task.retrieve).then(
							(value) => ({ value }),
							(error) => ({ error })
						)
					: Promise.resolve({ value: undefined })
				started.push({ task, retrieval })
			}
		}
		startAhead()
		while (started.length > 0) {
			const { task, retrieval } = started.shift()!
			const settled = await retrieval
			// a cancelled validation (e.g. the client has gone away) or one stopped as the server shuts down drops the work not
			// yet done; retrievals in progress finish but are not used
			if (stopped()) {
				this.#tasks.length = 0
				return
			}
			startAhead() // keep the window full while this task is completed
			if ("error" in settled) throw settled.error
			await runningScope.run(this, () => task.complete(settled.value))
		}
	}

	#close(): void {
		if (!this.#open) return
		this.#open = false
		const ix = openScopes.lastIndexOf(this)
		if (ix != -1) openScopes.splice(ix, 1)
	}

	[Symbol.dispose](): void {
		this.#close()
		if (this.depth == 0) {
			activeValidations.delete(this.budget)
			this.#release()
		}
	}

	/**
	 * once the validation has finished, let go of what it kept for de-duplication: the results of each traversed document
	 * (requested), and the results of the shared retrievals. The keys of the retrievals and the checked references are
	 * kept, as they are counted in the timing (validationTiming()). The results themselves belong to the caller's ErrorList.
	 * Something that still refers to the scope (see networkWork()) then keeps only a small record (dvb-i-tools #99)
	 */
	#release(): void {
		const budget = this.budget
		budget.requested.clear()
		budget.traversed.clear()
		budget.images.clear()
		for (const key of budget.retrievals.keys()) budget.retrievals.set(key, RELEASED)
		budget.observer = undefined
	}

	/**
	 * how long the validation has taken so far, and the retrievals it has made, including those of the documents it
	 * traversed. Call after finish() of the validation's own (outermost) scope
	 */
	timing(): ValidationTiming {
		return validationTiming(this.budget)
	}

	/**
	 * the details of the images that the validation checked, including those of the documents it traversed (issue #203). Call
	 * after finish() of the validation's own (outermost) scope
	 *
	 * @returns {ImageDetails[] | undefined} the details, or undefined when there are none, or they were not asked for
	 */
	imageDetails(): ImageDetails[] | undefined {
		return this.budget.images.size > 0 ? [...this.budget.images.values()] : undefined
	}
}

/**
 * how long a validation has taken so far, and the retrievals it has made, including those of the documents it traversed
 *
 * @param {ValidationHandle} validation  the validation (see currentValidation() and ValidationObserver.attached())
 * @returns {ValidationTiming} the timing so far
 */
export function validationTiming(validation: ValidationHandle): ValidationTiming {
	const budget = validation as TraversalBudget
	const hosts: HostTiming[] = [...budget.fetches].map(([host, f]) => {
		const sorted = [...f.durations].sort((a, b) => a - b)
		const total = sorted.reduce((a, b) => a + b, 0)
		return {
			host,
			requests: sorted.length,
			totalMs: Math.round(total),
			averageMs: Math.round(total / sorted.length),
			p95Ms: Math.round(sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))]),
			maxMs: Math.round(sorted[sorted.length - 1]),
			timeouts: f.timeouts,
			errors: f.errors,
		}
	})
	hosts.sort((a, b) => b.totalMs - a.totalMs)
	const keys = (set: Iterable<string>, prefix: string) => [...set].filter((k) => k.startsWith(prefix)).length
	return {
		durationMs: Math.round(performance.now() - budget.started),
		documentsTraversed: budget.documents,
		resourcesRetrieved: keys(budget.retrievals.keys(), "resource "),
		imagesChecked: keys(budget.referenced, "image "),
		requests: hosts.reduce((n, h) => n + h.requests, 0),
		timeouts: hosts.reduce((n, h) => n + h.timeouts, 0),
		errors: hosts.reduce((n, h) => n + h.errors, 0),
		hosts,
	}
}

/**
 * the observer of the validation whose rules are being checked, or whose deferred work is being performed
 *
 * @returns {ValidationObserver | undefined} the observer, if the validation has one
 */
export const currentObserver = (): ValidationObserver | undefined => (openScopes.at(-1) ?? runningScope.getStore())?.budget.observer

/**
 * register work to be done when the current validation finishes its synchronous rules
 */
export function deferTask(task: () => Promise<void>): void {
	const scope = openScopes.at(-1)
	if (!scope) throw new Error("deferTask() called outside a validation scope")
	scope.defer({ complete: task })
}

/**
 * register a retrieval, and the work that uses its result, to be done when the current validation finishes its
 * synchronous rules. The retrieval may run concurrently with other tasks' retrievals and completions; the completions
 * run one at a time in registration order
 *
 * @param {() => Promise<T>} retrieve           network work - must not report errors or start nested validations
 * @param {(retrieved: T) => Promise<void>} complete  uses the retrieved result (validation, error reporting)
 */
export function deferRetrieval<T>(retrieve: () => Promise<T>, complete: (retrieved: T) => Promise<void>): void {
	const scope = openScopes.at(-1)
	if (!scope) throw new Error("deferRetrieval() called outside a validation scope")
	scope.defer({ retrieve, complete: complete as (retrieved: unknown) => Promise<void> })
}

/**
 * check, when a traversal is requested by the validation rules, whether the current validation may traverse into
 * another document. Only the depth is checked here: the document is counted against the shared budget by
 * claimTraversal() when its retrieval is performed, so that documents referenced by traversed documents
 * (e.g. Program Information in a schedule) are not starved by the requests made by the outermost document
 *
 * @param {string}  url       the URL of the document to be traversed into
 * @param {boolean} nextPage  the document is the next page of the paginated response being validated (A177 clause 6.9),
 *                            which is at the traversal depth of that response
 * @returns {TraversalRefusal | null} null if the traversal can be scheduled, otherwise the reason it cannot
 */
export function allowTraversal(url: string, nextPage = false): TraversalRefusal | null {
	const scope = openScopes.at(-1)
	if (!scope) return refusal("TRAV000", url, "traversal requested outside a validation")
	const depth = scope.budget.request.maxTraversalDepth
	if (scope.traversalDepth + (nextPage ? 0 : 1) > depth) return refusal("TRAV002", url, `maximum traversal depth (${depth}) reached`)
	return null
}

/**
 * check, when a traversal is requested by the validation rules, whether the same URL has already been requested during
 * this validation. If it has, the repeat is counted against the first request (whose results are reported once) and
 * the caller should not traverse again
 *
 * @param {string} url  the URL of the document to be traversed into
 * @returns {TraversalRequest | undefined} the first request for the URL, with its count of references increased, or
 *                                         undefined if the URL has not been requested before
 */
export function repeatedTraversal(url: string): TraversalRequest | undefined {
	const scope = openScopes.at(-1)
	if (!scope) return undefined
	const first = scope.budget.requested.get(normaliseURL(url))
	if (first) first.references = (first.references ?? 1) + 1
	return first
}

/**
 * record the first request to traverse into a URL, so that later requests for it are counted by repeatedTraversal().
 * A request that is refused because of the traversal depth is not recorded, so the URL can still be traversed when it
 * is referenced from a shallower document
 *
 * @param {string}           url       the URL of the document to be traversed into
 * @param {TraversalRequest} request   records the results of the traversal
 * @param {boolean}          nextPage  the document is the next page of a paginated response (see allowTraversal())
 */
export function recordTraversal(url: string, request: TraversalRequest, nextPage = false): void {
	const scope = openScopes.at(-1)
	if (!scope || allowTraversal(url, nextPage)) return
	request.references = 1
	scope.budget.requested.set(normaliseURL(url), request)
}

/**
 * count a traversed document against the budget of the validation. Call from the deferred task, immediately before
 * the document is retrieved. A URL is only traversed once during a validation, and a repeated URL is not counted
 *
 * @param {string} url  the URL of the document to be retrieved
 * @returns {TraversalRefusal | null} null if the document can be retrieved, otherwise the reason it cannot
 */
export function claimTraversal(url: string): TraversalRefusal | null {
	const scope = runningScope.getStore()
	if (!scope) return refusal("TRAV000", url, "traversal performed outside a validation")
	const key = normaliseURL(url)
	if (scope.budget.traversed.has(key)) return { code: "TRAV001", message: `skipped - ${url} already validated` }
	const limit = scope.budget.request.maxTraversal
	if (scope.budget.documents >= limit) return refusal("TRAV003", url, `maximum number of traversed documents (${limit}) reached`)
	scope.budget.documents++
	scope.budget.traversed.add(key)
	return null
}

export type TraversalRetrieval = SafeFetchResult & { refused?: TraversalRefusal }

/**
 * perform a retrieval once per validation: the first call with a key starts it, and later calls with the same key (in
 * the same validation, including its nested validations) get the same result without retrieving again. Use from the
 * retrieve part of deferRetrieval(). Outside a validation, the retrieval is performed every time
 *
 * @param {string} key                 identifies the retrieval, e.g. a normalised URL
 * @param {() => Promise<T>} retrieve  performs the retrieval. The result is kept until the validation finishes, so it
 *                                     should be small (e.g. digests rather than the content)
 * @param {ValidationHandle} validation the validation the retrieval belongs to, from currentValidation(). Needed when
 *                                     the call is made after the rule that requested it (e.g. once another retrieval
 *                                     has completed), when the current scope may belong to a different validation
 * @returns {Promise<T>} the result of the retrieval
 */
export function sharedRetrieval<T>(key: string, retrieve: () => Promise<T>, validation?: ValidationHandle): Promise<T> {
	const budget = (validation as TraversalBudget | undefined) ?? (runningScope.getStore() ?? openScopes.at(-1))?.budget
	if (!budget) return retrieve()
	let retrieval = budget.retrievals.get(key) as Promise<T> | undefined
	if (!retrieval) {
		retrieval = retrieve()
		budget.retrievals.set(key, retrieval)
	}
	return retrieval
}

/**
 * check, while the validation rules are checked, whether a resource is referenced for the first time in this validation
 * (including its nested validations), so that its checks are reported only once
 *
 * @param {string} kind  the kind of check, e.g. "image"
 * @param {string} url   the URL of the resource
 * @param {ValidationHandle} validation  the validation, when the call is not made while its rules are checked
 * @returns {boolean} true for the first reference to the URL (and outside a validation), false for a repeat
 */
export function firstReference(kind: string, url: string, validation?: ValidationHandle): boolean {
	const budget = (validation as TraversalBudget | undefined) ?? openScopes.at(-1)?.budget
	if (!budget) return true
	const key = `${kind} ${normaliseURL(url)}`
	if (budget.referenced.has(key)) return false
	budget.referenced.add(key)
	return true
}

export { normaliseURL }

/**
 * keep the details of an image for the results, when the validation asks for them (imageDetails, issue #203)
 *
 * @param {string}   url      the URL of the image, which is kept once per validation, or undefined for an inline image
 * @param {Function} details  gives the details. It is only called when they are kept
 */
export function recordImageDetails(url: string | undefined, details: () => ImageDetails): void {
	const budget = (openScopes.at(-1) ?? runningScope.getStore())?.budget
	if (!budget?.request.imageDetails) return
	const key = url == undefined ? `inline ${budget.images.size}` : normaliseURL(url)
	if (!budget.images.has(key)) budget.images.set(key, details())
}

/**
 * set the signature policies defined by the document whose rules are being checked (a service list or service list
 * registry). They replace any policies of the document that traversed into it, and are used by the documents it traverses
 * into
 */
export function setSignaturePolicies(policies: ReadonlyMap<string, SignaturePolicy>): void {
	const scope = openScopes.at(-1)
	if (scope) scope.signaturePolicies = policies
}

/**
 * set the IANA Language Subtag Registry that the language tags of the document whose rules are being checked, and of the
 * documents it traverses into, are checked against (issue #375). Each checker that checks languages sets its own
 *
 * @param {IANAlanguages} languages  the registry, as LoadLanguages() loads it
 */
export function setLanguageRegistry(languages: IANAlanguages): void {
	const scope = openScopes.at(-1)
	if (scope) scope.languages = languages
}

/**
 * the IANA Language Subtag Registry in effect for the document whose rules are being checked
 *
 * @returns {IANAlanguages | undefined} the registry, or undefined when none was set (the language tags are then only
 * checked for their form)
 */
export function languageRegistryInEffect(): IANAlanguages | undefined {
	return (openScopes.at(-1) ?? runningScope.getStore())?.languages
}

/**
 * the signature policies in effect for the document whose rules are being checked: its own, or those of the document that
 * traversed into it
 *
 * @returns {ReadonlyMap<string, SignaturePolicy> | undefined} the policies, or undefined if there are none in effect
 */
export function signaturePoliciesInEffect(): ReadonlyMap<string, SignaturePolicy> | undefined {
	return (openScopes.at(-1) ?? runningScope.getStore())?.signaturePolicies
}

/**
 * set the A177 revision of the document whose rules are being checked, whose market settings apply to its findings
 * (issue #119). A service list, registry or playlist sets its own. A content guide document traversed into from a service
 * list keeps the revision of the service list
 *
 * @param {A177Revision} revision  the revision
 */
export function setDocumentRevision(revision: A177Revision): void {
	const scope = openScopes.at(-1)
	if (scope) scope.revision = revision
}

/**
 * the A177 revision of the document whose rules are being checked (see setDocumentRevision())
 *
 * @returns {A177Revision | undefined} the revision, or undefined when it is not known (yet)
 */
export function documentRevision(): A177Revision | undefined {
	return (openScopes.at(-1) ?? runningScope.getStore())?.revision
}

/**
 * the severity that the market of the current validation gives a code, for the revision of the document whose rules are
 * being checked (issue #119)
 *
 * @param {string} code  the code of a finding
 * @returns {object | undefined} the severity and the id of the market, or undefined when no market changes it
 */
export function marketSeverityOf(code: string): { severity: MarketSeverity; market: string } | undefined {
	const market = currentRequest().market,
		revision = documentRevision()
	if (market == undefined || revision == undefined) return undefined
	const severity = marketSeverity(marketSettings(market, revision), code)
	return severity ? { severity, market } : undefined
}

/**
 * what a code means for the market of the validation, when the market says so (#139)
 *
 * @param {string} code  the code of a finding
 * @returns {MarketFinding | undefined} its description, and the clause it comes from
 */
export function marketFindingOf(code: string): MarketFinding | undefined {
	const market = currentRequest().market,
		findings = market == undefined ? undefined : findMarket(market)?.findings
	return findings && Object.hasOwn(findings, code) ? findings[code] : undefined
}

// identifies a validation (with its nested validations), for sharedRetrieval()
export type ValidationHandle = object

/**
 * the validation whose rules are being checked, or whose deferred work is being performed
 *
 * @returns {ValidationHandle | undefined} the validation, or undefined outside a validation
 */
export function currentValidation(): ValidationHandle | undefined {
	return (openScopes.at(-1) ?? runningScope.getStore())?.budget
}

/**
 * the choices of the validation whose rules are being checked, or whose deferred work is being performed. Every document
 * of a validation, including those it traverses into, has the same choices
 *
 * @returns {Readonly<ValidationRequest>} the choices, which are the defaults outside a validation
 */
export function currentRequest(): Readonly<ValidationRequest> {
	return (openScopes.at(-1) ?? runningScope.getStore())?.budget.request ?? validationRequest()
}

/**
 * the choices of a validation, given its handle (from currentValidation()), or else of the validation whose rules are being
 * checked. Use when the call is made after the rule that requested it, e.g. when a retrieval has completed
 */
export const requestFor = (validation?: ValidationHandle): Readonly<ValidationRequest> => (validation as TraversalBudget | undefined)?.request ?? currentRequest()

/**
 * whether HTTPS certificate chains are checked against signature policies for a validation: the server must enable the
 * check (checkConnectionCertificates), and the request must not turn it off
 */
export const connectionCertificatesChecked = (validation?: ValidationHandle): boolean => policy.checkConnectionCertificates && requestFor(validation).connectionCertificates

/**
 * whether response signatures (X-JWS-Signature) are checked against signature policies for a validation: the server must
 * enable the check (checkResponseSignatures), and the request must not turn it off
 */
export const responseSignaturesChecked = (validation?: ValidationHandle): boolean => policy.checkResponseSignatures && requestFor(validation).responseSignatures

/**
 * whether the document whose rules are being checked is the one the validation was requested for, rather than one it
 * traversed into. Only that document is archived (log_prefix)
 */
export const isOutermostDocument = (): boolean => (openScopes.at(-1)?.depth ?? 0) == 0

/**
 * the retrieve part of a traversal (for deferRetrieval): claim the document against the validation's budget, then
 * retrieve it
 *
 * @param {string} url  the URL of the document to be traversed into
 * @returns {Promise<TraversalRetrieval>} the refusal, or the result of the retrieval
 */
export async function retrieveTraversal(url: string): Promise<TraversalRetrieval> {
	const refused = claimTraversal(url)
	if (refused) return { refused }
	return await safeFetch(url)
}
