/**
 * user_agent.ts
 *
 *  DVB-I-tools
 *  Copyright (c) 2026, Paul Higgs
 *  BSD-2-Clause license, see LICENSE.txt file
 *
 * The User-Agent of the retrievals of a validation (issue #208), in the format of a DVB-I client (A177r8 clause 4.6.2):
 *
 *   DVB-I/A177r8 (; PaulHiggs; DVB-I-Validator; 1.13.46; x64 Linux; DVB-I Tools;) Node.js/26
 *
 * The revision is the one the request asks for, or else the market's, the configuration's or the latest. The names are those
 * of the configuration (fetch.dvbiUserAgent), each replaced by the market's when it gives one (its userAgent parameter). With
 * the revision "none", and for reference data, the User-Agent is the plain one (fetch.userAgent): see userAgent() in
 * globals.ts.
 *
 * This module does not import markets.ts, which uses its checks: a caller gives the market
 */

import { readFileSync } from "fs"
import os from "node:os"
import { join } from "path"

import { A177Revision } from "dvb-i-common/internal/revisions.ts"
import { NODE_PRODUCT, read_string_options, userAgent } from "dvb-i-common/internal/globals.ts"
import { VALIDATOR_ROOT } from "./validator_data_locations.ts"
import type { Market } from "./markets.ts"

// initialise string formatting extensions
import {} from "dvb-i-common/internal/string_extensions.ts"

// the parts that the configuration and a market can give. The others are fixed: the capabilities and the last field are
// reserved for future use, and the software version is that of the validator
export type UserAgentNames = { vendorName: string; modelName: string; familyName: string; hardwareVersion: string }
export type UserAgentSettings = Readonly<UserAgentNames & { revision: string }> // the default revision: "" for the latest

// the revision that asks for a User-Agent that does not identify a DVB-I client
export const NO_REVISION = "none"

const SOFTWARE_VERSION: string = JSON.parse(readFileSync(join(VALIDATOR_ROOT, "package.json"), read_string_options)).version

// the CPU architecture and the name of the operating system. Its version is not given, so that the servers are not told it
const HARDWARE_VERSION = `${os.arch()} ${os.type()}`.replace(/[^\x20-\x7e]|[;()]/g, "").trim() || "unknown"

export const DEFAULT_USER_AGENT_SETTINGS: UserAgentSettings = Object.freeze({
	revision: "",
	vendorName: "PaulHiggs",
	modelName: "DVB-I-Validator",
	familyName: "DVB-I Tools",
	hardwareVersion: HARDWARE_VERSION,
})

// the name of a revision in a request, a market and the configuration: r0 ... r8
const nameOf = (revision: A177Revision): string => `r${revision.level}`
const revisionNamed = (name: string): A177Revision | undefined => A177Revision.all.find((r) => nameOf(r) == name)
export const USER_AGENT_REVISIONS: readonly string[] = Object.freeze(A177Revision.all.map(nameOf))

const normalised = (value: string): string => value.trim().toLowerCase()

/**
 * check a name of the User-Agent, from the configuration or a market. It cannot be empty (A177r8 clause 4.6.2, and for the
 * hardware version ETSI TS 102 796 clause 7.3.2.4), or have characters that would end it or cannot be in a header
 *
 * @returns {string | undefined} what is wrong with it (to follow its name), or undefined when it is valid
 */
export function userAgentNameProblem(value: unknown): string | undefined {
	const valid = typeof value == "string" && value.trim().length > 0 && /^[\x20-\x7e]*$/.test(value) && !/[;()]/.test(value)
	return valid ? undefined : `must be printable ASCII text that is not empty, without ";", "(" or ")"`
}

/**
 * check a default revision, from the configuration or a market: a revision of A177 or "none", in any case
 *
 * @returns {string | undefined} what is wrong with it (to follow its name), or undefined when it is valid
 */
