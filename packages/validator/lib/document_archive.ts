/**
 * document_archive.ts
 *
 *  DVB-I-tools
 *  Copyright (c) 2021-2026, Paul Higgs
 *  BSD-2-Clause license, see LICENSE.txt file
 *
 * archive a validated document, and its findings, in the archive folder
 *
 * The checkers call this, so it uses neither Express nor the user interface (issue #313). The location of the archive
 * (the prefix) is made from the request by createPrefix() in archive_prefix.ts.
 */

import { writeFile } from "fs"
import ErrorList from "./error_list.ts"
import { reportProblem } from "dvb-i-common/internal/problem_reporter.ts"

/**
 * writes the lines of the document validated to `<filebase>.raw.txt`, or, with markup, to `<filebase>.mkup.txt` with its
 * findings after each line, and the source, market and image variant of the validation first
 *
 * @param errs     the results of the validation, with the lines of its document
 * @param filebase the location of the archive, from createPrefix(), or undefined to archive nothing
 * @param markup   whether to add the findings to the document
 * @param source   the URL the document was retrieved from, if any
 */
export default function archiveDocument(errs: ErrorList, filebase: string | undefined, markup: boolean, source?: string): void {
	if (!filebase || !errs.markupXML?.length) return

	const outputLines = []
	if (markup && source) outputLines.push(`<!-- source: ${source} -->`)
	if (markup && errs.market) outputLines.push(`<!-- market: ${errs.market.id} (${errs.market.name}) -->`)
	if (markup && errs.imageVariant) outputLines.push(`<!-- image variant: ${errs.imageVariant} -->`)
	errs.markupXML?.forEach((line) => {
		outputLines.push(line.value)
		if (markup && line.validationErrors)
			line.validationErrors.forEach((error) => {
				outputLines.push(`<!--${error.replace(/[\n]/g, "")}-->`)
			})
	})
	const filename = markup ? `${filebase}.mkup.txt` : `${filebase}.raw.txt`
	writeFile(filename, outputLines.join("\n"), (err) => {
		if (err) reportProblem(err)
	})
}
