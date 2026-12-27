/**
 * csr.ts
 *
 *  DVB-I-tools
 *  Copyright (c) 2021-2026, Paul Higgs
 *  BSD-2-Clause license, see LICENSE.txt file
 *
 * A standalone runner for a service list entry point registry (SLEPR) that can be used as a Central Service List Registry
 * (CSR): node csr.ts [options]. The packages are resolved from their sources, with or without node --conditions=source
 * (source_condition.ts), and the server is in lib/csr_main.ts
 */
import { addSourceCondition } from "./lib/source_condition.ts"

addSourceCondition()
await import("./lib/csr_main.ts")
