/**
 * package_versions.ts
 *
 *  DVB-I-tools
 *  Copyright (c) 2026, Paul Higgs
 *  BSD-2-Clause license, see LICENSE.txt file
 *
 * The versions of the packages that the server runs, for the Application table of /stats (issue #313): dvb-i-common,
 * dvb-i-validator and dvb-i-slepr, then each npm package that the server or one of them depends on at run time (its
 * dependencies, not its devDependencies), as installed. Each is found as Node resolves it from the package that depends on it
 * (module.findPackageJSON()), so a package installed in more than one version gives each of them.
 */

import { findPackageJSON } from "node:module"
import { readFileSync } from "fs"
import { dirname, join } from "path"
import { pathToFileURL } from "url"

import { SERVER_ROOT } from "./server_root.ts"

const PACKAGES: string[] = ["dvb-i-common", "dvb-i-validator", "dvb-i-slepr"]
export const NOT_INSTALLED: string = "not installed"

type Manifest = { name?: string; version?: string; dependencies?: Record<string, string> }

const manifestAt = (file: string): Manifest => JSON.parse(readFileSync(file, "utf-8"))

/**
 * the package.json of a package, as Node resolves its name from a folder
 */
function resolveManifest(name: string, fromFolder: string): string | undefined {
	try {
		return findPackageJSON(name, pathToFileURL(join(fromFolder, "package.json")))
	} catch {
		// not installed, or not resolvable from this folder: shown as such
		return undefined
	}
}

/**
 * the versions of the packages of dvb-i-tools and of the npm packages they depend on at run time
 *
 * @param {string} root  the folder of the server, whose package.json names the packages
 * @returns {Record<string, string>} the version of each package, by its name: those of dvb-i-tools first, then the others in
 *   alphabetical order. A package installed in more than one version gives them all, and one that cannot be found NOT_INSTALLED
 */
export function packageVersions(root: string = SERVER_ROOT): Record<string, string> {
	const ours: Record<string, string> = {}
	const folders: string[] = [root]
	for (const name of PACKAGES) {
		const file = resolveManifest(name, root)
		ours[name] = file ? (manifestAt(file).version ?? NOT_INSTALLED) : NOT_INSTALLED
		if (file) folders.push(dirname(file))
	}

	const found = new Map<string, Set<string>>()
	for (const folder of folders) {
		for (const name of Object.keys(manifestAt(join(folder, "package.json")).dependencies ?? {})) {
			if (PACKAGES.includes(name)) continue
			const file = resolveManifest(name, folder)
			const version = file ? (manifestAt(file).version ?? NOT_INSTALLED) : NOT_INSTALLED
			found.set(name, (found.get(name) ?? new Set<string>()).add(version))
		}
	}
	const others = [...found.keys()].sort().map((name): [string, string] => [name, [...found.get(name)!].join(", ")])
	return { ...ours, ...Object.fromEntries(others) }
}
