/**
 * all-in-one.ts
 *
 *  DVB-I-tools
 *  Copyright (c) 2021-2026, Paul Higgs
 *  BSD-2-Clause license, see LICENSE.txt file
 *
 * runner for all three DVB-I V&V tools: node all-in-one.ts [options]. The packages are resolved from their sources, with or
 * without node --conditions=source (source_condition.ts), and the server is in lib/all_in_one_main.ts
 */
import { addSourceCondition } from "./lib/source_condition.ts"

addSourceCondition()
await import("./lib/all_in_one_main.ts")