export function userAgentRevisionProblem(value: unknown): string | undefined {
	const valid = typeof value == "string" && (normalised(value) == NO_REVISION || revisionNamed(normalised(value)) != undefined)
	return valid ? undefined : `must be a revision of A177 (${USER_AGENT_REVISIONS.join(", ")}) or "${NO_REVISION}"`
}

// the revisions a request for a market can ask for, as well as "none": those that the market permits
export const permittedUserAgentRevisions = (market: Pick<Market, "permitted"> | undefined): readonly string[] =>
	market?.permitted ? market.permitted.map(nameOf) : USER_AGENT_REVISIONS

/**
 * the revision of a User-Agent when the request does not ask for one: the market's, or else the configuration's (the latest
 * when it has none). When the market does not permit that one, it is the highest that the market permits
 *
 * @param {string} configured  the default revision of the configuration: a revision, "none" or "" for the latest
 * @param {Market} market      the market of the validation, if any
 * @returns {string} the revision, or "none"
 */
export function defaultUserAgentRevision(configured: string, market: Market | undefined): string {
	// a market can give a revision for some of the A177 revisions only: the one for the highest is used
	const ofMarket = (market?.permitted ?? A177Revision.all).map((r) => market?.settings(r).parameters.userAgent.revision).findLast((revision) => revision != undefined)
	if (ofMarket) return normalised(ofMarket)
	const revision = normalised(configured) || nameOf(A177Revision.latest)
	if (revision == NO_REVISION) return revision
	const permitted = permittedUserAgentRevisions(market)
	return permitted.includes(revision) ? revision : permitted.at(-1)!
}

export type ChosenRevision = { uaRevision: string; parseErr?: undefined } | { uaRevision?: undefined; parseErr: string[] }

/**
 * the revision of the User-Agent of a validation
 *
 * @param {string} value       the revision the request asks for, if any
 * @param {string} configured  the default revision of the configuration
 * @param {Market} market      the market of the validation, if any
 * @returns {ChosenRevision} the revision ("r6") or "none", or why the value cannot be used: it is not a revision, or not one
 *                           that the market permits
 */
export function chooseUserAgentRevision(value: string | undefined, configured: string, market: Market | undefined): ChosenRevision {
	if (value == undefined || value.trim().length == 0) return { uaRevision: defaultUserAgentRevision(configured, market) }
	const uaRevision = normalised(value)
	if (uaRevision == NO_REVISION) return { uaRevision }
	if (!revisionNamed(uaRevision))
		return { parseErr: [`the User-Agent revision ${value.quote()} is not a revision of A177: the revisions are ${USER_AGENT_REVISIONS.join(", ")}, or ${NO_REVISION.quote()}`] }
	const permitted = permittedUserAgentRevisions(market)
	if (!permitted.includes(uaRevision))
		return { parseErr: [`the revision ${uaRevision} is not permitted by the market ${market!.id}: the permitted revisions are ${permitted.join(", ")}`] }
	return { uaRevision }
}

/**
 * the User-Agent of the retrievals of a validation
 *
 * @param {string}            uaRevision  the revision, from chooseUserAgentRevision()
 * @param {UserAgentSettings} settings    the names of the configuration
 * @param {Market}            market      the market of the validation, if any, whose names replace them
 * @returns {string} the value of the header
 */
export function validationUserAgent(uaRevision: string, settings: UserAgentSettings, market: Market | undefined): string {
	const revision = revisionNamed(uaRevision)
	if (!revision) return userAgent()
	// the settings of a market are for an A177 revision: here that of the User-Agent, as the document's is not known yet
	const names: UserAgentNames = { ...settings, ...market?.settings(revision).parameters.userAgent }
	const fields = [names.vendorName, names.modelName, SOFTWARE_VERSION, names.hardwareVersion, names.familyName].map((field) => field.trim())
	return `DVB-I/A177${nameOf(revision)} (; ${fields.join("; ")};) ${NODE_PRODUCT}`
}
