/**
 * boundaries.ts
 *
 *  DVB-I-tools
 *  Copyright (c) 2026, Paul Higgs
 *  BSD-2-Clause license, see LICENSE.txt file
 *
 * checks the boundaries of the packages that issue #313 publishes, from the imports of the modules:
 * - dvb-i-common: the modules that the validator and the service list registry share (COMMON)
 * - dvb-i-slepr: the service list registry (lib/slepr.ts)
 * - dvb-i-validator: what createValidator() (lib/create_validator.ts) reaches, apart from the common modules
 * - the server, which is not published (SERVER)
 *
 * A common module may only import common modules, the registry only common modules, and the validator neither the registry
 * nor the server. Each package may only use the npm packages listed for it, and every module belongs to one of them: a new
 * module that createValidator() does not reach is added to COMMON or SERVER. An import of a type counts, as the declarations
 * of a published package refer to it.
 *
 * Run by `npm run lint`: node tools/boundaries.ts
 */

import { existsSync, readdirSync, readFileSync } from "node:fs"
import { builtinModules } from "node:module"
import { dirname, join, relative, resolve } from "node:path"

const ROOT = resolve(import.meta.dirname, "..")

// the modules of dvb-i-common: the definitions, the reference data that the registry loads too, and the helpers they use
const COMMON = [
	"libxml2-wasm-extensions.ts",
	"libxml2-wasm-extensions-globals.d.ts",
	"lib/CTA_definitions.ts",
	"lib/DVB-I_definitions.ts",
	"lib/DVB_definitions.ts",
	"lib/HbbTV_definitions.ts",
	"lib/IANA_languages.ts",
	"lib/ISO_countries.ts",
	"lib/MIME_checks.ts",
	"lib/MPEG7_definitions.ts",
	"lib/TVA_definitions.ts",
	"lib/classification_scheme.ts",
	"lib/reference_data_loaders.ts",
	"lib/data_locations.ts",
	"lib/globals.ts",
	"lib/image_variant_definitions.ts",
	"lib/pattern_checks.ts",
	"lib/problem_reporter.ts",
	"lib/revisions.ts",
	"lib/slr_query.ts",
	"lib/string_extensions.ts",
	"lib/string_extensions-globals.d.ts",
	"lib/utils.ts",
]
const SLEPR = "lib/slepr.ts"
const VALIDATOR_ENTRY = "lib/create_validator.ts"
// the modules of the server: its entry points, the configuration, the Express application and its pages
const SERVER = [
	"all-in-one.ts",
	"csr.ts",
	"check-testsuite.ts",
	"express-extensions-globals.d.ts",
	"lib/HTML.ts",
	"lib/JSON_results.ts",
	"lib/app.ts",
	"lib/archive_prefix.ts",
	"lib/cluster_restart.ts",
	"lib/command_line.ts",
	"lib/config.ts",
	"lib/config_file.ts",
	"lib/market_description.ts",
	"lib/market_images.ts",
	"lib/progress.ts",
	"lib/request_logging.ts",
	"lib/robots.ts",
	"lib/routes/check.ts",
	"lib/routes/image.ts",
	"lib/routes/info.ts",
	"lib/routes/request_handling.ts",
	"lib/routes/slepr.ts",
	"lib/routes/validate.ts",
	"lib/server.ts",
	"lib/server_root.ts",
	"lib/services.ts",
	"lib/spam_disruptions.ts",
	"lib/ui.ts",
	"lib/validator.ts",
]
// the npm packages that each package may use. The server may use any
const COMMON_PACKAGES = ["@datastructures-js/binary-search-tree", "chalk", "libxml2-wasm", "sync-fetch"]
const VALIDATOR_PACKAGES = [...COMMON_PACKAGES, "sharp", "xml-formatter"]

type Imports = { modules: string[]; packages: string[] }

