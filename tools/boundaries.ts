/**
 * boundaries.ts
 *
 *  DVB-I-tools
 *  Copyright (c) 2026, Paul Higgs
 *  BSD-2-Clause license, see LICENSE.txt file
 *
 * checks the boundaries of the packages that issue #313 publishes, from the imports of their modules:
 * - dvb-i-common (packages/common): the modules that the validator and the service list registry share
 * - dvb-i-validator (packages/validator): what createValidator() (lib/create_validator.ts) reaches, apart from the common modules
 * - dvb-i-slepr (packages/slepr): the service list registry
 * - the server, which is not published: the modules of the root, lib/ and lib/routes/
 *
 * A module of a package imports the modules of its own package by a relative path, and those of another package by its name
 * (dvb-i-common/internal/globals.ts), and only of the packages that its package.json depends on: dvb-i-common imports none,
 * and the validator and the registry only dvb-i-common. Each package uses only the npm packages of its package.json, every
 * module of the validator is reached by createValidator(), and no module reaches into the folder of a package by a relative
 * path. An import of a type counts, as the declarations of a published package refer to it. A module imported for what it
 * adds is imported with no list (import "x"), as the build leaves out an import of an empty list (import {} from "x").
 *
 * Run by `npm run lint`: node tools/boundaries.ts
 */

import { existsSync, readdirSync, readFileSync } from "node:fs"
import { builtinModules } from "node:module"
import { dirname, join, relative, resolve } from "node:path"

const ROOT = resolve(import.meta.dirname, "..")
const PACKAGES = ["common", "validator", "slepr"]
const VALIDATOR_ENTRY = "packages/validator/lib/create_validator.ts"
// the folders of the server's modules
const SERVER_FOLDERS = [".", "lib", "lib/routes"]

type PackageFile = { name: string; dependencies?: Record<string, string>; exports?: Record<string, unknown> }
type Imports = { modules: string[]; packages: string[]; problems: string[] }

const BUILTIN = new Set(builtinModules)
const EMPTY_IMPORT = /^\s*import\s*\{\s*\}\s*from\s*(["'][^"']+["'])/gm
const IMPORT = /^\s*(?:import|export)\s+(?:type\s+)?(?:[^'"]*?\sfrom\s+)?["']([^"']+)["']|import\(\s*["']([^"']+)["']\s*\)/gm
const packageName = (specifier: string): string =>
	specifier
		.split("/")
		.slice(0, specifier.startsWith("@") ? 2 : 1)
		.join("/")
const posixPath = (path: string): string => path.replace(/\\/g, "/")
const sourceFiles = (folder: string): string[] =>
	readdirSync(join(ROOT, folder))
		.filter((file) => file.endsWith(".ts"))
		.map((file) => (folder == "." ? file : `${folder}/${file}`))

// the package files, by the name of each package
const packageFiles = new Map<string, { folder: string; file: PackageFile }>()
for (const folder of PACKAGES) {
	const file = JSON.parse(readFileSync(join(ROOT, "packages", folder, "package.json"), "utf8")) as PackageFile
	packageFiles.set(file.name, { folder, file })
}
// the package that a module is in, or undefined for the server
const packageOf = (module: string): string | undefined => {
	const folder = module.match(/^packages\/([^/]+)\//)?.[1]
	return [...packageFiles].find(([, { folder: f }]) => f == folder)?.[0]
}

const cache = new Map<string, Imports>()
// the modules (relative to the repository) and the npm packages that a module imports
function importsOf(module: string): Imports {
	let found = cache.get(module)
	if (found) return found
	found = { modules: [], packages: [], problems: [] }
	const own = packageOf(module)
	const text = readFileSync(join(ROOT, module), "utf8")
	// tsc leaves out an import of no names when it builds a package, as Node's type stripping does not: a module imported for
	// what it adds (string_extensions.ts, libxml2-wasm-extensions.ts) is then not loaded by the published package
	for (const empty of text.matchAll(EMPTY_IMPORT)) found.problems.push(`${module} imports ${empty[1]} with no names, which the build leaves out: import ${empty[1]}`)
	for (const match of text.matchAll(IMPORT)) {
		const specifier = match[1] ?? match[2]
		if (specifier.startsWith(".")) {
			const target = posixPath(relative(ROOT, resolve(ROOT, dirname(module), specifier)))
			if (!existsSync(join(ROOT, target))) continue
			const other = packageOf(target)
			if (other != own)
				found.problems.push(
					other
						? `${module} imports ${specifier}, a module of ${other}, by a relative path: import it as ${other}/internal/...`
						: `${module} (${own}) imports ${specifier}, a module of the server`
				)
			found.modules.push(target)
		} else if (!specifier.startsWith("node:") && !BUILTIN.has(specifier)) {
			const name = packageName(specifier)
			found.packages.push(name)
			const workspace = packageFiles.get(name)
			if (workspace) {
				const internal = specifier.match(new RegExp(`^${name}/internal/(.+)$`))?.[1]
				const main = (workspace.file.exports?.["."] as { source?: string } | undefined)?.source?.replace(/^\.\//, "")
				const exported = specifier == name ? main : internal && `lib/${internal}`
				if (!exported || !existsSync(join(ROOT, "packages", workspace.folder, exported))) found.problems.push(`${module} imports ${specifier}, which ${name} does not export`)
				else found.modules.push(`packages/${workspace.folder}/${exported}`)
			}
		}
	}
	cache.set(module, found)
	return found
}

// every module that a module reaches
function reach(entries: string[]): Set<string> {
	const reached = new Set<string>(entries)
	const queue = [...entries]
	while (queue.length > 0)
		for (const target of importsOf(queue.shift()!).modules)
			if (!reached.has(target)) {
				reached.add(target)
				queue.push(target)
			}
	return reached
}

const problems: string[] = []
const counts: string[] = []
for (const [name, { folder, file }] of packageFiles) {
	const modules = sourceFiles(`packages/${folder}/lib`)
	counts.push(`${name} ${modules.length} modules`)
	const allowed = Object.keys(file.dependencies ?? {})
	for (const module of modules) {
		const imports = importsOf(module)
		problems.push(...imports.problems)
		for (const used of imports.packages)
			if (used != name && !allowed.includes(used))
				problems.push(`${module} (${name}) imports ${JSON.stringify(used)}, which is not a dependency of packages/${folder}/package.json: ${allowed.join(", ")}`)
	}
}
// every module of the validator is one that createValidator() reaches
const fromValidator = reach([VALIDATOR_ENTRY])
for (const module of sourceFiles("packages/validator/lib"))
	if (!fromValidator.has(module)) problems.push(`${module} is not reached by createValidator(): move it to the server (lib/), or to dvb-i-common`)
// the server's modules may import any package, but the modules of a package only by its name
const server = SERVER_FOLDERS.flatMap(sourceFiles)
for (const module of server) problems.push(...importsOf(module).problems)
counts.push(`the server ${server.length}`)

if (problems.length > 0) {
	console.error([...new Set(problems)].join("\n"))
	process.exit(1)
}
console.log(`package boundaries: ${counts.join(", ")}`)
