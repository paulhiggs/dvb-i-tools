/**
 * build.ts
 *
 *  DVB-I-tools
 *  Copyright (c) 2026, Paul Higgs
 *  BSD-2-Clause license, see LICENSE.txt file
 *
 * builds the package in the current folder for publishing (issue #313): its script "build" runs it
 * - removes dist/, so that a module that was removed leaves nothing behind
 * - compiles lib/ to dist/ with tsconfig.build.json: the JavaScript, the declarations and the source maps
 * - copies the repository's LICENSE.txt into the package, which npm publishes with it
 *
 * The packages are built in the order of the workspaces (npm run build), as the validator and the registry
 * are compiled against the declarations of dvb-i-common, as a project that installs them is.
 */

import { spawnSync } from "child_process"
import { copyFileSync, existsSync, rmSync } from "fs"
import { createRequire } from "module"
import { join } from "path"

const ROOT: string = join(import.meta.dirname, "..", "..")
const packageFolder: string = process.cwd()

if (!existsSync(join(packageFolder, "tsconfig.build.json"))) {
	console.error(`${packageFolder} is not a package: it has no tsconfig.build.json`)
	process.exit(1)
}

rmSync(join(packageFolder, "dist"), { recursive: true, force: true })

const tsc: string = createRequire(join(ROOT, "package.json")).resolve("typescript/bin/tsc")
const result = spawnSync(process.execPath, [tsc, "-p", "tsconfig.build.json"], { cwd: packageFolder, stdio: "inherit" })
if (result.status !== 0) process.exit(result.status ?? 1)

copyFileSync(join(ROOT, "LICENSE.txt"), join(packageFolder, "LICENSE.txt"))
