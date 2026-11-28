/**
 * box_set_format.mts
 *
 *  DVB-I-tools
 *  Copyright (c) 2026, Paul Higgs
 *  BSD-2-Clause license, see LICENSE.txt file
 *
 * The format parameter of a Box Set Contents request (A177r8bis clause 6.8.4.2, issue #162): "paginated" (the default) for
 * a response with a single GroupInformation, of which all ProgramInformation elements are members, or "grouped" for a
 * response that may also have series groups. The rules of the response depend on it, so the validator asks for the
 * default explicitly when a request does not give a format, and refuses a request with another value
 */

// initialise string formatting extensions
import {} from "./string-extensions.mts"

export const FORMAT_PARAMETER = "format";
export const FORMAT_PAGINATED = "paginated",
	FORMAT_GROUPED = "grouped";
export type BoxSetFormat = typeof FORMAT_PAGINATED | typeof FORMAT_GROUPED;
const FORMATS: readonly string[] = [FORMAT_PAGINATED, FORMAT_GROUPED];

// the value of the format parameter of a URL, or undefined if it has none (or the URL cannot be parsed)
const formatParameter = (url: string): string | undefined => {
	try {
		return new URL(url).searchParams.get(FORMAT_PARAMETER) ?? undefined;
	} catch {
		return undefined;
	}
};

/**
 * the format of the Box Set Contents response to a request: that of its format parameter, or the default (paginated)
 * when it has none
 *
 * @param {string} url  the URL of the request
 * @returns {BoxSetFormat | undefined} the format, or undefined when the URL has a value that is not a format
 */
export function boxSetFormat(url: string): BoxSetFormat | undefined {
	const value = formatParameter(url);
	if (value == undefined) return FORMAT_PAGINATED;
	return FORMATS.includes(value) ? (value as BoxSetFormat) : undefined;
}

/**
 * the URL of a Box Set Contents request with its format: the default (format=paginated) is added when the URL has none, so
 * that the response to the default is checked as such. The parameter is added at the end of the query, and the rest of
 * the URL is kept as it is
 *
 * @param {string} url  the URL of the request
 * @returns {string} the URL with a format
 */
export function withBoxSetFormat(url: string): string {
	if (formatParameter(url) != undefined) return url;
	const hash = url.indexOf("#");
	const [base, fragment] = hash < 0 ? [url, ""] : [url.slice(0, hash), url.slice(hash)];
	const separator = !base.includes("?") ? "?" : base.endsWith("?") || base.endsWith("&") ? "" : "&";
	return `${base}${separator}${FORMAT_PARAMETER}=${FORMAT_PAGINATED}${fragment}`;
}

/**
 * the URL to request a Box Set Contents document with (with withBoxSetFormat()), or why its format cannot be used
 *
 * @param {string} url  the URL given
 * @returns {object} the URL to request, or why it is refused (a format that is not paginated or grouped)
 */
export function boxSetRequest(url: string): { url?: string; parseErr?: string[] } {
	const value = formatParameter(url);
	if (value != undefined && !FORMATS.includes(value))
		return { parseErr: [`the format ${value.quote()} of the URL is not ${FORMAT_PAGINATED.quote()} or ${FORMAT_GROUPED.quote()} (A177 clause 6.8.4.2)`] };
	return { url: withBoxSetFormat(url) };
}
