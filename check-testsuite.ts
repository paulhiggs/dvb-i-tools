/**
 * check-testsuite.ts
 *
 *  DVB-I-tools
 *  Copyright (c) 2026, Paul Higgs
 *  BSD-2-Clause license, see LICENSE.txt file
 *
 * Run by each test script of package.json before its tests: the tests are in the testsuite folder, a git
 * submodule (paulhiggs/dvb-i-tools.testsuite), which is empty in a clone made without --recurse-submodules. Instead of
 * Node's "Cannot find module", say how to get it.
 *
 *	node check-testsuite.ts [test file]   (the file in the testsuite folder, test-runner.ts by default)
 */
import { existsSync } from "node:fs"
import { join } from "node:path"
import process from "node:process"

import chalk from "chalk"

const PROGRAM = import.meta.dirname;
const TESTSUITE = join(PROGRAM, "testsuite");
const REPOSITORY = "https://github.com/paulhiggs/dvb-i-tools.testsuite";
const file = process.argv[2] ?? "test-runner.ts";

if (!existsSync(join(TESTSUITE, file))) {
	const gitCheckout = existsSync(join(PROGRAM, ".git"));
	const lines = existsSync(join(TESTSUITE, "test-runner.ts"))
		? [`The test file testsuite/${file} does not exist. The testsuite may be older than this checkout: update it with`, "", "    git submodule update --init"]
		: [
				"The test suite is not here: the testsuite folder is a git submodule, which has not been fetched.",
				"",
				...(gitCheckout
					? ["Fetch it with", "", "    git submodule update --init", "", "or clone the repository with --recurse-submodules."]
					: ["This is not a git checkout, so clone the test suite into the testsuite folder:", "", `    git clone ${REPOSITORY} testsuite`]),
			];
	console.error(chalk.red(`\n${lines.join("\n")}\n`));
	process.exit(1);
}
