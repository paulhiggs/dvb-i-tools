/**
 * release.ts
 *
 *  DVB-I-tools
 *  Copyright (c) 2026, Paul Higgs
 *  BSD-2-Clause license, see LICENSE.txt file
 *
 * what .github/workflows/packages.yml does once `changeset publish` has published the versions that npm did not have (issue #313):
 * for each package, in the order that they depend on each other (dvb-i-common first), once its version is on npm
 * - publishes the same version to GitHub Packages, under the scoped name @paulhiggs/<name>, unless it is there already. Its
 *   dependency on dvb-i-common becomes an alias of the scoped name ("npm:@paulhiggs/dvb-i-common@^0.1.0"), so that its code,
 *   which imports dvb-i-common, is unchanged
 * - makes the tag <name>@<version> and its GitHub Release, with the entry of its CHANGELOG.md as its notes, unless the release
 *   exists. It is made with --latest=false, so that the server's release (v<version>) stays the latest
 *
 * A version that changeset publish has just published can take a minute or two to be listed by npm (#313: about 90 s for the
 * first release by trusted publishing), so one that is not there is looked for again, every NPM_WAIT_INTERVAL_MS for up to
 * NPM_WAIT_MS, and the run fails if it is still not there: changeset publish succeeded, so every version should be on npm.
 *
 * So a re-run does only what an earlier run did not. node tools/packages/release.ts --dry-run does nothing that changes a
 * registry or the repository: it packs and rewrites each GitHub Packages copy, runs npm publish --dry-run on it, and prints the
 * notes of each release, whether or not the version is on npm.
 *
 * The workflow gives GH_TOKEN (gh) and GITHUB_PACKAGES_TOKEN (npm.pkg.github.com) the GITHUB_TOKEN of the run, and GITHUB_SHA,
 * the commit that the tags are made at.
 */

import { spawnSync } from "child_process"
import { existsSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from "fs"
import { tmpdir } from "os"
import { dirname, join } from "path"

const ROOT: string = join(import.meta.dirname, "..", "..")
const PACKAGES: string[] = ["common", "validator", "slepr"] // in the order that they depend on each other
const NPM_REGISTRY: string = "https://registry.npmjs.org"
const GITHUB_REGISTRY: string = "https://npm.pkg.github.com"
const SCOPE: string = "@paulhiggs"
const NPM_WAIT_MS: number = 10 * 60_000
const NPM_WAIT_INTERVAL_MS: number = 15_000

const dryRun: boolean = process.argv.includes("--dry-run")

type PackageJson = { name: string; version: string; dependencies?: Record<string, string>; publishConfig?: Record<string, string> }

/**
 * the program and the arguments that run a command without a shell. On Windows npm is a .cmd file, which Node runs only in a
 * shell (whose arguments it does not quote, DEP0190), so npm's own script is run by this Node instead. gh and tar are programs
 */
function program(command: string, args: string[]): [string, string[]] {
	if (command == "npm" && process.platform == "win32") {
		const npmCli = join(dirname(process.execPath), "node_modules", "npm", "bin", "npm-cli.js")
		if (existsSync(npmCli)) return [process.execPath, [npmCli, ...args]]
	}
	return [command, args]
}

/**
 * runs a command, and stops the release when it fails, unless asked not to
 */
function run(command: string, args: string[], options: { cwd?: string; allowFailure?: boolean; quiet?: boolean } = {}): { ok: boolean; stdout: string } {
	const [file, fileArgs] = program(command, args)
	const result = spawnSync(file, fileArgs, { cwd: options.cwd ?? ROOT, encoding: "utf-8", stdio: ["ignore", "pipe", "pipe"] })
	const ok = result.status == 0
	if (!ok && !options.allowFailure) {
		console.error(`${command} ${args.join(" ")} failed (${result.status})\n${result.stdout ?? ""}${result.stderr ?? ""}`)
		process.exit(1)
	}
	if (!options.quiet && result.stdout) process.stdout.write(result.stdout)
	return { ok, stdout: result.stdout ?? "" }
}

// --prefer-online, so that a version just published is not hidden by npm's cache of the package's metadata
const onRegistry = (spec: string, registry: string, userconfig?: string): boolean =>
	run("npm", ["view", spec, "version", `--registry=${registry}`, "--prefer-online", ...(userconfig ? [`--userconfig=${userconfig}`] : [])], { allowFailure: true, quiet: true }).ok

/**
 * whether a version is on npm, looking for it again until NPM_WAIT_MS has passed (see above)
 */
function waitForNpm(spec: string): boolean {
	const deadline = Date.now() + NPM_WAIT_MS
	for (;;) {
		if (onRegistry(spec, NPM_REGISTRY)) return true
		if (Date.now() + NPM_WAIT_INTERVAL_MS > deadline) return false
		console.log(`  is not on npm yet: looking again in ${NPM_WAIT_INTERVAL_MS / 1000} s`)
		Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, NPM_WAIT_INTERVAL_MS)
	}
}

/**
 * the entry of a version in a changelog that Changesets writes: from its "## <version>" heading to the next
 */
