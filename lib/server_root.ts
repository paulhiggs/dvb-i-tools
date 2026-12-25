/**
 * server_root.ts
 *
 *  DVB-I-tools
 *  Copyright (c) 2026, Paul Higgs
 *  BSD-2-Clause license, see LICENSE.txt file
 *
 * the folder of the server: the parent of lib/, with its package.json, its configuration files and icon/ (issue #313). The
 * libraries have their own (COMMON_ROOT in data_locations.ts, VALIDATOR_ROOT in validator_data_locations.ts). It is in a module
 * that imports nothing but path, as the modules of the pages and of the configuration import it, and each other
 */

import { join } from "path"

export const SERVER_ROOT: string = join(import.meta.dirname, "..")
