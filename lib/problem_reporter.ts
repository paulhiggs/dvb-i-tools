/**
 * problem_reporter.ts
 *
 *  DVB-I-tools
 *  Copyright (c) 2026, Paul Higgs
 *  BSD-2-Clause license, see LICENSE.txt file
 *
 * where the problems of loading the reference data and the registry go (issue #313)
 *
 * A file or URL that cannot be read, or reference data that is not valid, is reported here, whether or not the loading is
 * verbose: verbose only adds the progress of the loading. The server writes them to the console. An application that uses
 * the checkers or the registry as a library can send them elsewhere, or ignore them, with setProblemReporter(). It is one
 * reporter for the process, as the fetch policy and the markets are.
 */

import chalk from "chalk"

export type ProblemReporter = (message: string) => void

const consoleReporter: ProblemReporter = (message) => console.log(chalk.red(message))

let reporter: ProblemReporter = consoleReporter

/**
 * sets where problems are reported
 *
 * @param newReporter  called with the message of each problem, or undefined to write them to the console again
 * @returns the reporter it replaces
 */
export function setProblemReporter(newReporter?: ProblemReporter): ProblemReporter {
	const previous = reporter
	reporter = newReporter ?? consoleReporter
	return previous
}

/**
 * reports a problem
 *
 * @param problem  the message, or an error whose text is reported
 */
export function reportProblem(problem: unknown): void {
	reporter(problem instanceof Error ? problem.message : String(problem))
}
