/**
 * knip.ts
 *
 *  DVB-I-tools
 *  Copyright (c) 2026, Paul Higgs
 *  BSD-2-Clause license, see LICENSE.txt file
 *
 * runs knip (npm run knip) without the raw transfer of its parser, oxc-parser, which allocates an ArrayBuffer of 6 GiB for each
 * file it reads in that way (BLOCK_SIZE 2 GiB and BLOCK_ALIGN 4 GiB), and uses only a small part of it. Linux reserves that
 * memory without committing it, but Windows commits all of it, so the allocation fails ("Array buffer allocation failed") on a
 * machine with less than 6 GiB of its commit limit free. Without raw transfer, knip finds the same, a little more slowly.
 * KNIP_DISABLE_RAW_TRANSFER set in the environment is kept, so KNIP_DISABLE_RAW_TRANSFER=0 turns raw transfer on again
 */
import { createRequire } from "node:module"
import { dirname, join } from "node:path"
import { pathToFileURL } from "node:url"

process.env.KNIP_DISABLE_RAW_TRANSFER ??= "1"

// knip's command, which its package does not export: bin/knip.js, beside the dist/ of its entry point
const knipRoot = dirname(dirname(createRequire(import.meta.url).resolve("knip")))
await import(pathToFileURL(join(knipRoot, "bin", "knip.js")).href)
