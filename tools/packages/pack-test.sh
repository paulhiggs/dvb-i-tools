#!/bin/sh
#
# pack-test.sh
#
#  DVB-I-tools
#  Copyright (c) 2026, Paul Higgs
#  BSD-2-Clause license, see LICENSE.txt file
#
# Tests the packages as a project that installs them would use them (issue #313): sh tools/packages/pack-test.sh
#
# - npm pack builds each package (prepack) and packs it, with its dist/, its reference data and LICENSE.txt, and none of its sources
# - the three packages are installed in an empty project from their packed files, with no link to the repository
# - a JavaScript program, run without the source condition, creates the checkers with createValidator(), validates a service list
#   that is valid and one that is not, and queries a SLEPR given the registry document of the repository
# - a TypeScript program that uses the same exports is type checked against the declarations of the packages, theirs included
# - the example programs of examples/ (the snippets of the packages' READMEs) are type checked in the same way, and run
set -eu

ROOT=$(cd "$(dirname "$0")/../.." && pwd)
WORK=$(mktemp -d)
[ -n "${KEEP:-}" ] && echo "the work folder is $WORK"

fail() {
	echo "FAILED: $*" >&2
	exit 1
}

trap '[ -n "${KEEP:-}" ] || rm -rf "$WORK"' EXIT

echo "npm pack builds and packs the packages"
mkdir "$WORK/packs"
(cd "$ROOT" && npm pack --workspaces --pack-destination "$WORK/packs" >"$WORK/pack.log" 2>&1) || {
	cat "$WORK/pack.log" >&2
	fail "npm pack failed"
}
for name in common validator slepr; do
	pack=$(echo "$WORK"/packs/dvb-i-$name-*.tgz)
	[ -f "$pack" ] || fail "dvb-i-$name was not packed"
	tar -tzf "$pack" >"$WORK/$name.files"
	for f in package.json README.md LICENSE.txt dist/; do
		grep -q "^package/$f" "$WORK/$name.files" || fail "dvb-i-$name has no $f"
	done
	! grep -q "^package/lib/\|^package/tsconfig" "$WORK/$name.files" || fail "dvb-i-$name has its sources"
done
for f in res/iana/language-subtag-registry res/iso/iso3166-countries.json dist/string_extensions.d.ts; do
	grep -q "^package/$f" "$WORK/common.files" || fail "dvb-i-common has no $f"
done
for f in markets.json schemas/ res/ dist/create_validator.js dist/create_validator.d.ts; do
	grep -q "^package/$f" "$WORK/validator.files" || fail "dvb-i-validator has no $f"
done

echo "an empty project installs them from their packed files"
mkdir "$WORK/project"
cd "$WORK/project"
cat >package.json <<'JSON'
{ "name": "dvb-i-packages-test", "private": true, "type": "module" }
JSON
TYPESCRIPT=$(node -p 'require(process.argv[1]).version' "$ROOT/node_modules/typescript/package.json")
TYPES_NODE=$(node -p 'require(process.argv[1]).version' "$ROOT/node_modules/@types/node/package.json")
# the dependencies of the packages are resolved as for a user, not pinned (Scorecard's pinned dependencies): the scripts of the
# packages installed are not run, as packages.yml runs this test in a job that can publish
npm install --no-audit --no-fund --ignore-scripts "$WORK"/packs/*.tgz "typescript@$TYPESCRIPT" "@types/node@$TYPES_NODE" >"$WORK/install.log" 2>&1 || {
	cat "$WORK/install.log" >&2
	fail "npm install failed"
}
for name in common validator slepr; do
	[ -d "node_modules/dvb-i-$name" ] && [ ! -L "node_modules/dvb-i-$name" ] || fail "dvb-i-$name is not installed from its packed file"
done
[ "$(find . -path '*/node_modules/dvb-i-common/package.json' | wc -l)" -eq 1 ] || fail "dvb-i-common is installed more than once"

echo "a program uses them without the source condition"
cat >test.js <<'JS'
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { createValidator, CHECKERS, ErrorList, configureFetchPolicy, setProblemReporter } from "dvb-i-validator"
import SLEPR, { SLR_Processing_Modes } from "dvb-i-slepr"

