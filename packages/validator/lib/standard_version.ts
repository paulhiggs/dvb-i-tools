/**
 * standard_version.ts
 *
 *  DVB-I-tools
 *  Copyright (c) 2026, Paul Higgs
 *  BSD-2-Clause license, see LICENSE.txt file
 *
 * The DVB-I standard version that a service list is compatible with (A177r8 clause 4.6.1), signalled in the URL of the
 * service list (clause 4.6.1.2, issue #232), in the list itself (ServiceList.StandardVersion, clause 4.6.1.3) and in the
 * offering of a registry (ServiceListURI@standardVersion, clause 4.6.1.4, issue #233)
 */

import type { XmlElement } from "libxml2-wasm"

import { dvbi } from "dvb-i-common/internal/DVB-I_definitions.ts"
import ErrorList, { INFORMATION, WARNING } from "./error_list.ts"
import { isHTTPURL } from "dvb-i-common/internal/pattern_checks.ts"
import type { A177Revision } from "dvb-i-common/internal/revisions.ts"
import { a177versionFromURN, isA177specification_URN } from "./sl_data_versions.ts"

// initialise string formatting extensions
import {} from "dvb-i-common/internal/string_extensions.ts"

const STANDARD_VERSION_URN = "urn:dvb:metadata:dvbi:standardversion"

/**
 * the DVB-I standard version in the path of a service list URL, https://<base_URL>/v<standard_version>/servicelist: the last
 * path segment of the form v<N>
 *
 * @param {string} url  the URL of the service list
 * @returns {number | undefined} the standard version, or undefined when the URL has none
 */
export function urlStandardVersion(url: string): number | undefined {
	let path: string
	try {
		path = new URL(url).pathname
	} catch {
		return undefined
	}
	const versions = path
		.split("/")
		.map((segment) => /^v(\d+)$/.exec(segment))
		.filter((match) => match != null)
	return versions.length > 0 ? parseInt(versions[versions.length - 1]![1], 10) : undefined
}

// the revision of A177 of a standard version of table 1c (unknown for a version that is not in it)
export const standardVersionRevision = (version: number): A177Revision => a177versionFromURN(`${STANDARD_VERSION_URN}:${version}`)

// whether a standard version is one of table 1c
export const isStandardVersion = (version: number): boolean => isA177specification_URN(`${STANDARD_VERSION_URN}:${version}`)

/**
 * compare the DVB-I standard version in the URL of a service list with the service list (A177r8 clause 4.6.1.2): "a
 * server shall always return a Service List compatible with the DVB-I standard version signalled in the Service List URL",
 * and "the XML namespaces used in a Service List ... shall be consistent with the DVB-I standard version signalled for that
 * Service List" (clause 4.6.1.1)
 *
 * @param {string}       url          the URL the service list was requested with
 * @param {XmlElement}   ServiceList  the root element of the service list
 * @param {A177Revision} revision     the revision of A177 of the service list, from its namespace
 * @param {ErrorList}    errs         where the findings are reported
 */
export function checkUrlStandardVersion(url: string | undefined, ServiceList: XmlElement, revision: A177Revision, errs: ErrorList): void {
	if (!url || !isHTTPURL(url)) return

	const version = urlStandardVersion(url)
	if (version == undefined) {
		errs.addError({
			type: INFORMATION,
			code: "REQ015",
			message: `the URL of the service list (${url.quote()}) does not signal the DVB-I standard version it is compatible with (/v<standard_version>/)`,
			line: ServiceList.line,
			key: "standard version",
			clause: "A177r8 clause 4.6.1.2",
			description:
				"A Service List URL should use the format https://<base_URL>/v<standard_version>/servicelist, so that a client can determine the DVB-I standard version the Service List is compatible with before downloading it. A client may handle a Service List whose URL does not follow it as compatible with A177r6.",
		})
		return
	}
	if (!isStandardVersion(version)) {
		errs.addError({
			type: WARNING,
			code: "REQ016",
			message: `v${version} in the URL of the service list (${url.quote()}) is not a DVB-I standard version`,
			line: ServiceList.line,
			key: "standard version",
			clause: "A177r8 clause 4.6.1.2, table 1c",
			description:
				"The standard_version of a Service List URL is a positive integer representing the DVB-I standard version the Service List is compatible with, as defined in table 1c.",
		})
		return
	}

	const urlRevision = standardVersionRevision(version)
	if (revision.known && urlRevision.known && revision != urlRevision)
		errs.addError({
			code: "REQ013",
			message: `the URL of the service list (${url.quote()}) signals DVB-I standard version ${version}, but the namespace of the service list is of A177r${revision}`,
			line: ServiceList.line,
			key: "standard version",
			clause: "A177r8 clause 4.6.1.1, 4.6.1.2",
			description:
				"For a Service List with a URL in this format, a server shall always return a Service List compatible with the DVB-I standard version signalled in the URL, and the XML namespaces used in a Service List shall be consistent with the DVB-I standard version signalled for it.",
		})

	const StandardVersions: XmlElement[] = []
	ServiceList.forEachNamedChildElement(dvbi.e_StandardVersion, (StandardVersion) => StandardVersions.push(StandardVersion))
	if (StandardVersions.length > 0 && !StandardVersions.some((StandardVersion) => a177versionFromURN(StandardVersion.content.trim()) == urlRevision))
		errs.addError({
			code: "REQ014",
			message: `the URL of the service list (${url.quote()}) signals DVB-I standard version ${version}, which is not one of the ${dvbi.e_StandardVersion.elementize()} of the service list`,
			fragments: StandardVersions,
			key: "standard version",
			clause: "A177r8 clause 4.6.1.2, 4.6.1.3",
			description:
				"A server shall always return a Service List compatible with the DVB-I standard version signalled in its URL. ServiceList.StandardVersion lists the DVB-I standard versions that the Service List is compatible with.",
		})
}
