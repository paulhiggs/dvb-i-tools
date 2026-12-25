/**
 * slr_data_versions.ts
 *
 *  DVB-I-tools
 *  Copyright (c) 2021-2026, Paul Higgs
 *  BSD-2-Clause license, see LICENSE.txt file
 *
 * version related checks
 */

import process from "process"

import chalk from "chalk"
import { XmlDocument } from "libxml2-wasm"

import { StandardStatus } from "dvb-i-common/internal/globals.ts"
import { slVersions, dvbisld } from "dvb-i-common/internal/DVB-I_definitions.ts"
import type { A177Revision, TVARevision } from "dvb-i-common/internal/revisions.ts"
import { DVBI_ServiceListRegistrySchema, schemaURL } from "./validator_data_locations.ts"
import { readmyfile } from "dvb-i-common/internal/utils.ts"
import { MARKET_DEFAULTS } from "./markets.ts"
import type { MarketSettings } from "./markets.ts"

import type { LoadOptions } from "dvb-i-common/internal/globals.ts"

// a schema, and the revision of the specification it belongs to (an A177Revision or a TVARevision)
export type LoadedVersionInfo<V extends A177Revision | TVARevision = A177Revision> = {
	namespace: string
	version: V
	filename: string
	schema?: XmlDocument
	status: number
	specVersion?: string
	URN?: string
}

const SchemaVersions: LoadedVersionInfo[] = [
	// schema property is loaded from specified filename
	{
		namespace: dvbisld.A177r8_Namespace,
		version: slVersions.r8,
		filename: DVBI_ServiceListRegistrySchema.r8.file,
		schema: undefined,
		status: StandardStatus.CURRENT,
		specVersion: "A177r8",
		URN: "urn:dvb:metadata:dvbi:standardversion:8",
	},
	{
		namespace: dvbisld.A177r7_Namespace,
		version: slVersions.r7,
		filename: DVBI_ServiceListRegistrySchema.r7.file,
		schema: undefined,
		status: StandardStatus.OLD,
		specVersion: "A177r7",
		URN: "urn:dvb:metadata:dvbi:standardversion:7",
	},
	{
		namespace: dvbisld.A177r6_Namespace,
		version: slVersions.r6,
		filename: DVBI_ServiceListRegistrySchema.r6.file,
		schema: undefined,
		status: StandardStatus.ETSI,
		specVersion: "A177r6",
		URN: "urn:dvb:metadata:dvbi:standardversion:6",
	},
	{
		namespace: dvbisld.A177r5_Namespace,
		version: slVersions.r5,
		filename: DVBI_ServiceListRegistrySchema.r5.file,
		schema: undefined,
		status: StandardStatus.OLD,
		specVersion: "A177r5",
	},
	{
		namespace: dvbisld.A177r4_Namespace,
		version: slVersions.r4,
		filename: DVBI_ServiceListRegistrySchema.r4.file,
		schema: undefined,
		status: StandardStatus.OLD,
		specVersion: "A177r4",
	},
	{
		namespace: dvbisld.A177r3_Namespace,
		version: slVersions.r3,
		filename: DVBI_ServiceListRegistrySchema.r3.file,
		schema: undefined,
		status: StandardStatus.OLD,
		specVersion: "A177r3",
	},
	{
		namespace: dvbisld.A177r2_Namespace,
		version: slVersions.r2,
		filename: DVBI_ServiceListRegistrySchema.r2.file,
		schema: undefined,
		status: StandardStatus.OLD,
		specVersion: "A177r2",
	},
	{
		namespace: dvbisld.A177r1_Namespace,
		version: slVersions.r1,
		filename: DVBI_ServiceListRegistrySchema.r1.file,
		schema: undefined,
		status: StandardStatus.ETSI,
		specVersion: "A177r1",
	},
	{
		namespace: dvbisld.A177_Namespace,
		version: slVersions.r0,
		filename: DVBI_ServiceListRegistrySchema.r0.file,
		schema: undefined,
		status: StandardStatus.OLD,
		specVersion: "A177",
	},
]

/**
 * determine the schema version (and hence the specificaion version) in use
 *
 * @param {string} namespace     The namespace used in defining the schema
 * @returns {number} Representation of the schema version or error code if unknown
 */
export const SLR_SchemaVersion = (namespace: string): A177Revision => {
	const x = SchemaVersions.find((ver) => ver.namespace == namespace)
	return x ? x.version : slVersions.unknown
}

/**
 * determine the DVB Bluebook version for the specified schema namespace
 *
 * @param {number} version     The specification version used in defining the schema
 * @returns {string} Version of the DVB A177 specification where namespace is defined
 */
export const SLR_SchemaSpecVersion = (version: A177Revision): string => {
	const x = SchemaVersions.find((ver) => ver.version == version)
	return x ? x.specVersion || "unknown" : `r(${version})`
}

/**
 * the schema for a service list registry namespace: the market's, when it gives one for the revision (issue #119),
 * otherwise A177's
 *
 * @param {string}         namespace  The schema namespace
 * @param {MarketSettings} market     The settings of the market for the revision of the document (default none)
 * @returns {LoadedVersionInfo} the schema corresponding to the namespace
 */
export function SLR_GetSchema(namespace: string, market: MarketSettings = MARKET_DEFAULTS): LoadedVersionInfo | undefined {
	const version = SchemaVersions.find((s) => s.namespace == namespace)
	const schema = market.schemas.serviceListRegistry
	return version && schema ? { ...version, filename: schema.filename, schema: schema.schema } : version
}

let SLRschemasLoaded = false
export function LoadSLRschemas(opts: LoadOptions): void {
	if (SLRschemasLoaded) return
	SLRschemasLoaded = true
	// TODO: implement useURLs and async options to load from URL rather than local file
	if (opts.verbose) console.log(chalk.yellow.underline("loading service list registry schemas..."))
	SchemaVersions.forEach((version) => {
		if (opts.verbose) process.stdout.write(chalk.yellow(`..loading ${version.version} ${version.namespace} from ${version.filename} `))
		const buf = readmyfile(version.filename, {}) as Buffer
		if (buf) version.schema = XmlDocument.fromBuffer(buf, { url: schemaURL(version.filename) })
		if (opts.verbose) process.stdout.write(`${version.schema ? chalk.green("OK") : chalk.red.bold("FAIL")}\n`)
	})
}