const problems = []
setProblemReporter((message) => problems.push(message))
configureFetchPolicy({ retrieveReferencedResources: false })

const validator = createValidator()
for (const checker of CHECKERS) assert.ok(validator[checker], `createValidator() has no ${checker}`)

const serviceList = (name) =>
	`<?xml version="1.0" encoding="UTF-8"?><ServiceList xmlns="urn:dvb:metadata:servicediscovery:2026" id="tag:dvb.org,2026:A177r8" version="1" xml:lang="en"><StandardVersion>urn:dvb:metadata:dvbi:standardversion:8</StandardVersion>${name}<ProviderName>Packages test</ProviderName></ServiceList>`

const valid = new ErrorList()
await validator.serviceList.doValidateServiceList(Buffer.from(serviceList("<Name>Packages test</Name>")), valid, { images: "no" })
assert.equal(valid.fatals.length + valid.errors.length, 0, `the valid service list has findings: ${JSON.stringify([...valid.fatals, ...valid.errors])}`)

const invalid = new ErrorList()
await validator.serviceList.doValidateServiceList(Buffer.from(serviceList("")), invalid, { images: "no" })
assert.ok(invalid.errors.length > 0, "the service list without a Name has no errors")

const registry = new SLEPR(SLR_Processing_Modes[0])
registry.useServiceListRegistry(readFileSync(process.argv[2], "utf-8"))
const response = registry.processServiceListRequest({}, undefined)
assert.equal(response.status, 200)
assert.match(response.body, /<(\w+:)?ServiceListEntryPoints[ >]/)
assert.equal(registry.processServiceListRequest({ regulatorListFlag: "maybe" }, undefined).status, 400)

assert.deepEqual(problems, [], "problems were reported")
console.log("  the checkers validated, and the registry answered")
JS
env -u NODE_OPTIONS node test.js "$ROOT/registries/slepr-main.xml" || fail "the program failed"

echo "a TypeScript program is type checked against their declarations"
cat >test.ts <<'TS'
import { createValidator, ErrorList, configureFetchPolicy, setProblemReporter } from "dvb-i-validator"
import type { CompleteValidator, FetchPolicy, ProblemReporter, ReportedErrorType, ValidationOptions } from "dvb-i-validator"
import SLEPR, { SLR_Processing_Modes } from "dvb-i-slepr"
import type { RegistryResponse, SLEPROptions } from "dvb-i-slepr"

const reporter: ProblemReporter = (message: string) => console.error(message)
setProblemReporter(reporter)
const policy: Partial<FetchPolicy> = { retrieveReferencedResources: false }
configureFetchPolicy(policy)

const validator: CompleteValidator = createValidator({ verbose: false })
const errs: ErrorList = new ErrorList()
const options: ValidationOptions = { images: "no", market: "DE" }
await validator.serviceList.doValidateServiceList(new Uint8Array(), errs, options)
const findings: ReportedErrorType[] = []
console.log(errs.errors.length, findings.length)

const slepr: SLEPR = new SLEPR(SLR_Processing_Modes[0], { verbose: false } satisfies SLEPROptions)
const response: RegistryResponse = slepr.processServiceListRequest({}, "agent")
console.log(response.status)

// the packages add no global names of libxml2-wasm's types (dvb-i-tools #313): a project imports them from libxml2-wasm
// @ts-expect-error XmlElement is not a global name
export type NotGlobal = XmlElement
TS
cp -R "$ROOT/examples" examples
cat >tsconfig.json <<'JSON'
{ "compilerOptions": { "module": "nodenext", "target": "esnext", "strict": true, "noEmit": true, "skipLibCheck": false, "types": ["node"] }, "files": ["test.ts"], "include": ["examples/*.ts"] }
JSON
npx tsc -p tsconfig.json || fail "the TypeScript program or the examples do not type check"

echo "the examples run"
for example in examples/*.ts; do
	case "$example" in
	examples/registry.ts) set -- "$ROOT/registries/slepr-main.xml" ;;
	*) set -- ;;
	esac
	env -u NODE_OPTIONS node "$example" "$@" >"$WORK/example.log" 2>&1 || {
		cat "$WORK/example.log" >&2
		fail "$example failed"
	}
	echo "  $example"
done

echo "all the package tests passed"