function changelogEntry(changelog: string, version: string): string | undefined {
	const lines = changelog.split(/\r?\n/)
	const start = lines.findIndex((line) => line.trim() == `## ${version}`)
	if (start < 0) return undefined
	const end = lines.findIndex((line, i) => i > start && /^## /.test(line))
	return lines
		.slice(start + 1, end < 0 ? undefined : end)
		.join("\n")
		.trim()
}

/**
 * the package.json of the GitHub Packages copy of a package: its scoped name, and its dependency on another package of the
 * repository as an alias of that package's scoped name
 */
function githubPackagesManifest(manifest: PackageJson): PackageJson {
	const dependencies = manifest.dependencies
		? Object.fromEntries(Object.entries(manifest.dependencies).map(([name, range]) => [name, name.startsWith("dvb-i-") ? `npm:${SCOPE}/${name}@${range}` : range]))
		: undefined
	return { ...manifest, name: `${SCOPE}/${manifest.name}`, ...(dependencies ? { dependencies } : {}), publishConfig: { registry: GITHUB_REGISTRY } }
}

function publishToGitHubPackages(folder: string, manifest: PackageJson, work: string, userconfig: string): void {
	const scoped = `${SCOPE}/${manifest.name}@${manifest.version}`
	if (!dryRun && onRegistry(scoped, GITHUB_REGISTRY, userconfig)) {
		console.log(`  ${scoped} is on GitHub Packages already`)
		return
	}
	// the package as npm publishes it, with its name and dependencies changed
	const packed = run("npm", ["pack", "--pack-destination", work, "--json"], { cwd: folder, quiet: true }).stdout
	const filename = JSON.parse(packed.slice(packed.indexOf("[")))[0].filename as string
	const unpacked = join(work, manifest.name)
	rmSync(unpacked, { recursive: true, force: true })
	run("tar", ["-xzf", filename], { cwd: work, quiet: true }) // a relative name, as GNU tar takes "C:" for a remote host
	renameSync(join(work, "package"), unpacked)
	const copy = githubPackagesManifest(JSON.parse(readFileSync(join(unpacked, "package.json"), "utf-8")))
	writeFileSync(join(unpacked, "package.json"), JSON.stringify(copy, null, "\t") + "\n")
	run("npm", ["publish", unpacked, `--registry=${GITHUB_REGISTRY}`, `--userconfig=${userconfig}`, "--provenance=false", "--ignore-scripts", ...(dryRun ? ["--dry-run"] : [])], {
		quiet: true,
	})
	console.log(
		`  ${dryRun ? "would publish" : "published"} ${scoped} to GitHub Packages${copy.dependencies?.["dvb-i-common"] ? `, with dvb-i-common ${copy.dependencies["dvb-i-common"]}` : ""}`
	)
}

function makeRelease(folder: string, manifest: PackageJson, work: string): void {
	const tag = `${manifest.name}@${manifest.version}`
	if (!dryRun && run("gh", ["release", "view", tag], { allowFailure: true, quiet: true }).ok) {
		console.log(`  the release ${tag} exists already`)
		return
	}
	const entry = changelogEntry(readFileSync(join(folder, "CHANGELOG.md"), "utf-8"), manifest.version)
	if (!entry) {
		console.error(`packages/${folder} has no entry for ${manifest.version} in its CHANGELOG.md`)
		process.exit(1)
	}
	const notes = join(work, `${manifest.name}.md`)
	writeFileSync(notes, `${entry}\n\nPublished on npm as [${tag}](https://www.npmjs.com/package/${manifest.name}/v/${manifest.version}).\n`)
	if (dryRun) {
		console.log(`  would make the release ${tag}, with the notes:\n${readFileSync(notes, "utf-8").replace(/^/gm, "    ")}`)
		return
	}
	const sha = process.env.GITHUB_SHA
	if (!sha) {
		console.error("GITHUB_SHA is not set: the commit that the tag is made at")
		process.exit(1)
	}
	run("gh", ["release", "create", tag, "--target", sha, "--title", tag, "--notes-file", notes, "--latest=false"], { quiet: true })
	console.log(`  made the release ${tag}`)
}

const work = mkdtempSync(join(tmpdir(), "dvb-i-release-"))
try {
	// the token of npm.pkg.github.com, in a configuration file of its own, so that it is not given to npmjs.org
	const userconfig = join(work, ".npmrc")
	writeFileSync(userconfig, `//npm.pkg.github.com/:_authToken=${process.env.GITHUB_PACKAGES_TOKEN ?? ""}\n`)

	for (const name of PACKAGES) {
		const folder = join(ROOT, "packages", name)
		const manifest: PackageJson = JSON.parse(readFileSync(join(folder, "package.json"), "utf-8"))
		console.log(`${manifest.name}@${manifest.version}`)
		if (!dryRun && !waitForNpm(`${manifest.name}@${manifest.version}`)) {
			console.error(`${manifest.name}@${manifest.version} is not on npm after ${NPM_WAIT_MS / 60_000} minutes, although changeset publish succeeded`)
			process.exit(1)
		}
		publishToGitHubPackages(folder, manifest, work, userconfig)
		makeRelease(folder, manifest, work)
	}
} finally {
	rmSync(work, { recursive: true, force: true })
}
