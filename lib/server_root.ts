/**
 * server_root.ts
 *
 *  DVB-I-tools
 *  Copyright (c) 2026, Paul Higgs
 *  BSD-2-Clause license, see LICENSE.txt file
 *
 * the folder of the server: the parent of lib/, with its package.json, its configuration files, icon/ and registries/
 * (issue #313), and the master registry document that it answers /query from by default. The libraries have their own
 * (COMMON_ROOT in data_locations.ts, VALIDATOR_ROOT in validator_data_locations.ts). It is in a module that imports no other
 * module of the server, as the modules of the pages and of the configuration import it, and each other
 */

import { readFileSync } from "fs"
import { join } from "path"

import { repositoryFiles } from "dvb-i-common/internal/data_locations.ts"
import type { DataLocation } from "dvb-i-common/internal/data_locations.ts"

export const SERVER_ROOT: string = join(import.meta.dirname, "..")

// the release tag of the server's version, v<version>: the packages have their own (packageTag() in data_locations.ts)
const SERVER_TAG: string = `v${JSON.parse(readFileSync(join(SERVER_ROOT, "package.json"), "utf-8")).version}`

// SLEPR == Service List Entry Point Registry: the registry document of the server, from the repository's files at the release
// tag of the server's version with --urls
const SLEPR_File: string = "slepr-main.xml"
export const Default_SLEPR: DataLocation = { file: join(SERVER_ROOT, "registries", SLEPR_File), url: `${repositoryFiles(SERVER_TAG, "registries/")}${SLEPR_File}` }
