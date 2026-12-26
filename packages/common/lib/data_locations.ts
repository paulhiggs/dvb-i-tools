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

import { readFileSync } from "fs"
import { join } from "path"

// the folder of this package: the parent of lib/
const COMMON_ROOT: string = join(import.meta.dirname, "..")

/**
 * the files of a folder of the repository at a release tag, which --urls reads (issue #313). A tag is used, not main, so that a
 * version reads the files it was released with, wherever they are in a later version. Each package reads its own at the tag of
 * its version (packageTag()), and the server its own at v<version>. Between two releases, main has the version of the previous
 * one, so a file added or moved since it is read with --urls once it is released
 *
 * @param tag     the release tag
 * @param folder  the folder of the repository, ending with /
 * @returns the URL that the files of the folder are under
 */
export const repositoryFiles = (tag: string, folder: string): string => `https://raw.githubusercontent.com/paulhiggs/dvb-i-tools/${tag}/${folder}`

/**
 * the release tag of a package: <name>@<version>, which the publishing of its version makes (.github/workflows/packages.yml)
 *
 * @param packageRoot  the folder of the package, with its package.json
 * @returns the tag of the version of the package
 */
export function packageTag(packageRoot: string): string {
	const { name, version } = JSON.parse(readFileSync(join(packageRoot, "package.json"), "utf-8"))
	return `${name}@${version}`
}

// the files of this package in the repository
const COMMON_RAW: string = repositoryFiles(packageTag(COMMON_ROOT), "packages/common/")
export const DVB_METADATA: string = "https://dvb.org/metadata/"

// a file of reference data, and where it is published (loaded with --urls)
export type DataLocation = { file: string; url?: string }

const resources: string = "res",
	subdirDVBI: string = join(resources, "dvbi"),
	subdirISO: string = join(resources, "iso"),
	subdirTVA: string = join(resources, "tva")

const idISO3166: string = "iso3166-countries.json"
export const ISO3166: DataLocation = { file: join(COMMON_ROOT, subdirISO, idISO3166), url: `${COMMON_RAW}${subdirISO}/${idISO3166}` }

const languagesFilename: string = "language-subtag-registry"
export const IANA_Subtag_Registry: DataLocation = {
	file: join(COMMON_ROOT, resources, "iana", languagesFilename),
	url: `https://www.iana.org/assignments/language-subtag-registry/${languagesFilename}`,
}

// the genres: the ContentCS and FormatCS of TV-Anytime, and the ContentSubjectCS of DVB
const idTVA_ContentCS: string = "ContentCS.xml"
export const TVA_ContentCS: DataLocation = { file: join(COMMON_ROOT, subdirTVA, idTVA_ContentCS), url: `${COMMON_RAW}${subdirTVA}/${idTVA_ContentCS}` }

const idTVA_FormatCS: string = "FormatCS.xml"
export const TVA_FormatCS: DataLocation = { file: join(COMMON_ROOT, subdirTVA, idTVA_FormatCS), url: `${COMMON_RAW}${subdirTVA}/${idTVA_FormatCS}` }

const idDVB_ContentSubjectCS: string = "DVBContentSubjectCS-2019.xml"
export const DVBI_ContentSubject: DataLocation = { file: join(COMMON_ROOT, subdirDVBI, idDVB_ContentSubjectCS), url: `${DVB_METADATA}cs/2019/${idDVB_ContentSubjectCS}` }
