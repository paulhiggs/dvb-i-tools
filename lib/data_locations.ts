/**
 * data_locations.ts
 *
 *  DVB-I-tools
 *  Copyright (c) 2021-2026, Paul Higgs
 *  BSD-2-Clause license, see LICENSE.txt file
 *
 * the paths and URLs of the reference data that the validator and the service list registry share (dvb-i-common, issue #313):
 * the languages, the countries and the genres. The validator's own are in validator_data_locations.ts. Each path is in the
 * folder of its package (the parent of lib/), so it is found whatever the current working directory is
 */

import { join } from "path"

// the folder of this package: the parent of lib/
const COMMON_ROOT: string = join(import.meta.dirname, "..")

export const REPO_RAW: string = "https://raw.githubusercontent.com/paulhiggs/dvb-i-tools/main/"
export const DVB_METADATA: string = "https://dvb.org/metadata/"

// a file of reference data, and where it is published (loaded with --urls)
export type DataLocation = { file: string; url?: string }

const resources: string = "res",
	subdirDVBI: string = join(resources, "dvbi"),
	subdirISO: string = join(resources, "iso"),
	subdirTVA: string = join(resources, "tva")

const idISO3166: string = "iso3166-countries.json"
export const ISO3166: DataLocation = { file: join(COMMON_ROOT, subdirISO, idISO3166), url: `${REPO_RAW}${subdirISO}/${idISO3166}` }

const languagesFilename: string = "language-subtag-registry"
export const IANA_Subtag_Registry: DataLocation = {
	file: join(COMMON_ROOT, resources, "iana", languagesFilename),
	url: `https://www.iana.org/assignments/language-subtag-registry/${languagesFilename}`,
}

// the genres: the ContentCS and FormatCS of TV-Anytime, and the ContentSubjectCS of DVB
const idTVA_ContentCS: string = "ContentCS.xml"
export const TVA_ContentCS: DataLocation = { file: join(COMMON_ROOT, subdirTVA, idTVA_ContentCS), url: `${REPO_RAW}${subdirTVA}/${idTVA_ContentCS}` }

const idTVA_FormatCS: string = "FormatCS.xml"
export const TVA_FormatCS: DataLocation = { file: join(COMMON_ROOT, subdirTVA, idTVA_FormatCS), url: `${REPO_RAW}${subdirTVA}/${idTVA_FormatCS}` }

const idDVB_ContentSubjectCS: string = "DVBContentSubjectCS-2019.xml"
export const DVBI_ContentSubject: DataLocation = { file: join(COMMON_ROOT, subdirDVBI, idDVB_ContentSubjectCS), url: `${DVB_METADATA}cs/2019/${idDVB_ContentSubjectCS}` }
