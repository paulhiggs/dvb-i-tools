/**
 * source_condition.ts
 *
 *  DVB-I-tools
 *  Copyright (c) 2026, Paul Higgs
 *  BSD-2-Clause license, see LICENSE.txt file
 *
 * The server runs the TypeScript sources of its packages (dvb-i-common, dvb-i-validator, dvb-i-slepr), which their exports
 * give under the condition "source": their "default" is dist/, the build for publishing, which a release does not have. node
 * --conditions=source gives it, but a server started with plain node (an older unit file, a shell) failed with
 * ERR_MODULE_NOT_FOUND for dist/globals.js (issue #313). all-in-one.ts and csr.ts call addSourceCondition() before anything
 * else, so that the condition is there either way, then load the server with a dynamic import(): a static import would be
 * resolved before any code runs. This module imports only Node's own modules, which need no condition.
 */

import { registerHooks } from "node:module"

const SOURCE: string = "source"

/**
 * adds the condition "source" to the resolution of every module that is loaded from now on, unless node was given it
 */
export function addSourceCondition(): void {
	registerHooks({
		resolve: (specifier, context, nextResolve) =>
			nextResolve(specifier, context.conditions.includes(SOURCE) ? context : { ...context, conditions: [...context.conditions, SOURCE] }),
	})
}