const BUILTIN = new Set(builtinModules)
const IMPORT = /^\s*(?:import|export)\s+(?:type\s+)?(?:[^'"]*?\sfrom\s+)?["']([^"']+)["']|import\(\s*["']([^"']+)["']\s*\)/gm
const packageName = (specifier: string): string =>
	specifier
		.split("/")
		.slice(0, specifier.startsWith("@") ? 2 : 1)
		.join("/")

const cache = new Map<string, Imports>()
// the modules (relative to the repository) and the npm packages that a module imports
function importsOf(module: string): Imports {
	let found = cache.get(module)
	if (found) return found
	found = { modules: [], packages: [] }
	for (const match of readFileSync(join(ROOT, module), "utf8").matchAll(IMPORT)) {
		const specifier = match[1] ?? match[2]
		if (specifier.startsWith(".")) {
			const target = relative(ROOT, resolve(ROOT, dirname(module), specifier)).replace(/\\/g, "/")
			if (existsSync(join(ROOT, target))) found.modules.push(target)
		} else if (!specifier.startsWith("node:") && !BUILTIN.has(specifier)) found.packages.push(packageName(specifier))
	}
	cache.set(module, found)
	return found
}

// every module that a module reaches, and the module it is first reached from
function reach(entries: string[]): Map<string, string | undefined> {
	const from = new Map<string, string | undefined>(entries.map((entry) => [entry, undefined]))
	const queue = [...entries]
	while (queue.length > 0) {
		const module = queue.shift()!
		for (const target of importsOf(module).modules)
			if (!from.has(target)) {
				from.set(target, module)
				queue.push(target)
			}
	}
	return from
}

// the chain of imports from an entry to a module, for the message
function chain(from: Map<string, string | undefined>, module: string): string {
	const modules: string[] = []
	for (let m: string | undefined = module; m != undefined; m = from.get(m)) modules.unshift(m)
	return modules.join(" -> ")
}

const problems: string[] = []
const common = new Set(COMMON),
	server = new Set(SERVER)

// each import that crosses a boundary is reported once, where it is made, with the chain of imports that reaches it. The
// modules it brings in are not reported as well
const crossing = (from: Map<string, string | undefined>, allowed: (target: string) => boolean, what: string) => {
	for (const module of from.keys())
		if (allowed(module)) for (const target of importsOf(module).modules) if (!allowed(target)) problems.push(`${what}: ${chain(from, module)} -> ${target}`)
}
// a common module imports only common modules, and the registry only common modules
crossing(reach(COMMON), (module) => common.has(module), "a common module imports a module that is not common")
crossing(reach([SLEPR]), (module) => module == SLEPR || common.has(module), "the registry imports a module that is not common")
// the validator imports neither the registry nor the server
const fromValidator = reach([VALIDATOR_ENTRY])
crossing(fromValidator, (module) => module != SLEPR && !server.has(module), "the validator imports the registry or a module of the server")
const validator = new Set([...fromValidator.keys()].filter((module) => !common.has(module) && !server.has(module) && module != SLEPR))

// the npm packages of each package
const packageProblems = (modules: Iterable<string>, allowed: string[], what: string) => {
	for (const module of modules)
		for (const name of importsOf(module).packages)
			if (!allowed.includes(name)) problems.push(`${module} (${what}) imports ${JSON.stringify(name)}, which is not one of the packages of ${what}: ${allowed.join(", ")}`)
}
packageProblems(common, COMMON_PACKAGES, "dvb-i-common")
packageProblems([SLEPR], COMMON_PACKAGES, "dvb-i-slepr")
packageProblems(validator, VALIDATOR_PACKAGES, "dvb-i-validator")

// every module belongs to one package, and to only one
const sourceFiles = (folder: string): string[] =>
	readdirSync(join(ROOT, folder))
		.filter((file) => file.endsWith(".ts"))
		.map((file) => (folder == "." ? file : `${folder}/${file}`))
for (const module of [".", "lib", "lib/routes"].flatMap(sourceFiles)) {
	const packages = [common.has(module) && "dvb-i-common", module == SLEPR && "dvb-i-slepr", validator.has(module) && "dvb-i-validator", server.has(module) && "the server"].filter(
		(name) => name
	)
	if (packages.length == 0) problems.push(`${module} is in no package: add it to COMMON or SERVER of tools/boundaries.ts, or import it from the validator`)
	else if (packages.length > 1) problems.push(`${module} is in ${packages.join(" and ")}`)
}
for (const module of [...COMMON, ...SERVER]) if (!existsSync(join(ROOT, module))) problems.push(`${module}, listed in tools/boundaries.ts, does not exist`)

if (problems.length > 0) {
	console.error(problems.join("\n"))
	process.exit(1)
}
console.log(`package boundaries: dvb-i-common ${common.size} modules, dvb-i-slepr 1, dvb-i-validator ${validator.size}, the server ${server.size}`)
