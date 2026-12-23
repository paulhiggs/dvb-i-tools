/**
 * ui.mts
 *
 *  DVB-I-tools
 *  Copyright (c) 2021-2026, Paul Higgs
 *  BSD-2-Clause license, see LICENSE.txt file
 *
 * Drive the HTML user interface
 */

import express from "express"
import { createHash } from "crypto"
import { readFileSync } from "fs"
import { join } from "path"
import type { UploadedFile } from "express-fileupload"

import { __dirname } from "./data_locations.mts"

import { APPLICATION, ERROR, FATAL, INFORMATION, SUPPRESSED, WARNING } from "./error_list.mts"
import ErrorList from "./error_list.mts"
import type { ErrorType, SeverityList } from "./error_list.mts"
import type { ImageChecking, ValidationTiming } from "./safe_fetch.mts"

import type { CGRequestType } from "./cg_check.mts"
import {
	CG_REQUEST_SCHEDULE_TIME,
	CG_REQUEST_SCHEDULE_NOWNEXT,
	CG_REQUEST_SCHEDULE_WINDOW,
	CG_REQUEST_PROGRAM,
	CG_REQUEST_MORE_EPISODES,
	CG_REQUEST_BS_CATEGORIES,
	CG_REQUEST_BS_LISTS,
	CG_REQUEST_BS_CONTENTS,
} from "./cg_check.mts"

import { AIT_ROLES, AIT_TYPE_PREFIX } from "./MHP_definitions.mts"
import { PLAYLIST_TYPE } from "./traversal.mts"
import { HasProperty } from "./utils.mts"
import { HTML, html, join as joinHTML, raw, text } from "./HTML.mts"
import { isHTTPURL } from "./pattern_checks.mts"
import { read_string_options } from "./globals.mts"
import type { StatsType } from "./globals.mts"
import { currentFetchPolicy } from "./safe_fetch.mts"
import { IMAGE_KINDS, NO_MARKET, findMarket } from "./markets.mts"
import { MARKET_IMAGE_ASSETS, NO_MARKET_LOGO, flagAsset } from "./market_images.mts"
import type { Market } from "./markets.mts"
import { NO_REVISION, USER_AGENT_REVISIONS, defaultUserAgentRevision, permittedUserAgentRevisions } from "./user_agent.mts"
import { IMAGE_KIND_NAMES } from "./market_checks.mts"
import { IMAGE_VARIANTS } from "./image_variant_definitions.mts"
import { FORMAT_NAME } from "./image_checks.mts"
import { IMAGE_TYPE } from "./image_validator.mts"
import type { ImageCharacteristics, ImageDetails, ImageResponse } from "./image_details.mts"
import type { MarketDescription, RevisionDescription } from "./market_description.mts"
import { skippedTraversal } from "./traversal.mts"
import { COVERAGE_TOLERANCE_MS, DAY_STATES } from "./schedule_coverage.mts"
import type { DayState } from "./schedule_coverage.mts"

export const MODE_UNSPECIFIED = "none",
	MODE_SL = "sl",
	MODE_CG = "cg",
	MODE_SLR = "slr",
	MODE_PL = "pl",
	MODE_AIT = "ait",
	MODE_IMAGE = "image",
	MODE_URL = "url",
	MODE_FILE = "file"
// the types of document that the market of the /check form applies to
export const MARKET_MODES: readonly string[] = [MODE_SL, MODE_SLR, MODE_IMAGE]

const MESSAGES_IN_ORDER = true // when true outputs the errors, warnings and informations in the 'document order'. false==ouotput in order found
const SHOW_LINE_NUMBER = false // include the line number in the XML document where the error was found

const pkg = JSON.parse(readFileSync(join(__dirname, "package.json"), read_string_options).toString())

export const BREAK = "<br/>",
	LINE = "<hr/>"
const BR = raw(BREAK)

const formatCount = (n: number): string => n.toLocaleString("en-GB")
const plural = (n: number, one: string, many: string): string => `${formatCount(n)} ${n == 1 ? one : many}`

// the colours of the dark theme, used when the browser prefers a dark colour scheme and the user has not chosen the light
// theme, or when the user has chosen the dark theme (issue #275). The DVB-I logo is drawn for a light background
const DARK_COLOURS = `
	--bg: #0f141a; --surface: #161d26; --sunken: #1c2530; --fg: #e4e9ef; --muted: #97a3b2; --line: #2b3644;
	--accent: #6ba7e8; --accent-fg: #0b1622; --accent-soft: #1b2c40;
	--fatal: #ff8fa0; --fatal-bg: #3a1620; --error: #ff8a8f; --error-bg: #3a1a1d; --warn: #f2bd62; --warn-bg: #352812;
	--info: #8cc0f5; --info-bg: #172b40; --debug: #aeb8c4; --debug-bg: #222b36; --ok: #7fd3a6; --ok-bg: #15301f;
	--logo-bg: #ffffff;
	color-scheme: dark;`

// the screens on which the /check form is compact (issue #275), for the stylesheet and the page script
const NARROW_SCREEN = "(max-width: 720px)"

/**
 * the stylesheet for all pages. Colours are defined as custom properties, with a dark set used when the browser
 * prefers a dark colour scheme or the user chooses it. Severity colours are applied with the s-* classes, which set --sev
 * and --sev-bg
 */
const STYLESHEET = `
:root {
	--bg: #f5f7f9; --surface: #ffffff; --sunken: #eef1f5; --fg: #17202b; --muted: #5a6676; --line: #d9dfe7;
	--accent: #1d5fa8; --accent-fg: #ffffff; --accent-soft: #e3edf8;
	--fatal: #7a1023; --fatal-bg: #f9e1e5; --error: #b4232f; --error-bg: #fbe7e8; --warn: #8a5300; --warn-bg: #fdf0d8;
	--info: #1f5d99; --info-bg: #e2eefa; --debug: #4e5a68; --debug-bg: #eceff3; --ok: #1d6b45; --ok-bg: #e0f2e8;
	--logo-bg: transparent;
	--font-sans: system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
	--font-mono: ui-monospace, "SFMono-Regular", "Cascadia Mono", Consolas, "Liberation Mono", monospace;
	--radius: 6px; --step--1: 0.8125rem; --step-0: 0.9375rem; --step-1: 1.125rem; --step-2: 1.5rem;
	color-scheme: light;
}
@media (prefers-color-scheme: dark) {
	:root:not([data-theme="light"]) {${DARK_COLOURS}
	}
}
:root[data-theme="dark"] {${DARK_COLOURS}
}
* { box-sizing: border-box; }
body { margin: 0; background: var(--bg); color: var(--fg); font-family: var(--font-sans); font-size: var(--step-0); line-height: 1.5; padding: 0 max(16px, env(safe-area-inset-right, 0px)) 48px max(16px, env(safe-area-inset-left, 0px)); }
.page { max-width: 1120px; margin: 0 auto; display: grid; grid-template-columns: minmax(0, 1fr); gap: 24px; }
h1, h2 { margin: 0; line-height: 1.25; text-wrap: balance; }
h2 { font-size: var(--step-1); font-weight: 600; }
a { color: var(--accent); }
a:focus-visible, button:focus-visible, summary:focus-visible, .seg input:focus-visible + span { outline: 2px solid var(--accent); outline-offset: 2px; }
.s-fatal { --sev: var(--fatal); --sev-bg: var(--fatal-bg); }
.s-error { --sev: var(--error); --sev-bg: var(--error-bg); }
.s-warn { --sev: var(--warn); --sev-bg: var(--warn-bg); }
.s-info { --sev: var(--info); --sev-bg: var(--info-bg); }
.s-debug { --sev: var(--debug); --sev-bg: var(--debug-bg); }
.s-supp { --sev: var(--debug); --sev-bg: var(--debug-bg); }
.s-ok { --sev: var(--ok); --sev-bg: var(--ok-bg); }

.masthead { display: grid; gap: 14px; padding-top: 20px; }
.bars { display: grid; grid-template-columns: repeat(7, 1fr); height: 4px; border-radius: 2px; overflow: hidden; }
.bars span:nth-child(1) { background: #c0c0c0; } .bars span:nth-child(2) { background: #c0c000; } .bars span:nth-child(3) { background: #00c0c0; }
.bars span:nth-child(4) { background: #00c000; } .bars span:nth-child(5) { background: #c000c0; } .bars span:nth-child(6) { background: #c00000; }
.bars span:nth-child(7) { background: #0000c0; }
.masthead-row { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 8px 24px; }
.brand { display: flex; align-items: baseline; gap: 12px; flex-wrap: wrap; }
.brand h1 { font-size: var(--step-2); font-weight: 700; letter-spacing: -0.01em; }
.version { font-family: var(--font-mono); font-size: var(--step--1); color: var(--muted); }
.masthead nav { display: flex; flex-wrap: wrap; gap: 18px; font-size: var(--step--1); }
.masthead nav a { color: var(--muted); text-decoration: none; }
.masthead nav a:hover { color: var(--fg); text-decoration: underline; }
.masthead-links { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 18px; }
.theme { display: inline-flex; align-items: center; gap: 6px; font-size: var(--step--1); color: var(--muted); }
.theme[hidden] { display: none; }
.theme select { font: inherit; padding: 2px 6px; border: 1px solid var(--line); border-radius: var(--radius); background: var(--sunken); color: var(--fg); }
.motd { background: var(--accent-soft); border-radius: var(--radius); padding: 10px 14px; }

.panel { background: var(--surface); border: 1px solid var(--line); border-radius: var(--radius); }
form.panel { padding: 22px; display: grid; gap: 20px; }
fieldset { border: 0; margin: 0; padding: 0; min-width: 0; display: grid; gap: 8px; }
legend { padding: 0; margin-bottom: 8px; font-size: var(--step--1); font-weight: 600; text-transform: uppercase; letter-spacing: 0.06em; color: var(--muted); }
.seg { display: flex; flex-wrap: wrap; gap: 8px; }
.seg label { position: relative; }
.seg input { position: absolute; opacity: 0; inset: 0; margin: 0; cursor: pointer; }
.seg span { display: inline-block; padding: 8px 14px; border: 1px solid var(--line); border-radius: var(--radius); background: var(--surface); cursor: pointer; font-weight: 500; }
img.flag { height: 1.1em; aspect-ratio: 4 / 3; vertical-align: -0.15em; border: 1px solid var(--line); border-radius: 2px; }
img.logo { height: 1.4em; vertical-align: middle; background: var(--logo-bg); border-radius: 3px; }
.seg img.flag { margin-right: 6px; }
.seg input:checked + span { background: var(--accent-soft); border-color: var(--accent); color: var(--accent); }
.seg label:hover span { border-color: var(--accent); }
.source-row { display: grid; grid-template-columns: auto 1fr; gap: 10px; align-items: center; }
.source-row .seg span { padding: 8px 12px; }
.field input { width: 100%; font: inherit; font-family: var(--font-mono); font-size: var(--step--1); padding: 9px 11px; border: 1px solid var(--line); border-radius: var(--radius); background: var(--sunken); color: var(--fg); }
.field-file input + input { margin-top: 6px; }
.field-file .hint { display: block; margin-top: 4px; }
@supports selector(:has(*)) {
	.field-file { display: none; }
	form:has(#radFile:checked) .field-url { display: none; }
	form:has(#radFile:checked) .field-file { display: block; }
	.cg-type { display: none; }
	form:has(#radCG:checked) .cg-type { display: grid; }
	.ait-role { display: none; }
	form:has(#radAIT:checked) .ait-role { display: grid; }
	form:not(:has(#radSL:checked, #radSLR:checked)) .sl-options { display: none; }
	form:not(:has(#radSL:checked, #radSLR:checked, #radCG:checked)) .ait-options { display: none; }
	form:not(:has(#radSL:checked, #radSLR:checked, #radImage:checked)) .market-options { display: none; }
	form:not(:has(#radImage:checked)) .image-options { display: none; }
	form:has(#radImage:checked) .document-options, form:has(#radImage:checked) label:has(#imgNo) { display: none; }
	form:not(:has(#cbTraverse:checked)) .traverse-limit { display: none; }
}
.options { display: grid; gap: 10px; }
/* the options that are folded away on a narrow screen. On a wide screen they are always shown, without the summary */
details.more > summary { display: none; }
details.more > .options { margin-top: 10px; }
.traverse-limit { display: grid; grid-template-columns: auto auto 1fr; gap: 4px 10px; align-items: center; margin-left: 26px; }
.traverse-limit input { font: inherit; font-family: var(--font-mono); font-size: var(--step--1); padding: 5px 8px; border: 1px solid var(--line); border-radius: var(--radius); background: var(--sunken); color: var(--fg); width: 9rem; }
.traverse-limit .hint { grid-column: 1 / -1; }
.choice { display: grid; gap: 6px; padding-top: 4px; }
.choice-label { font-weight: 500; }
.choice .seg span { padding: 6px 12px; }
.choice select { font: inherit; font-size: var(--step--1); padding: 7px 10px; border: 1px solid var(--line); border-radius: var(--radius); background: var(--sunken); color: var(--fg); justify-self: start; max-width: 100%; }
.check { display: grid; grid-template-columns: auto 1fr; gap: 2px 10px; align-items: start; }
.check input { margin: 4px 0 0; width: 16px; height: 16px; accent-color: var(--accent); }
.check .hint, .check .note { grid-column: 2; }
.hint { color: var(--muted); font-size: var(--step--1); }
.note { font-size: var(--step--1); color: var(--warn); background: var(--warn-bg); border-radius: var(--radius); padding: 6px 10px; justify-self: start; }
.actions { display: flex; align-items: center; gap: 14px; flex-wrap: wrap; }
button.primary { font: inherit; font-weight: 600; padding: 10px 22px; border: 0; border-radius: var(--radius); background: var(--accent); color: var(--accent-fg); cursor: pointer; }
button.primary:hover { filter: brightness(1.08); }
button.primary:disabled { opacity: 0.7; cursor: progress; }

.results-head { display: grid; gap: 4px; }
.eyebrow { font-size: var(--step--1); font-weight: 600; text-transform: uppercase; letter-spacing: 0.06em; color: var(--muted); }
.results-head .source { font-family: var(--font-mono); overflow-wrap: anywhere; }
.results-head .meta { color: var(--muted); font-size: var(--step--1); }
.alert { border-radius: var(--radius); padding: 10px 14px; color: var(--sev); background: var(--sev-bg); }
.alert p { margin: 0; }
.badges { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; }
.badge { display: grid; gap: 2px; padding: 14px 16px; border-radius: var(--radius); background: var(--surface); border: 1px solid var(--line); border-left: 4px solid var(--sev); text-decoration: none; color: var(--fg); }
.badge .n { font-size: var(--step-2); font-weight: 600; font-variant-numeric: tabular-nums; line-height: 1.1; }
.badge .label { font-size: var(--step--1); color: var(--muted); }
.badge.zero { border-left-color: var(--line); }
.badge.zero .n { color: var(--muted); }
a.badge:hover { border-color: var(--sev); }
.categories { display: flex; flex-wrap: wrap; gap: 6px 8px; font-size: var(--step--1); }
.cat { display: inline-flex; gap: 6px; align-items: baseline; padding: 3px 10px; border-radius: 999px; background: var(--sev-bg, var(--sunken)); }
.cat b { font-weight: 600; font-variant-numeric: tabular-nums; }

details.section { background: var(--surface); border: 1px solid var(--line); border-radius: var(--radius); min-width: 0; }
details.section > summary { list-style: none; cursor: pointer; display: flex; flex-wrap: wrap; align-items: center; gap: 10px; padding: 14px 18px; font-weight: 600; }
details.section > summary::-webkit-details-marker { display: none; }
details.section > summary::before { content: ""; width: 7px; height: 7px; border-right: 2px solid var(--muted); border-bottom: 2px solid var(--muted); transform: rotate(-45deg); transition: transform 0.15s; flex: none; }
details.section[open] > summary::before { transform: rotate(45deg); }
@media (prefers-reduced-motion: reduce) { details.section > summary::before { transition: none; } }
.count { font-size: var(--step--1); font-weight: 600; font-variant-numeric: tabular-nums; padding: 1px 9px; border-radius: 999px; color: var(--sev, var(--muted)); background: var(--sev-bg, var(--sunken)); }
summary .aside { margin-left: auto; font-weight: 400; font-size: var(--step--1); color: var(--muted); }
.section-body { border-top: 1px solid var(--line); }
.scroll { overflow-x: auto; }
/* a table wider than its panel scrolls, and its wrapper is then made a region that can be reached by keyboard by the page script */
.scroll:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
table { border-collapse: collapse; width: 100%; font-size: var(--step--1); }
th { text-align: left; font-weight: 600; color: var(--muted); padding: 9px 14px; background: var(--sunken); white-space: nowrap; }
td { padding: 10px 14px; border-top: 1px solid var(--line); vertical-align: top; }
td.msg { min-width: 18rem; }
.chip, .c { display: inline-block; font-family: var(--font-mono); font-size: 0.75rem; font-weight: 500; padding: 1px 7px; border-radius: 4px; color: var(--sev, var(--fg)); background: var(--sev-bg, var(--sunken)); white-space: nowrap; text-decoration: none; }
a.chip:hover { text-decoration: underline; }
.fragment { margin: 6px 0 0; padding: 6px 9px; font-family: var(--font-mono); font-size: 0.75rem; background: var(--sunken); border-radius: 4px; white-space: pre-wrap; overflow-wrap: anywhere; }
.desc td:first-child { width: 1%; }
.image-details th { width: 1%; border-top: 1px solid var(--line); vertical-align: top; }
.image-details td, .images .url { overflow-wrap: anywhere; }
.images .url { min-width: 16rem; }
.ref { color: var(--muted); }
.all-clear { border-radius: var(--radius); padding: 14px 16px; color: var(--ok); background: var(--ok-bg); font-weight: 500; }
.not-made { margin-bottom: 12px; padding: 10px 16px; border-left: 3px solid var(--line); background: var(--sunken); border-radius: var(--radius); color: var(--muted); font-size: var(--step--1); }
.not-made p, .not-made ul { margin: 0; }
.not-made ul { padding-left: 1.4em; margin-top: 4px; }

.listing-options { display: none; padding: 10px 18px; font-size: var(--step--1); border-bottom: 1px solid var(--line); }
.listing-options label { display: inline-flex; align-items: center; gap: 8px; cursor: pointer; }
.listing-options input { margin: 0; width: 16px; height: 16px; accent-color: var(--accent); }
/* long lines wrap to the right of the line numbers, 2ch further in than the start of the line */
.listing { margin: 0; padding: 8px 0; font-family: var(--font-mono); font-size: 0.78rem; line-height: 1.6; counter-reset: ln; overflow-x: auto; }
.listing > span { display: block; white-space: pre-wrap; overflow-wrap: anywhere; padding-right: 16px; }
.listing > span[id] { padding-left: calc(8ch + 14px); text-indent: calc(-8ch - 14px); }
/* not wrapped: the listing scrolls in its own box, so that its horizontal scrollbar can always be reached */
@supports selector(:has(*)) {
	.listing-options { display: block; }
	.listing-options:has(input:not(:checked)) + .listing { overflow: auto; max-height: 80vh; }
	.listing-options:has(input:not(:checked)) + .listing > span[id] { white-space: pre; }
}
.listing > span[id] { counter-increment: ln; }
.listing > span[id]::before { content: counter(ln); display: inline-block; text-indent: 0; width: 6ch; margin-right: 14px; text-align: right; color: var(--muted); font-variant-numeric: tabular-nums; }
.listing > span.s-error, .listing > span.s-warn, .listing > span.s-info, .listing > span.s-supp { background: var(--sev-bg); box-shadow: inset 3px 0 0 var(--sev); }
.listing > span.s-error::before, .listing > span.s-warn::before, .listing > span.s-info::before, .listing > span.s-supp::before { color: var(--sev); font-weight: 600; }
.listing > span.f { padding-left: calc(6ch + 14px); font-family: var(--font-sans); font-size: var(--step--1); color: var(--sev); background: var(--sev-bg); box-shadow: inset 3px 0 0 var(--sev); }

.cov-legend { display: flex; flex-wrap: wrap; gap: 6px 16px; padding: 10px 18px; font-size: var(--step--1); color: var(--muted); border-bottom: 1px solid var(--line); align-items: center; }
.cov-legend .cov { margin-right: 6px; vertical-align: -2px; }
.cov-table td { vertical-align: middle; }
.cov-table .n { text-align: right; font-variant-numeric: tabular-nums; }
.cov-days { display: grid; grid-auto-flow: column; grid-auto-columns: 10px; gap: 2px; }
.cov { display: inline-block; width: 10px; height: 14px; border-radius: 2px; background: var(--line); }
.cov.full { background: var(--ok); }
.cov.partial { background: var(--warn); }
.cov.none { background: var(--error); }
.cov.indeterminate { background: var(--line); }
.cov.today { outline: 2px solid var(--fg); outline-offset: 1px; }
.trav-summary { display: flex; flex-wrap: wrap; gap: 6px 18px; padding: 12px 18px; font-size: var(--step--1); color: var(--muted); border-bottom: 1px solid var(--line); }
.trav-summary b { color: var(--fg); font-variant-numeric: tabular-nums; }
.filters { display: flex; flex-wrap: wrap; gap: 6px; padding: 10px 18px; border-bottom: 1px solid var(--line); align-items: center; }
.filters .lbl { font-size: var(--step--1); color: var(--muted); margin-right: 4px; }
.filters button { font: inherit; font-size: var(--step--1); padding: 3px 10px; border-radius: 999px; border: 1px solid var(--line); background: var(--surface); color: var(--fg); cursor: pointer; }
.filters button[aria-pressed="true"] { background: var(--accent-soft); border-color: var(--accent); color: var(--accent); }
.trav td:first-child { min-width: 22rem; padding-left: calc(14px + var(--i, 0px)); }
.trav td:first-child a { font-weight: 500; }
.trav td:nth-child(2) { min-width: 16rem; }
.url { display: block; font-family: var(--font-mono); font-size: 0.72rem; color: var(--muted); overflow-wrap: anywhere; }
.d2 { --i: 18px; } .d3 { --i: 36px; } .d4 { --i: 54px; } .d5 { --i: 72px; } .d6 { --i: 90px; } .d7 { --i: 108px; } .d8 { --i: 126px; } .d9 { --i: 144px; } .d10 { --i: 162px; }
.trav tbody tr:not(.d1) td:first-child { background: linear-gradient(var(--line), var(--line)) no-repeat calc(var(--i) + 4px) 0 / 2px 100%; }
.trav td:nth-child(2) > * { margin: 0 4px 4px 0; }
/* a document with no findings has no code chips, so it is labelled instead */
.trav tr.s-ok td:nth-child(2)::before { content: "No findings"; display: inline-block; font-size: 0.72rem; font-weight: 600; text-transform: uppercase; letter-spacing: 0.05em; padding: 1px 8px; border-radius: 999px; color: var(--sev); background: var(--sev-bg); }
.dbg { display: block; font-size: var(--step--1); color: var(--muted); }
.trav td:last-child { text-align: right; font-variant-numeric: tabular-nums; color: var(--muted); white-space: nowrap; }
.trav[data-show="error"] tbody tr:not(.s-error, .s-fatal), .trav[data-show="warn"] tbody tr:not(.s-warn),
.trav[data-show="info"] tbody tr:not(.s-info), .trav[data-show="ok"] tbody tr:not(.s-ok) { display: none; }

#results { display: contents; }
.live-note { margin: 0; }
.trav tr.s-pending td:first-child { color: var(--muted); }
.trav .pending { font-size: var(--step--1); color: var(--muted); font-style: italic; }
footer { color: var(--muted); font-size: var(--step--1); display: flex; flex-wrap: wrap; gap: 8px 20px; justify-content: space-between; border-top: 1px solid var(--line); padding-top: 16px; }
.timing td:not(:first-child), .timing th:not(:first-child) { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
.timing tr.s-warn td:nth-child(7) { color: var(--sev); font-weight: 600; }
.timing td.url { font-size: var(--step--1); }
.timing-note { margin: 0; padding: 10px 18px; border-top: 1px solid var(--line); }
.stats h2 { padding: 14px 18px 10px; }
.stats table { border-top: 1px solid var(--line); }
.market > h2, .market > h3, .market > p, .market > ul { padding: 0 18px; }
.market > h2 { padding-top: 14px; }
.market > h3 { padding-top: 6px; font-size: var(--step-0); }
.market > ul { margin: 0 0 0 18px; }
.market table { border-top: 1px solid var(--line); margin-bottom: 12px; }
/* a narrow screen (issue #275): a compact form with larger touch targets, and the findings as a list */
@media ${NARROW_SCREEN} {
	.badges { grid-template-columns: repeat(2, minmax(0, 1fr)); }
	.source-row { grid-template-columns: 1fr; }
	form.panel { padding: 16px; gap: 16px; }
	details.more > summary { display: flex; align-items: center; gap: 10px; min-height: 44px; cursor: pointer; font-weight: 600; color: var(--accent); list-style: none; }
	details.more > summary::-webkit-details-marker { display: none; }
	details.more > summary::before { content: ""; width: 7px; height: 7px; border-right: 2px solid currentColor; border-bottom: 2px solid currentColor; transform: rotate(-45deg); flex: none; }
	details.more[open] > summary::before { transform: rotate(45deg); }
	.seg span, .choice .seg span, .source-row .seg span { display: flex; align-items: center; min-height: 44px; padding: 8px 14px; }
	.check { min-height: 44px; align-items: center; }
	.check input { width: 22px; height: 22px; margin: 0; }
	.check .hint, .check .note { align-self: start; }
	.field input, .choice select, .traverse-limit input, .theme select { min-height: 44px; }
	.traverse-limit { grid-template-columns: 1fr; margin-left: 0; }
	.traverse-limit input { width: 100%; }
	.actions button.primary { min-height: 44px; flex: 1 1 100%; }
	.masthead-row { align-items: center; }
	.masthead nav a { display: inline-flex; align-items: center; min-height: 44px; }
	.findings thead { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
	.findings, .findings tbody, .findings tr, .findings td { display: block; }
	.findings tr { padding: 10px 14px; border-top: 1px solid var(--line); }
	.findings td { padding: 0; border: 0; }
	.findings td + td { margin-top: 6px; }
	.findings td.msg { min-width: 0; overflow-wrap: anywhere; }
	.fragment { max-height: 50vh; overflow: auto; }
	.trav td:first-child { min-width: 14rem; }
	.trav td:nth-child(2), .images .url { min-width: 10rem; }
	details.section > summary { padding: 12px 14px; }
}
`.replace(/\n\t*/g, "\n")

/**
 * the top of a page, up to and including the message of the day
 *
 * @param {string}  pageTitle  the title
 * @param {boolean} secure     whether the page is served over HTTPS
 * @param {string}  label      the heading, if not the title
 * @param {string}  motd       the message of the day (HTML from the configuration files, issue #190)
 * @param {boolean} scriptInHead  whether the page script is loaded (deferred) from the head. The /check page loads it
 *                                after the form instead, so that the form works while the results are still arriving.
 *                                The theme script is always loaded from the head, and not deferred, so that the
 *                                theme the user chose is set before the page is first drawn (issue #275)
 * @returns {string} the HTML
 */
export function PAGE_TOP(pageTitle: string, secure: boolean, label?: string, motd?: string, scriptInHead: boolean = true): string {
	// dont allow Chrome to translate the page - seems to 'detect' German
	const METAS = raw('<meta charset="utf-8"><meta name="google" content="notranslate"><meta name="viewport" content="width=device-width, initial-scale=1">')
	const HEAD = html`<head>${METAS}<title>${pageTitle}</title><link rel="stylesheet" href="${STYLESHEET_ASSET.href}"><script src="${THEME_ASSET.href}"></script>${scriptInHead && html`<script src="${SCRIPT_ASSET.href}" defer></script>`}</head>`
	const BARS = html`<div class="bars" aria-hidden="true">${raw("<span></span>".repeat(7))}</div>`
	const NAV = html`<nav aria-label="Validator links"><a href="${pkg?.repository?.url}" target="_blank" rel="noopener noreferrer">Source</a><a href="${pkg?.bugs?.url}" target="_blank" rel="noopener noreferrer">Report an issue</a><a href="/stats">Statistics</a></nav>`
	// the theme choice is shown by the theme script, so without JavaScript the page follows the system setting (issue #275)
	const THEME_CHOICE = html`<label class="theme" hidden>Theme <select id="theme"><option value="system">System</option><option value="light">Light</option><option value="dark">Dark</option></select></label>`
	const MASTHEAD = html`<header class="masthead">${BARS}<div class="masthead-row"><div class="brand"><h1>${label ?? pageTitle}</h1><span class="version">${pkg.name} v${pkg.version} · ${secure ? "https" : "http"}</span></div><div class="masthead-links">${NAV}${THEME_CHOICE}</div></div></header>`
	// the message of the day is HTML provided by whoever runs the server
	const MOTD = motd && html`<div class="motd">${raw(motd)}</div>`
	return html`<!DOCTYPE html>\n<html lang="en">${HEAD}<body><div class="page">${MASTHEAD}${MOTD}`.markup
}

export const PAGE_BOTTOM =
	html`<footer><span>${pkg.name} v${pkg.version} by ${text(pkg.author)}</span><span>Report issues at <a href="${pkg?.bugs?.url}">${pkg?.bugs?.url}</a></span></footer></div></body></html>`
		.markup

// the CSS class for each value of ErrorList.severity(), used by the severity filter of the traversed documents table
const SEVERITY_CLASS = ["s-ok", "s-debug", "s-info", "s-warn", "s-error", "s-fatal"]
const LIST_CLASS: Record<SeverityList, string> = { fatals: "s-fatal", errors: "s-error", warnings: "s-warn", informationals: "s-info", suppressed: "s-supp" }

// the parts of a page, written in order by sendHTML()
type Parts = Generator<HTML | string>

const tabulateMessage = function* (value: ErrorType): Parts {
	const anchor = HasProperty(value, "line") ? `#line-${value.line}` : null
	const code = text(value.code)
	yield "<tr>"
	if (SHOW_LINE_NUMBER) yield html`<td>${HasProperty(value, "line") ? value.line : ""}</td>`
	yield html`<td>${anchor ? html`<a class="chip" href="${anchor}">${code}</a>` : html`<span class="chip">${code}</span>`}</td>`
	yield html`<td class="msg">${text(value.message)}${value.element && html`<pre class="fragment">${text(value.element)}</pre>`}</td>`
	yield "</tr>"
}

const lineCompareFn = (a: ErrorType, b: ErrorType) => (a?.line && b?.line ? a.line - b.line : 0)

// a collapsible section of the results, open unless stated
const sectionStart = (id: string, title: string | HTML, count: string, severityClass: string, aside?: string, open = true) =>
	html`<details class="section ${severityClass}" id="${id}"${open && raw(" open")}><summary>${title} <span class="count">${count}</span>${aside && html`<span class="aside">${aside}</span>`}</summary><div class="section-body">`
const SECTION_END = "</div></details>"

const ErrorTable = function* (errors: ErrorType[], id: string, title: string | HTML, severityClass: string, open = true): Parts {
	yield sectionStart(id, title, formatCount(errors.length), severityClass, MESSAGES_IN_ORDER ? "in document order" : undefined, open)
	yield html`<div class="scroll"><table class="findings"><thead><tr>${SHOW_LINE_NUMBER && raw("<th>Line</th>")}<th scope="col">Code</th><th scope="col">Finding</th></tr></thead><tbody>`
	if (MESSAGES_IN_ORDER) errors.sort(lineCompareFn)
	for (const e of errors) yield* tabulateMessage(e)
	yield `</tbody></table></div>${SECTION_END}`
}

// how the type of a message attached to a line in the marked up document is shown
const MESSAGE_TYPE: [string, string][] = [
	[FATAL, "Fatal"],
	[ERROR, "Error"],
	[APPLICATION, "Application error"],
	[WARNING, "Warning"],
	[SUPPRESSED, "Suppressed"],
]
const messageText = (message: string): string => {
	const type = MESSAGE_TYPE.find(([prefix]) => message.startsWith(`${prefix} `))
	return type ? `${type[1]} ${message.slice(type[0].length + 1)}` : message
}

// what the results of a document show: the live view of the document's own results (while the documents it traverses
// into are validated) has no head, as the live view has its own, and no marked up listing, which comes in the final
// results. Its findings are collapsed, so the traversed documents below them can be seen as they are added
type ResultsParts = { head: boolean; listing: boolean; open: boolean }
const ALL_PARTS: ResultsParts = { head: true, listing: true, open: true }

function* tabulateResults(source: string, error: string[] | undefined, errs: ErrorList | undefined, parts: ResultsParts = ALL_PARTS): Parts {
	if (!error && !errs) return // nothing has been validated yet

	if (parts.head) yield* resultsHead(source, errs)
	if (error) yield html`<div class="alert s-error" role="alert">${error.map((e) => html`<p>${text(e)}</p>`)}</div>`
	yield* resultsBody(error, errs, parts)
}

// the section of a market on the /markets page (issue #119)
// the name of the choice that is no market, the A177 baseline (issue #119)
const NO_MARKET_NAME = "None (A177 baseline)"
const marketLink = (id: string): string => `/markets#${encodeURIComponent(id)}`

// the flag of a market (issue #265), or nothing for a market without one. Next to the market's name, it is decorative (an
// empty alt, with the name as its tooltip); in place of the name, its alt is the name
const flagImage = (flag: string | undefined, name: string, inPlaceOfName = false): HTML | undefined => {
	const asset = flagAsset(flag)
	return asset && html`<img class="flag" src="${asset.href}" alt="${inPlaceOfName ? name : ""}" title="${name}">`
}
const marketFlag = (id: string, name: string, inPlaceOfName = false): HTML | undefined => flagImage(findMarket(id)?.flag, name, inPlaceOfName)
// a market with its flag before its name and id, such as "Germany (DE)"
const marketName = (id: string, name: string): HTML => {
	const flag = marketFlag(id, name)
	return html`${flag && html`${flag} `}${name} (${id})`
}

function* resultsHead(source: string, errs: ErrorList | undefined): Parts {
	// the market the document was validated for (issue #119)
	const market = errs?.market && html`for the market <a href="${marketLink(errs.market.id)}">${marketName(errs.market.id, errs.market.name)}</a>`
	// and the image variant of its requests (issue #153)
	const variant = errs?.imageVariant && html`with image variant ${errs.imageVariant}`
	// and the User-Agent of its requests (issue #208)
	const userAgent = errs?.userAgent && html`requested as <code>${errs.userAgent.value}</code>`
	const meta = joinHTML(
		[errs?.type, market, variant, userAgent, errs?.timing && timingSummary(errs.timing)].filter((m) => m && m.length > 0),
		raw(" · ")
	)
	yield html`<section class="results-head" aria-label="Results"><span class="eyebrow">Results</span><div class="source">${source}</div>${meta.length > 0 && html`<div class="meta">${meta}</div>`}</section>`
}

function* resultsBody(error: string[] | undefined, errs: ErrorList | undefined, parts: ResultsParts): Parts {
	let resultsShown = false
	if (errs) {
		const badge = (count: number, id: string, label: string, severityClass: string) =>
			count > 0
				? html`<a class="badge ${severityClass}" href="#${id}"><span class="n">${formatCount(count)}</span><span class="label">${label}</span></a>`
				: html`<span class="badge zero ${severityClass}"><span class="n">0</span><span class="label">${label}</span></span>`
		// the checks that depend on the request and were not made, as the URL of the document was not given (issue #271)
		if (errs.checksNotMade?.length)
			yield html`<div class="not-made" role="note"><p>The URL this document was requested with was not given (<code>url=</code>, or <b>Requested from</b> on this form), so these checks, which depend on the request, were not made:</p><ul>${errs.checksNotMade.map((c) => html`<li>${c}</li>`)}</ul></div>`
		yield html`<div class="badges">${badge(errs.numFatals(), "fatals", "fatal", "s-fatal")}${badge(errs.numErrors(), "errors", "errors", "s-error")}${badge(errs.numWarnings(), "warnings", "warnings", "s-warn")}${badge(errs.numInformationals(), "informationals", "informational", "s-info")}${errs.numSuppressed() > 0 && badge(errs.numSuppressed(), "suppressed", "suppressed by the market", "s-supp")}</div>`

		if (errs.numCountsFatal() > 0 || errs.numCountsErr() > 0 || errs.numCountsWarn() > 0 || errs.numCountsInfo() > 0) {
			yield `<div class="categories" role="group" aria-label="Counts by category">`
			for (const f of errs.countsFatal) yield html`<span class="cat s-fatal">${text(f.key)} <b>${formatCount(f.count)}</b></span>`
			for (const e of errs.countsErr) yield html`<span class="cat">${text(e.key)} <b>${formatCount(e.count)}</b></span>`
			for (const w of errs.countsWarn) yield html`<span class="cat s-warn">${text(w.key)} <b>${formatCount(w.count)}</b></span>`
			for (const i of errs.countsInfo) yield html`<span class="cat s-info">${text(i.key)} <b>${formatCount(i.count)}</b></span>`
			yield "</div>"
			resultsShown = true
		}

		if (errs.numFatals() > 0) {
			yield* ErrorTable(errs.fatals, "fatals", "Fatal errors (further validation aborted)", "s-fatal", parts.open)
			resultsShown = true
		}

		if (errs.numErrors() > 0) {
			yield* ErrorTable(errs.errors, "errors", "Errors", "s-error", parts.open)
			resultsShown = true
		}

		if (errs.numWarnings() > 0) {
			yield* ErrorTable(errs.warnings, "warnings", "Warnings", "s-warn", parts.open)
			resultsShown = true
		}

		if (errs.numInformationals() > 0) {
			yield* ErrorTable(errs.informationals, "informationals", "Informational", "s-info", parts.open)
			resultsShown = true
		}

		// the findings that the market of the validation suppresses (issue #119), which are not counted above
		if (errs.numSuppressed() > 0)
			yield* ErrorTable(errs.suppressed, "suppressed", html`Suppressed by the market${errs.market && html` ${marketName(errs.market.id, errs.market.name)}`}`, "s-supp", parts.open)

		if (errs.debugs.length > 0) {
			yield sectionStart("debug", "Debug messages", formatCount(errs.debugs.length), "s-debug")
			yield `<div class="scroll"><table class="findings"><thead><tr><th scope="col">Code</th><th scope="col">Message</th></tr></thead><tbody>`
			for (const d of errs.debugs) yield html`<tr><td><span class="chip">${d.code}</span></td><td class="msg">${d.message}</td></tr>`
			yield `</tbody></table></div>${SECTION_END}`
			resultsShown = true
		}
	}

	if (!error && !resultsShown) yield `<div class="all-clear">No errors, warnings or informational messages</div>`
	else if (errs?.errorDescriptions.length) {
		yield sectionStart("descriptions", "What the codes mean", formatCount(errs.errorDescriptions.length), "")
		yield `<div class="scroll"><table class="desc findings"><tbody>`
		for (const desc of errs.errorDescriptions) {
			yield html`<tr><td><span class="chip">${text(desc.code)}</span></td>`
			// the first line break of the description starts a new line
			const description = desc.description ?? "",
				breakAt = description.indexOf("\n")
			yield html`<td>${breakAt < 0 ? text(description) : html`${text(description.slice(0, breakAt))}${BR}${text(description.slice(breakAt + 1))}`}`
			if (desc.clause && desc.clause.length)
				yield html`${description ? BR : ""}<span class="ref">Reference: ${desc.url ? html`<a href="${desc.url}" target="_blank" rel="noopener noreferrer">${desc.clause}</a>` : desc.clause}</span>`
			yield "</td></tr>"
		}
		yield `</tbody></table></div>${SECTION_END}`
	}

	if (parts.listing && errs && errs.markupXML && errs.markupXML.length > 0) {
		const flagged = errs.markupXML.reduce((n, line) => n + (line.validationErrors?.length ? 1 : 0), 0)
		yield sectionStart(
			"listing",
			"Document with findings marked",
			plural(errs.markupXML.length, "line", "lines"),
			"",
			flagged > 0 ? `${plural(flagged, "line", "lines")} with findings` : undefined
		)
		// the stylesheet reads the checkbox, so it needs no script (issue #205)
		yield `<div class="listing-options"><label><input type="checkbox" id="wrapLines" checked>Wrap long lines</label></div>`
		yield `<pre class="listing">`
		for (const line of errs.markupXML) {
			if (line.validationErrors?.length) {
				const all = line.validationErrors.join(" ")
				const severityClass =
					all.includes(FATAL) || all.includes(ERROR) || all.includes(APPLICATION) ? "s-error" : all.includes(WARNING) ? "s-warn" : all.includes(INFORMATION) ? "s-info" : "s-supp"
				yield html`<span id="line-${line.ix}" class="${severityClass}">${text(line.value)}</span>`
				yield html`<span class="f ${severityClass}">${joinHTML(
					line.validationErrors.map((message) => text(messageText(message))),
					BR
				)}</span>`
			} else yield html`<span id="line-${line.ix}">${text(line.value)}</span>`
		}
		yield `</pre>${SECTION_END}`
	}
}

// the links to validate a traversed document on its own keep the market of the validation that traversed into it (issue
// #119). They always name it, "none" included, so that they do not depend on the default market of a deployment (issue #209),
// and the revision in the User-Agent that the document was requested with (issue #208)
function* nested_error_row(req: express.Request, errs: ErrorList | undefined, depth: number, market: string, uaRevision?: string): Parts {
	if (!errs || errs.nestedErrors.length == 0) return
	const forMarket = `&market=${encodeURIComponent(market)}${uaRevision ? `&ua_revision=${encodeURIComponent(uaRevision)}` : ""}`
	for (const nest of errs.nestedErrors) {
		const severity = nest.severity()
		let validator = undefined,
			refer: HTML = raw("<b><i>unknown</i></b>")
		if (nest.source && nest.description) {
			switch (nest.type) {
				case "SL":
					validator = `${req.protocol}://${req.host}/validate_sl?url=${encodeURIComponent(nest.source)}${forMarket}`
					break
				case PLAYLIST_TYPE:
					validator = `${req.protocol}://${req.host}/validate_pl?url=${encodeURIComponent(nest.source)}${forMarket}`
					break
				case CG_REQUEST_SCHEDULE_TIME:
				case CG_REQUEST_SCHEDULE_NOWNEXT:
				case CG_REQUEST_SCHEDULE_WINDOW:
				case CG_REQUEST_PROGRAM:
				case CG_REQUEST_MORE_EPISODES:
				case CG_REQUEST_BS_CATEGORIES:
				case CG_REQUEST_BS_LISTS:
				case CG_REQUEST_BS_CONTENTS:
					validator = `${req.protocol}://${req.host}/validate_cg?url=${encodeURIComponent(nest.source)}&type=${encodeURIComponent(nest.type)}${forMarket}`
					break
				default:
					// an XML AIT is validated with the role it has in the referring document
					if (nest.type?.startsWith(AIT_TYPE_PREFIX))
						validator = `${req.protocol}://${req.host}/validate_ait?url=${encodeURIComponent(nest.source)}&role=${encodeURIComponent(nest.type.slice(AIT_TYPE_PREFIX.length))}${forMarket}`
			}
			// only link to HTTP(S) locations - the source is taken from the validated document and could be a javascript: or data: URL
			let isHTTP = false
			try {
				isHTTP = isHTTPURL(nest.source)
			} catch {
				/* malformed %-encoding in the URL */
			}
			const href = validator ?? (isHTTP ? nest.source : undefined)
			refer = href ? html`<a target="_blank" rel="noopener noreferrer" href="${href}">${nest.description}</a>` : html`${nest.description}`
		}
		// the codes reported are shown as chips in their severity colours; the row's class is used by the severity filter
		yield html`<tr class="${SEVERITY_CLASS[severity]} d${Math.min(depth, 10)}"><td>${refer}${nest.source && html`<span class="url">${nest.source}</span>`}</td><td>`
		for (const list of ["fatals", "errors", "warnings", "informationals", "suppressed"] as SeverityList[])
			for (const [code, count] of nest.codesReported(list)) yield html`<span class="c ${LIST_CLASS[list]}">${code}${count > 1 && ` ×${count}`}</span>`
		for (const msg of nest.debugs) yield html`<span class="dbg">${msg.code} ${msg.message}</span>`
		yield html`</td><td>${(nest.references ?? 1) > 1 && formatCount(nest.references!)}</td></tr>`
		yield* nested_error_row(req, nest, depth + 1, market, uaRevision)
	}
}

// the rows of the traversed documents table, the documents validated and those skipped (a traversal limit was reached), and
// the further references to them that were not requested again. These are the counts of the JSON summary (JSON_results.mts)
function traversalCounts(errs: ErrorList): { rows: number; documents: number; skipped: number; repeats: number } {
	let rows = 0,
		skipped = 0,
		repeats = 0
	const pending = [...errs.nestedErrors]
	while (pending.length > 0) {
		const nest = pending.pop()!
		rows++
		if (skippedTraversal(nest)) skipped++
		repeats += (nest.references ?? 1) - 1
		pending.push(...nest.nestedErrors)
	}
	return { rows, documents: rows - skipped, skipped, repeats }
}

function* reportNestedErrors(req: express.Request, errs: ErrorList | undefined): Parts {
	if (!errs || errs.nestedErrors.length == 0) return

	const { rows, documents, skipped, repeats } = traversalCounts(errs)
	yield sectionStart("traversed", "Traversed documents", formatCount(rows), "", "in the order referenced")
	yield html`<div class="trav-summary"><span><b>${formatCount(documents)}</b> ${documents == 1 ? "document" : "documents"} validated</span>${skipped > 0 && html`<span><b>${formatCount(skipped)}</b> skipped (document or depth limit)</span>`}${repeats > 0 && html`<span><b>${formatCount(repeats)}</b> further ${repeats == 1 ? "reference" : "references"} not requested again</span>`}</div>`
	const filter = (show: string, label: string) => html`<button type="button" data-show="${show}" aria-pressed="${String(show == "all")}">${label}</button>`
	yield html`<div class="filters" role="group" aria-label="Show traversed documents" hidden><span class="lbl">Show</span>${filter("all", "All")}${filter("error", "Errors")}${filter("warn", "Warnings")}${filter("info", "Informational")}${filter("ok", "No findings")}</div>`
	yield `<div class="scroll"><table class="trav" id="trav" data-show="all"><thead><tr><th scope="col">Document</th><th scope="col">Result</th><th scope="col">References</th></tr></thead><tbody>`

	yield* nested_error_row(req, errs, 1, errs.market?.id ?? NO_MARKET, errs.userAgent?.revision)
	yield `</tbody></table></div>${SECTION_END}`
}

// the coverage of the schedule of each service, as a row of days (issue #122): a strip of cells, green for a day the
// programme events cover, orange for part of a day, red for none, and grey when a traversal limit left it indeterminate
const COVERAGE_LABEL: Record<DayState, string> = { full: "fully covered", partial: "partly covered", none: "not covered", indeterminate: "indeterminate (traversal limit)" }

function* reportScheduleCoverage(errs: ErrorList | undefined): Parts {
	const services = errs?.scheduleCoverage
	if (!services || services.length == 0) return
	const today = new Date().toISOString().slice(0, 10)
	const { daysBefore, daysAfter } = services[0]
	const gaps = services.filter((s) => s.counts.partial + s.counts.none > 0).length
	const span = daysBefore == daysAfter ? `${daysBefore} days either side of today` : `${daysBefore} days before and ${daysAfter} days after today`
	yield sectionStart("coverage", "Schedule coverage", formatCount(services.length), gaps > 0 ? "s-warn" : "", `${span} (UTC)`)
	yield html`<div class="cov-legend">${DAY_STATES.map((state) => html`<span><span class="cov ${state}"></span>${COVERAGE_LABEL[state]}</span>`)}<span>The outlined day is today. A gap of up to ${COVERAGE_TOLERANCE_MS / 60000} minutes is not counted.</span></div>`
	yield `<div class="scroll"><table class="cov-table"><thead><tr><th scope="col">Service</th><th scope="col" class="n">Full</th><th scope="col" class="n">Partial</th><th scope="col" class="n">None</th><th scope="col" class="n">Indeterminate</th><th scope="col">Days</th></tr></thead><tbody>`
	for (const service of services) {
		const { full, partial, none, indeterminate } = service.counts
		const label = `${service.service}: ${full} days fully covered, ${partial} partly, ${none} not covered, ${indeterminate} indeterminate`
		const days = service.days.map(
			(d) => html`<span class="cov ${d.state}${d.date == today && raw(" today")}" title="${d.date}: ${COVERAGE_LABEL[d.state]}, ${formatCount(d.coveredMinutes)} minutes"></span>`
		)
		const users = service.services.filter((s) => s != service.service)
		yield html`<tr class="${partial + none > 0 ? "s-warn" : "s-ok"}"><td class="url">${service.service}${users.length > 0 && html`<br><span class="hint">for ${users.join(", ")}</span>`}</td><td class="n">${formatCount(full)}</td><td class="n">${formatCount(partial)}</td><td class="n">${formatCount(none)}</td><td class="n">${formatCount(indeterminate)}</td><td><div class="cov-days" role="img" aria-label="${label}">${days}</div></td></tr>`
	}
	yield `</tbody></table></div>${SECTION_END}`
}

// a duration, e.g. "850 ms", "15.2 s" or "7 min 12 s"
const formatDuration = (ms: number): string => {
	if (ms < 1000) return `${Math.round(ms)} ms`
	if (ms < 60000) return `${(ms / 1000).toFixed(1)} s`
	const s = Math.round(ms / 1000)
	return s < 3600 ? `${Math.floor(s / 60)} min ${s % 60} s` : `${Math.floor(s / 3600)} h ${Math.floor((s % 3600) / 60)} min`
}

// how long the validation took, and what it retrieved, for the results header
function timingSummary(timing: ValidationTiming): HTML {
	const parts: (string | HTML)[] = [`validated in ${formatDuration(timing.durationMs)}`]
	if (timing.documentsTraversed > 0) parts.push(plural(timing.documentsTraversed, "document traversed", "documents traversed"))
	if (timing.resourcesRetrieved > 0)
		parts.push(
			`${plural(timing.resourcesRetrieved, "resource retrieved", "resources retrieved")}${timing.imagesChecked > 0 ? ` (${plural(timing.imagesChecked, "image", "images")} checked)` : ""}`
		)
	if (timing.timeouts > 0) parts.push(html`<a href="#timing">${plural(timing.timeouts, "timeout", "timeouts")}</a>`)
	return joinHTML(parts, raw(" · "))
}

// the time spent retrieving from each host, which shows which servers slowed the validation down
function* reportTiming(errs: ErrorList | undefined): Parts {
	const timing = errs?.timing
	if (!timing || timing.hosts.length == 0) return
	yield sectionStart(
		"timing",
		"Retrieval timing",
		plural(timing.requests, "request", "requests"),
		timing.timeouts > 0 ? "s-warn" : "",
		`${plural(timing.hosts.length, "host", "hosts")}, most time first`,
		false
	)
	yield `<div class="scroll"><table class="timing"><thead><tr><th scope="col">Host</th><th scope="col">Requests</th><th scope="col">Total time</th><th scope="col">Average</th><th scope="col">95%</th><th scope="col">Slowest</th><th scope="col">Timeouts</th><th scope="col">Errors</th></tr></thead><tbody>`
	for (const h of timing.hosts)
		yield html`<tr${h.timeouts > 0 && raw(' class="s-warn"')}><td class="url">${h.host}</td><td>${formatCount(h.requests)}</td><td>${formatDuration(h.totalMs)}</td><td>${formatDuration(h.averageMs)}</td><td>${formatDuration(h.p95Ms)}</td><td>${formatDuration(h.maxMs)}</td><td>${h.timeouts > 0 && formatCount(h.timeouts)}</td><td>${h.errors > 0 && formatCount(h.errors)}</td></tr>`
	yield `</tbody></table></div><p class="hint timing-note">Times are for each retrieval once it started. Retrievals from different hosts run at the same time, so the totals add up to more than the validation took.</p>${SECTION_END}`
}

// the characteristics of an image, for the details of the images checked (issue #203)
const imageDimensions = (image: ImageCharacteristics | undefined): string | undefined =>
	image?.width != undefined && image.height != undefined ? `${image.width} × ${image.height}` : undefined
const imageShape = (image: ImageCharacteristics | undefined): string | undefined =>
	image?.aspectRatio == undefined ? undefined : `${image.aspectRatio}${image.shape ? ` (${image.shape})` : ""}`
const imageFormat = (image: ImageCharacteristics | undefined): string | undefined => image && `${FORMAT_NAME[image.format]}${image.problem ? ` (${image.problem})` : ""}`
const imageStatus = (response: ImageResponse): string => response.error ?? `${response.status} ${response.statusText ?? ""}`.trim()
const percent = (share: number): string => `${Number((share * 100).toFixed(1))}%`
const imageLink = (url: string): HTML => (isHTTPURL(url) ? html`<a href="${url}" target="_blank" rel="noreferrer">${url}</a>` : html`${url}`)

type Characteristic = [string, string | HTML | undefined]
const characteristicsOf = (image: ImageCharacteristics | undefined): Characteristic[] => [
	["Format", imageFormat(image)],
	["Dimensions", imageDimensions(image)],
	["Aspect ratio", imageShape(image)],
	["File size", image?.size == undefined ? undefined : plural(image.size, "byte", "bytes")],
	["Bits per component", image?.bitsPerComponent == undefined ? undefined : String(image.bitsPerComponent)],
	["Colour space", image?.cmyk ? "CMYK" : undefined],
	["Pixel aspect ratio", image?.pixelAspect && `${image.pixelAspect.x}:${image.pixelAspect.y}`],
	["Transparency", image?.transparency == undefined ? undefined : image.transparency ? "yes" : "no"],
]
const pixelsOf = ({ pixels }: ImageDetails): Characteristic[] =>
	!pixels
		? []
		: !pixels.readable
			? [["Pixels", pixels.problem]]
			: [
					["Transparent pixels", percent(pixels.transparentShare)],
					["Near-white visible pixels", percent(pixels.whiteShare)],
					["Luminance", String(pixels.luminance)],
					["Contrast with black", `${pixels.contrastWithBlack}:1`],
					["Contrast with white", `${pixels.contrastWithWhite}:1`],
				]
const responseOf = (response: ImageResponse | undefined, url?: string): Characteristic[] =>
	!response
		? []
		: [
				["Response", imageStatus(response)],
				["Retrieved from", response.finalUrl && response.finalUrl != url ? imageLink(response.finalUrl) : undefined],
				["Content-Type", response.contentType],
				["Cache-Control", response.cacheControl],
				["Expires", response.expires],
				["Retrieval time", response.elapsedMs == undefined ? undefined : formatDuration(response.elapsedMs)],
			]
const scaledText = ({ scaled }: ImageDetails): HTML | undefined =>
	scaled && html`${imageLink(scaled.url)}: ${imageStatus(scaled.response)}${scaled.image && html`, ${imageFormat(scaled.image)} ${imageDimensions(scaled.image)}`}`

// an image validated on its own: a table of the characteristics of the image, and of the one it is compared with
function* reportImage(errs: ErrorList): Parts {
	for (const [i, details] of (errs.images ?? []).entries()) {
		yield sectionStart(i == 0 ? "image" : `image-${i + 1}`, i == 0 ? "Image" : "Image without the requested width", imageDimensions(details.image) ?? "not read", "")
		yield `<div class="scroll"><table class="image-details"><tbody>`
		const rows: Characteristic[] = [
			["URL", details.url && imageLink(details.url)],
			["File", details.file],
			...responseOf(details.response, details.url),
			...characteristicsOf(details.image),
			...pixelsOf(details),
			[`Requested at width ${details.scaled?.requestedWidth}`, scaledText(details)],
		]
		for (const [name, value] of rows) if (value != undefined) yield html`<tr><th scope="row">${name}</th><td>${value}</td></tr>`
		yield `</tbody></table></div>${SECTION_END}`
	}
}

// the details of the images that a document, and the documents it was traversed into, refer to
const IMAGES_SHOWN_OPEN = 20 // a longer table is closed until it is asked for
function* reportImages(errs: ErrorList | undefined): Parts {
	const images = errs?.images
	if (!images?.length) return
	yield sectionStart("images", "Images", formatCount(images.length), "", "each image that was checked", images.length <= IMAGES_SHOWN_OPEN)
	yield `<div class="scroll"><table class="images"><thead><tr><th scope="col">Image</th><th scope="col">Response</th><th scope="col">Format</th><th scope="col">Dimensions</th><th scope="col">Aspect ratio</th><th scope="col">File size</th><th scope="col">Other details</th></tr></thead><tbody>`
	for (const details of images) {
		const { image, response } = details
		// the line is in the listing of the document that was validated, but not for a traversed document
		const line =
			details.line != undefined && (details.document || !errs?.markupXML?.length ? html`line ${details.line}` : html`<a href="#line-${details.line}">line ${details.line}</a>`)
		const where = joinHTML(
			[details.document, line].filter((w): w is string | HTML => Boolean(w)),
			raw(", ")
		)
		const shown = ["Format", "Dimensions", "Aspect ratio", "File size", "Response"]
		const others = [...responseOf(response, details.url), ...characteristicsOf(image), ...pixelsOf(details), ["Scaled", scaledText(details)] as Characteristic].filter(
			([name, value]) => value != undefined && !shown.includes(name)
		)
		yield html`<tr><td class="url">${details.url ? imageLink(details.url) : "inline image"}${where.length > 0 && html`${BR}<span class="ref">${where}</span>`}</td><td>${response && imageStatus(response)}</td><td>${imageFormat(image)}</td><td>${imageDimensions(image)}</td><td>${imageShape(image)}</td><td>${image?.size != undefined && formatCount(image.size)}</td><td>${joinHTML(
			others.map(([name, value]) => html`${name}: ${value}`),
			BR
		)}</td></tr>`
	}
	yield `</tbody></table></div>${SECTION_END}`
}

// the results part of a page: the validation results, the images, the traversed documents and the retrieval timing
function* results(req: express.Request, source: string, error: string[] | undefined, errs: ErrorList | undefined): Parts {
	yield* tabulateResults(source, error, errs)
	if (errs?.type == IMAGE_TYPE) yield* reportImage(errs)
	else yield* reportImages(errs)
	yield* reportNestedErrors(req, errs)
	yield* reportScheduleCoverage(errs)
	yield* reportTiming(errs)
}

// the results part of a page, then the page bottom
function* resultsPage(req: express.Request, source: string, error: string[] | undefined, errs: ErrorList | undefined): Parts {
	yield* results(req, source, error, errs)
	yield PAGE_BOTTOM
}

/**
 * the document's own results, shown while the documents it traverses into are validated (issue #104). The findings of its
 * deferred work (images, signature policies, traversal limits) and its marked up listing come with the final results
 *
 * @param {ErrorList} errs  the results of the document so far
 * @returns {string} the HTML
 */
export const liveDocumentResults = (errs: ErrorList): string =>
	[...tabulateResults("", undefined, errs, { head: false, listing: false, open: false })].join("") +
	'<p class="hint live-note">Findings of images, signature policies and traversal limits, and the document with its findings marked, are shown when the validation finishes.</p>'

/**
 * the name of the document given with the /check form: its URL, or the name of the file
 *
 * @param {express.Request} req  the request
 * @returns {string} the name, or "" if none was given
 */
export function checkedSource(req: express.Request): string {
	switch (req.body?.doclocation) {
		case MODE_URL:
			return typeof req.body?.XMLurl == "string" ? req.body.XMLurl : ""
		case MODE_FILE:
			return (req.files?.XMLfile as UploadedFile)?.name ?? ""
	}
	return ""
}

/**
 * write the results of a /check validation (without the page around them), for the live view (issue #104), which replaces
 * its progress with them
 *
 * @param {express.Request}  req    the request
 * @param {express.Response} res    the response
 * @param {string[]}         error  problems with the request, if any
 * @param {ErrorList}        errs   the results
 */
export async function sendCheckResults(req: express.Request, res: express.Response, error: string[] | undefined, errs: ErrorList): Promise<void> {
	await sendHTML(res, results(req, checkedSource(req), error, errs))
}

const WRITE_CHUNK_SIZE = 64 * 1024 // characters joined into each write to the response

/**
 * write the parts of a page to the response, joined into chunks of about WRITE_CHUNK_SIZE characters. When the response
 * cannot take more data, waits for it to drain before producing more, so a large report is not buffered in memory.
 * Stops producing the page if the client disconnects
 *
 * @param {express.Response}        res    the response to write to
 * @param {Iterable<HTML | string>} parts  the parts of the page, in order (a string is markup)
 */
async function sendHTML(res: express.Response, parts: Iterable<HTML | string>): Promise<void> {
	let chunk: string[] = [],
		size = 0
	const flush = async (): Promise<boolean> => {
		if (res.destroyed) return false
		const ok = res.write(chunk.join(""))
		chunk = []
		size = 0
		if (!ok && !res.destroyed)
			await new Promise<void>((resolve) => {
				const done = () => {
					res.off("drain", done)
					res.off("close", done)
					resolve()
				}
				res.on("drain", done)
				res.on("close", done)
			})
		return !res.destroyed
	}
	for (const part of parts) {
		chunk.push(String(part))
		size += part.length
		if (size >= WRITE_CHUNK_SIZE && !(await flush())) return
	}
	if (size > 0) await flush()
}

export type FormModes = {
	cg: string
	sl: string
	pl: string
	slr: string
	ait: string
	image: string
	file: string
	url: string
	hasSL: boolean
	hasPL: boolean
	hasCG: boolean
	hasSLR: boolean
	hasAIT: boolean
	hasImage: boolean
	allowTraversal: boolean
	defaultMarket?: string // the id of the default market of the deployment, if any (issue #208)
	markets: readonly Market[] // the markets the validator offers (issue #213)
}

// the choices shown on the /check form: the defaults, or the values just submitted (there are no sessions, so nothing is
// remembered between requests)
export type FormState = {
	mode: string // the type of document
	entry: string // where the document comes from: URL or file
	url: string
	requestedFrom: string // for an uploaded file, the URL it was requested from, or "" (issue #163)
	cgmode?: string // the content guide request type
	aitrole?: string // the role of an XML AIT (linked, deeplink or template)
	market: string // the id of the market to validate for, or NO_MARKET for none (the A177 baseline)
	uaRevision: string // the A177 revision in the User-Agent, or "none" (issue #208)
	traverse: boolean
	aits: boolean // validate the XML AITs that the document refers to
	maxTraversal: string
	maxDepth: string
	images: ImageChecking
	imageDetails: boolean // show the details of the images checked (issue #203)
	imageKind: string // for an image validated on its own: the kind of image, the image variant and the content type, or ""
	imageVariant: string
	contentType: string
	signatureChecks: "both" | "connection" | "signature" | "none"
}

// a choice shown as one of a row of buttons
const segmentChoice = (name: string, value: string, id: string, label: string | HTML, checked: boolean) =>
	html`<label><input type="radio" name="${name}" value="${value}" id="${id}"${checked && raw(" checked")}><span>${label}</span></label>`

const SUBMIT_HINT = "Results appear below this form."

// the live view of a validation with traversal (issue #104): when traversal is selected for a service list or registry,
// the form is sent with fetch() asking for progress events (application/x-ndjson). The document's own results are shown
// once its rules have been checked, the traversed documents are added to a table as they are validated, and the counts are
// updated every second. The final results then replace the live view. Without scripting, or if the response is not a
// stream of events, the form is submitted as usual and the results come with the page
const LIVE_VIEW =
	`<section class="results-head" aria-label="Results"><span class="eyebrow">Validating</span><div class="source live-source"></div><div class="meta live-market" hidden></div><div class="meta live-status">Retrieving and checking the document…</div></section>` +
	`<div class="live-root"></div>` +
	`<details class="section" open><summary>Traversed documents <span class="count live-count">0</span><span class="aside">validated so far, in the order referenced</span></summary><div class="section-body">` +
	`<div class="scroll"><table class="trav"><thead><tr><th scope="col">Document</th><th scope="col">Result</th><th scope="col">References</th></tr></thead><tbody class="live-rows"></tbody></table></div></div></details>`

/**
 * the script of every page (issue #89: the pages have no inline scripts, so the content security policy only allows scripts
 * from the validator itself). Each part does nothing on a page without the elements it uses:
 * - the severity filter of the traversed documents table, which is hidden without scripting (all rows are then shown)
 * - a table that is wider than its panel, which scrolls: its wrapper is made a region that can be reached by keyboard (WCAG
 *   2.1.1), named after its heading, and only while it overflows (issue #276)
 * - the revisions of the User-Agent on the /check form: only those that the market permits, with its default selected unless
 *   another was chosen. For a document that the form's market does not apply to, it is the default market of the deployment (without scripting they are all shown, and one that is not permitted is refused)
 * - feedback while a validation from the /check form is running (the form works without it). The note that traversal can
 *   take many minutes is only given when traversal is selected for a document that can traverse
 * - the live view, when the form has data-live (the server offers traversal)
 */
const PAGE_SCRIPT = `(function(){
"use strict";
function showFilters(scope){scope.querySelectorAll(".filters[hidden]").forEach(function(g){g.hidden=false})}
document.addEventListener("click",function(e){
	var b=e.target instanceof Element?e.target.closest(".filters button"):null;if(!b)return;
	var t=document.getElementById("trav");if(t)t.dataset.show=b.dataset.show;
	b.closest(".filters").querySelectorAll("button").forEach(function(x){x.setAttribute("aria-pressed",String(x===b))});
});
function named(s){
	for(var e=s.previousElementSibling;e;e=e.previousElementSibling)if(/^H[1-6]$/.test(e.tagName))return e.textContent;
	var c=s.closest("details,section"),h=c&&c.querySelector("summary,h2,h3");return h?h.textContent:"Table";
}
function scrollable(){document.querySelectorAll(".scroll").forEach(function(s){
	if(s.scrollWidth>s.clientWidth){if(!s.hasAttribute("tabindex")){s.tabIndex=0;s.setAttribute("role","region");s.setAttribute("aria-label",named(s).replace(/\\s+/g," ").trim())}}
	else if(s.hasAttribute("tabindex")){s.removeAttribute("tabindex");s.removeAttribute("role");s.removeAttribute("aria-label")}
})}
var pending=false;function later(){if(!pending){pending=true;requestAnimationFrame(function(){pending=false;scrollable()})}}
window.addEventListener("resize",later);document.addEventListener("toggle",later,true);
function ready(){showFilters(document);scrollable()}
if(document.readyState=="loading")document.addEventListener("DOMContentLoaded",ready);else ready();
var f=document.getElementById("check-form"),b=document.getElementById("validate"),h=document.getElementById("submit-hint");
if(!f||!b||!h)return;
var more=document.getElementById("more-options"),narrow=window.matchMedia?window.matchMedia(${JSON.stringify(NARROW_SCREEN)}):null;
if(more&&narrow){var fold=function(){more.open=!narrow.matches};fold();if(narrow.addEventListener)narrow.addEventListener("change",fold)}
var TYPES=${JSON.stringify([MODE_SL, MODE_SLR])},MARKET_TYPES=${JSON.stringify(MARKET_MODES)},SEV=${JSON.stringify(SEVERITY_CLASS)},LIST=${JSON.stringify(LIST_CLASS)},LIVE_VIEW=${JSON.stringify(LIVE_VIEW)};
var HINT=${JSON.stringify(SUBMIT_HINT)},live=f.hasAttribute("data-live");
var ua=document.getElementById("uaRevision"),uaDefault=null;
function revisions(){
	if(!ua)return;
	var k=f.querySelector('input[name="testtype"]:checked'),m=k&&MARKET_TYPES.indexOf(k.value)>=0?f.querySelector('input[name="market"]:checked'):null;
	var all=JSON.parse(ua.dataset.markets),c=all[m?m.value:ua.dataset.defaultMarket],untouched=ua.value===uaDefault;
	Array.prototype.forEach.call(ua.options,function(o){o.hidden=o.disabled=c.revisions.indexOf(o.value)<0});
	if(untouched||c.revisions.indexOf(ua.value)<0)ua.value=c.default;
	uaDefault=c.default;
}
f.addEventListener("change",function(e){if(e.target.name=="market"||e.target.name=="testtype")revisions()});
window.addEventListener("pageshow",revisions);
revisions();
function traversing(){var t=document.getElementById("cbTraverse"),k=f.querySelector('input[name="testtype"]:checked');return !!(t&&t.checked&&k&&TYPES.indexOf(k.value)>=0)}
function done(){b.disabled=false;b.textContent="Validate";h.textContent=HINT}
f.addEventListener("submit",function(){b.disabled=true;b.textContent="Validating\\u2026";h.textContent=live&&traversing()?"Validating. With traversal, a large service list can take many minutes.":"Validating\\u2026"});
window.addEventListener("pageshow",done);
if(!live||!window.fetch||!window.TextDecoder||!window.ReadableStream||!window.FormData)return;
function el(tag,cls,text){var e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e}
function n(x){return Number(x).toLocaleString("en-GB")}
function duration(ms){var s=Math.round(ms/1000);return s<60?s+" s":s<3600?Math.floor(s/60)+" min "+(s%60)+" s":Math.floor(s/3600)+" h "+Math.floor((s%3600)/60)+" min"}
f.addEventListener("submit",function(ev){
	var out=document.getElementById("results");
	if(!out||!traversing())return;
	ev.preventDefault();
	out.innerHTML=LIVE_VIEW;
	var root=out.querySelector(".live-root"),rows=out.querySelector(".live-rows"),status=out.querySelector(".live-status"),count=out.querySelector(".live-count");
	var u=document.getElementById("XMLurl"),file=document.getElementById("XMLfile"),fromFile=document.getElementById("radFile");
	out.querySelector(".live-source").textContent=fromFile&&fromFile.checked?(file&&file.files&&file.files[0]?file.files[0].name:""):(u?u.value:"");
	var docs={0:{last:null,parent:null}};
	function progress(e){
		var c=e.counts,parts=[n(c.validated)+" validated"];
		if(c.waiting>0)parts.push(n(c.waiting)+" waiting");
		if(c.skipped>0)parts.push(n(c.skipped)+" skipped (document or depth limit)");
		parts.push(duration(c.durationMs));
		if(c.requests>0)parts.push(n(c.requests)+" requests");
		if(c.timeouts>0)parts.push(n(c.timeouts)+" timeouts");
		status.textContent=parts.join(" \\u00b7 ");
		count.textContent=n(c.validated);
		e.documents.forEach(function(d){
			var doc=docs[d.id];
			if(!doc){
				var parent=docs[d.parent]?d.parent:0,tr=el("tr"),first=el("td");
				first.appendChild(document.createTextNode(d.description));first.appendChild(el("span","url",d.url));
				tr.appendChild(first);tr.appendChild(el("td"));tr.appendChild(el("td"));
				var after=docs[parent].last;if(after)after.after(tr);else rows.appendChild(tr);
				doc=docs[d.id]={row:tr,last:tr,parent:parent};
				for(var q=parent;q!=null;q=docs[q].parent)docs[q].last=tr;
			}
			var td=doc.row.children[1];td.textContent="";
			if(d.state=="done"){
				doc.row.className=SEV[d.severity]+" d"+Math.min(d.depth,10);
				Object.keys(LIST).forEach(function(list){var codes=(d.codes||{})[list]||{};Object.keys(codes).forEach(function(code){td.appendChild(el("span","c "+LIST[list],code+(codes[code]>1?" \\u00d7"+codes[code]:"")))})});
			}else{doc.row.className="s-pending d"+Math.min(d.depth,10);td.appendChild(el("span","pending","validating\\u2026"))}
		});
	}
	function rootEvent(e){
		root.innerHTML=e.html;
		if(e.market){var m=out.querySelector(".live-market"),a=el("a",null,e.market.name+" ("+e.market.id+")");a.href="/markets#"+encodeURIComponent(e.market.id);if(e.market.flag){var i=el("img","flag",null);i.src=e.market.flag;i.alt="";i.title=e.market.name;a.insertBefore(document.createTextNode(" "),a.firstChild);a.insertBefore(i,a.firstChild)}m.textContent="for the market ";m.appendChild(a);m.hidden=false}
	}
	function failed(){status.textContent="The validation could not be completed. Try again, or without traversal.";status.className="meta alert s-error";done()}
	function finish(html){out.innerHTML=html;showFilters(out);scrollable();done()}
	fetch(f.action||location.href,{method:"POST",body:new FormData(f),headers:{Accept:"application/x-ndjson"},credentials:"same-origin"}).then(function(r){
		if(!r.ok||!r.body||(r.headers.get("Content-Type")||"").indexOf("application/x-ndjson")<0){HTMLFormElement.prototype.submit.call(f);return}
		var reader=r.body.getReader(),dec=new TextDecoder(),buf="",html=null;
		function line(l){if(!l)return;var e=JSON.parse(l);if(e.event=="results")html=[];else if(e.event=="root")rootEvent(e);else if(e.event=="progress")progress(e)}
		function pump(){return reader.read().then(function(x){
			if(x.done){if(html){html.push(dec.decode());finish(html.join(""))}else failed();return}
			var t=dec.decode(x.value,{stream:true});
			if(html){html.push(t);return pump()}
			buf+=t;var i;
			while(html===null&&(i=buf.indexOf("\\n"))>=0){var l=buf.slice(0,i);buf=buf.slice(i+1);line(l)}
			if(html!==null){html.push(buf);buf=""}
			return pump()})}
		return pump();
	}).catch(failed);
});
})();
`

/**
 * the theme script (issue #275), loaded from the head of every page without defer, so that the theme the user chose is set
 * (as data-theme on the html element) before the page is first drawn. It also shows the theme choice of the masthead and
 * keeps the choice in localStorage: nothing is sent to the server. System, the default, follows the browser's setting
 */
const THEME_SCRIPT = `(function(){
"use strict";
var KEY="dvbi-theme",root=document.documentElement;
function stored(){try{var t=localStorage.getItem(KEY);return t=="light"||t=="dark"?t:"system"}catch(e){return "system"}}
function apply(t){if(t=="light"||t=="dark")root.dataset.theme=t;else delete root.dataset.theme}
apply(stored());
function choice(){
	var s=document.getElementById("theme");if(!s)return;
	s.value=stored();s.closest(".theme").hidden=false;
	s.addEventListener("change",function(){apply(s.value);try{if(s.value=="system")localStorage.removeItem(KEY);else localStorage.setItem(KEY,s.value)}catch(e){}});
	window.addEventListener("storage",function(e){if(e.key===KEY||e.key===null){s.value=stored();apply(s.value)}});
}
if(document.readyState=="loading")document.addEventListener("DOMContentLoaded",choice);else choice();
})();
`

// a file that the pages load from the validator. Its address has a hash of its content, so it can be cached for a long time
export type PageAsset = { path: string; href: string; type: string; body: string }
const pageAsset = (path: string, type: string, body: string): PageAsset => ({ path, type, body, href: `${path}?v=${createHash("sha256").update(body).digest("hex").slice(0, 12)}` })
const STYLESHEET_ASSET = pageAsset("/ui/validator.css", "text/css; charset=utf-8", STYLESHEET)
const SCRIPT_ASSET = pageAsset("/ui/validator.js", "text/javascript; charset=utf-8", PAGE_SCRIPT)
const THEME_ASSET = pageAsset("/ui/theme.js", "text/javascript; charset=utf-8", THEME_SCRIPT)
// the stylesheet and script of the pages, served by app.mts, the theme script (issue #275)
// and the images of the markets (issue #265)
export const PAGE_ASSETS: PageAsset[] = [STYLESHEET_ASSET, SCRIPT_ASSET, THEME_ASSET, ...MARKET_IMAGE_ASSETS]

export async function drawForm(
	req: express.Request,
	res: express.Response,
	modes: FormModes,
	form: FormState,
	supportedRequests: CGRequestType[] | null,
	motd?: string,
	error?: string[],
	errs?: ErrorList
): Promise<express.Response> {
	const ENTRY_FORM_REQUEST_TYPE_ID = "requestType"

	res.setHeader("Content-Type", "text/html")
	res.write(PAGE_TOP("DVB-I Validator", req.secure, "DVB-I Validator", motd, false))

	const types = [
		modes.hasSL && segmentChoice("testtype", modes.sl, "radSL", "Service List", form.mode == modes.sl),
		modes.hasPL && segmentChoice("testtype", modes.pl, "radPL", "Playlist", form.mode == modes.pl),
		modes.hasCG && segmentChoice("testtype", modes.cg, "radCG", "Content Guide", form.mode == modes.cg),
		modes.hasSLR && segmentChoice("testtype", modes.slr, "radSLR", "Service List Registry", form.mode == modes.slr),
		modes.hasAIT && segmentChoice("testtype", modes.ait, "radAIT", "XML AIT", form.mode == modes.ait),
		modes.hasImage && segmentChoice("testtype", modes.image, "radImage", "Image", form.mode == modes.image),
	]
	const aitRoles = AIT_ROLES.map((role) => segmentChoice("aitRole", role.value, `ait-${role.value}`, role.label, role.value == form.aitrole))
	const requestTypes = supportedRequests?.map((choice) => segmentChoice(ENTRY_FORM_REQUEST_TYPE_ID, choice.value, choice.value, choice.label, choice.value == form.cgmode))
	const maxDepth = currentFetchPolicy().maxTraversalDepth // the server's limit, which a request can lower
	const traverse =
		modes.allowTraversal &&
		html`<label class="check sl-options"><input type="checkbox" id="cbTraverse" name="traverse"${form.traverse && raw(" checked")}><span>Traverse referenced documents</span><span class="hint">Also validate the schedules, programme information, box sets and service lists that the document refers to.</span><span class="note">This can take a long time: 20 minutes or more for a large service list.</span></label><div class="traverse-limit sl-options"><label for="maxTraversal">Maximum documents</label><input type="text" id="maxTraversal" name="maxTraversal" inputmode="numeric" size="10" value="${form.maxTraversal}" aria-describedby="maxTraversal-hint"><span class="hint" id="maxTraversal-hint">The most documents to traverse: a number, or unlimited. Unlimited can take hours for a large service list. Checking the schedule coverage of a service needs 228 documents (60 with the German market): with fewer, its days are indeterminate.</span><label for="maxDepth">Maximum depth</label><input type="text" id="maxDepth" name="maxDepth" inputmode="numeric" size="10" value="${form.maxDepth}" aria-describedby="maxDepth-hint"><span class="hint" id="maxDepth-hint">The deepest level of documents to traverse into, up to ${maxDepth}. 1 validates only the documents the service list refers to.</span></div>`
	const images = form.images
	const checks = form.signatureChecks
	const signatureChecks = html`<div class="choice document-options" role="group" aria-labelledby="sigchecks-label"><span class="choice-label" id="sigchecks-label">Signature policy checks</span><div class="seg">${segmentChoice("signatureChecks", "both", "sigBoth", "Both", checks == "both")}${segmentChoice("signatureChecks", "connection", "sigConnection", "Certificates only", checks == "connection")}${segmentChoice("signatureChecks", "signature", "sigSignature", "Signatures only", checks == "signature")}${segmentChoice("signatureChecks", "none", "sigNone", "None", checks == "none")}</div><span class="hint">For references with a signature policy: Certificates checks the certificate chain of the HTTPS connection, and Signatures checks the X-JWS-Signature of the response.</span></div>`
	// the markets a service list, registry or image can be validated for (issue #119), or none: A177 itself
	const markets = modes.markets
	// each market is shown by its flag and id, with its name as the flag's alt and tooltip, or by its name without a flag. No
	// market (the A177 baseline) is shown by the DVB-I logo, when the deployment supplies it (issue #265)
	const marketLabel = (m: Market): string | HTML => {
		const flag = flagImage(m.flag, m.name, true)
		return flag ? html`${flag}${m.id}` : m.name
	}
	const noMarketLabel = NO_MARKET_LOGO ? html`<img class="logo" src="${NO_MARKET_LOGO.href}" alt="${NO_MARKET_NAME}" title="${NO_MARKET_NAME}">` : NO_MARKET_NAME
	const marketChoice =
		markets.length > 0 &&
		html`<div class="choice market-options" role="group" aria-labelledby="market-label"><span class="choice-label" id="market-label">Market</span><div class="seg">${segmentChoice("market", NO_MARKET, "marketNone", noMarketLabel, form.market == NO_MARKET)}${markets.map((m) => segmentChoice("market", m.id, `market${m.id}`, marketLabel(m), form.market == m.id))}</div><span class="hint">None validates against A177 itself. What each market checks: ${joinHTML(
			markets.map((m) => html`<a href="${marketLink(m.id)}" target="_blank">${m.name}</a>`),
			raw(", ")
		)}.</span></div>`
	const imageChecking = html`<div class="choice" role="group" aria-labelledby="images-label"><span class="choice-label" id="images-label">Image checking</span><div class="seg">${segmentChoice("images", "no", "imgNo", "No", images == "no")}${segmentChoice("images", "yes", "imgYes", "Yes", images == "yes")}${segmentChoice("images", "scaled", "imgScaled", "Yes and scaled", images == "scaled")}${segmentChoice("images", "colour", "imgColour", "Yes with colour checks", images == "colour")}${segmentChoice("images", "scaled-colour", "imgScaledColour", "Yes with scaling and colour checks", images == "scaled-colour")}</div><span class="hint">Yes retrieves each referenced image once and checks its format, size, colour depth and pixel aspect ratio. Yes and scaled also requests each image at half its width with ?w= to check that the server scales it, which doubles the image requests. The colour checks also decode each image, and check its transparency and colours against the image variant of the request.</span></div>`
	const imageDetails = html`<label class="check document-options"><input type="checkbox" id="cbImageDetails" name="imageDetails"${form.imageDetails && raw(" checked")}><span>Include image details</span><span class="hint">Show the response, format, dimensions and file size of each image that is checked, not only the findings.</span></label>`
	// what a document would say about an image that is validated on its own (issue #203)
	const option = (value: string, label: string, current: string) => html`<option value="${value}"${value == current && raw(" selected")}>${label}</option>`
	const contentTypes = [...new Set(["image/jpeg", "image/png", "image/webp", form.contentType])].filter((type) => type.length > 0)
	// the revision in the User-Agent (issue #208), with those that each market permits and its default, for the page script
	const revisionsOf = (market?: Market) => ({
		revisions: [...permittedUserAgentRevisions(market), NO_REVISION],
		default: defaultUserAgentRevision(currentFetchPolicy().userAgent.revision, market),
	})
	const marketRevisions = JSON.stringify(Object.fromEntries([[NO_MARKET, revisionsOf()], ...markets.map((m) => [m.id, revisionsOf(m)])]))
	const userAgentChoice = html`<div class="choice"><label class="choice-label" for="uaRevision">User-Agent</label><select id="uaRevision" name="uaRevision" data-markets="${marketRevisions}" data-default-market="${modes.defaultMarket ?? NO_MARKET}">${USER_AGENT_REVISIONS.toReversed().map((r) => option(r, `DVB-I client, A177${r}`, form.uaRevision))}${option(NO_REVISION, "None (not a DVB-I client)", form.uaRevision)}</select><span class="hint">The A177 revision that the validator gives in its requests. A server can adapt its response to it.</span></div>`
	const imageOptions =
		modes.hasImage &&
		html`<div class="choice image-options" role="group" aria-labelledby="imageKind-label"><span class="choice-label" id="imageKind-label">Kind of image</span><div class="seg">${segmentChoice("imageKind", "", "kindNone", "Not specified", form.imageKind == "")}${IMAGE_KINDS.map((kind) => segmentChoice("imageKind", kind, `kind-${kind}`, IMAGE_KIND_NAMES[kind][0].toUpperCase() + IMAGE_KIND_NAMES[kind].slice(1), form.imageKind == kind))}</div><span class="hint">With a market, the image is checked against the dimensions and file size the market requires for its kind, if it has any. A177 itself requires none.</span></div>
<div class="choice image-options"><label class="choice-label" for="imageVariant">Image variant</label><select id="imageVariant" name="imageVariant">${option("", "Not specified", form.imageVariant)}${IMAGE_VARIANTS.map((v) => option(v.value, `${v.value} (${v.label})`, form.imageVariant))}</select><span class="hint">The image_variant of the request for the document that refers to the image, which gives its shape, transparency and colours.</span></div>
<div class="choice image-options"><label class="choice-label" for="contentType">Content type</label><select id="contentType" name="contentType">${option("", "Not specified", form.contentType)}${contentTypes.map((type) => option(type, type, form.contentType))}</select><span class="hint">The MediaUri@contentType of the image, which its format shall be.</span></div>`

	res.write(
		String(html`<form class="panel" id="check-form" method="post" enctype="multipart/form-data"${modes.allowTraversal && raw(" data-live")}>
<fieldset><legend>What to validate</legend><div class="seg">${types}</div></fieldset>
<fieldset><legend>Document</legend><div class="source-row">
<div class="seg" role="group" aria-label="Document source">${segmentChoice("doclocation", modes.url, "radURL", "URL", form.entry == modes.url)}${segmentChoice("doclocation", modes.file, "radFile", "File", form.entry == modes.file)}</div>
<div class="field field-url"><input type="url" id="XMLurl" name="XMLurl" aria-label="Document URL" placeholder="https://example.com/servicelist.xml" value="${form.url}"></div>
<div class="field field-file"><input type="file" id="XMLfile" name="XMLfile" aria-label="Document file"><input type="url" id="requestedFrom" name="requestedFrom" aria-label="The URL the file was requested from" aria-describedby="requestedFrom-hint" placeholder="Requested from (optional): https://example.com/servicelist.xml" value="${form.requestedFrom}"><span class="hint" id="requestedFrom-hint">The URL the file was requested from, if it is the response to a request. It is not retrieved, but gives the request that some rules depend on, such as its image_variant, the format and page_size of a content guide request, or the width (w) of an image.</span></div>
</div></fieldset>
<fieldset class="cg-type"><legend>Content guide query type</legend><div class="seg">${requestTypes}</div></fieldset>
<fieldset class="ait-role"><legend>How the XML AIT is used</legend><div class="seg">${aitRoles}</div><span class="hint">A linked application of a service or service list, a content deep link (OnDemandProgram ProgramURL or restart), or a Template XML AIT. The rules of A177 differ for each.</span></fieldset>
<fieldset><legend>Options</legend><div class="options">
${marketChoice}
${imageOptions}
</div><details class="more" id="more-options" open><summary>More options</summary><div class="options">
${userAgentChoice}
${traverse}
<label class="check ait-options"><input type="checkbox" id="cbAITs" name="aits"${form.aits && raw(" checked")}><span>Validate referenced XML AITs</span><span class="hint">Also retrieve and validate the XML AITs of linked applications, deep links, restart links and templates. Each AIT is validated once, and counts as a traversed document.</span></label>
${imageChecking}
${imageDetails}
${signatureChecks}
</div></details></fieldset>
<div class="actions"><button type="submit" class="primary" id="validate">Validate</button><span class="hint" id="submit-hint">${SUBMIT_HINT}</span></div>
</form><script src="${SCRIPT_ASSET.href}"></script>`)
	)

	// the results are in one element, which the live view replaces (issue #104)
	res.write(`<div id="results">`)
	await sendHTML(res, results(req, checkedSource(req), error, errs))
	if (!res.destroyed) res.write(`</div>${PAGE_BOTTOM}`)
	return res
}

export async function drawResults(req: express.Request, res: express.Response, motd?: string, error?: string[], errs?: ErrorList): Promise<express.Response> {
	res.setHeader("Content-Type", "text/html")
	res.write(PAGE_TOP("DVB-I Validator", req.secure, "DVB-I Validator", motd))
	await sendHTML(res, resultsPage(req, req.query.url ? (req.query.url as string) : "uploaded list", error, errs))
	return res
}

// a table of statistics: an item and its value on each row
function* statsSection(group: string, stats: StatsType): Parts {
	yield html`<section class="panel stats"><h2>${group}</h2>`
	if (Object.keys(stats).length === 0) yield `<p class="hint">No statistics</p>`
	else {
		yield `<div class="scroll"><table><thead><tr><th scope="col">Item</th><th scope="col">Value</th></tr></thead><tbody>`
		for (const key of Object.getOwnPropertyNames(stats)) yield html`<tr><td>${key}</td><td>${stats[key]}</td></tr>`
		yield "</tbody></table></div>"
	}
	yield "</section>"
}

// a table of values, 10 to a row (20 when they are all short)
function* valuesSection(group: string, values: string[]): Parts {
	yield html`<section class="panel stats"><h2>${group}</h2>`
	if (values.length == 0) yield `<p class="hint">No values</p>`
	else {
		yield `<div class="scroll"><table>`
		const perRow = values.some((value) => value.length > 4) ? 10 : 20
		for (let i = 0; i < values.length; i++) {
			if (i % perRow == 0) yield i == 0 ? "<tr>" : "</tr><tr>"
			yield html`<td>${values[i]}</td>`
		}
		yield "</tr></table></div>"
	}
	yield "</section>"
}

/**
 * the /stats page: a table for each group of statistics
 *
 * @param {express.Request}       req     the request
 * @param {express.Response}      res     the response
 * @param {[string, StatsType][]} groups  the name and statistics of each group
 */
export async function drawStats(req: express.Request, res: express.Response, groups: [string, StatsType][]): Promise<void> {
	res.setHeader("Content-Type", "text/html")
	await sendHTML(
		res,
		(function* () {
			yield PAGE_TOP("Validator Stats", req.secure)
			for (const [group, stats] of groups) yield* statsSection(group, stats)
			yield PAGE_BOTTOM
		})()
	)
}

// a table of a market's settings, when it has any
function* marketTable(caption: string, head: string[], rows: HTML[][]): Parts {
	if (rows.length == 0) return
	yield html`<h3>${caption}</h3><div class="scroll"><table><thead><tr>${head.map((h) => html`<th scope="col">${h}</th>`)}</tr></thead><tbody>`
	for (const row of rows) yield html`<tr>${row.map((cell) => html`<td>${cell}</td>`)}</tr>`
	yield "</tbody></table></div>"
}

// the settings of a market for a range of A177 revisions
function* marketRevision(r: RevisionDescription): Parts {
	yield* marketTable(
		`Settings for ${r.revisions}: values that differ from A177`,
		["Setting", "Market", "A177"],
		r.parameters.map((p) => [html`<code>${p.name}</code>: ${p.text}`, html`${p.value}`, html`${p.a177}`])
	)
	yield* marketTable(
		`Schemas for ${r.revisions}, used instead of A177's`,
		["Document", "Schema"],
		r.schemas.map((s) => [html`${s.kind}`, html`<code>${s.file}</code>`])
	)
	const size = (i: RevisionDescription["images"][number]) => (i.width == undefined ? "any" : i.height == undefined ? `${i.width} pixels wide` : `${i.width}x${i.height} pixels`)
	yield* marketTable(
		`Images for ${r.revisions} (IMG020, IMG021, IMG024)`,
		["Image", "Size", "Aspect ratio", "Largest file"],
		r.images.map((i) => [html`${i.kind}`, html`${size(i)}`, html`${i.aspect ?? "any"}`, html`${i.maxBytes == undefined ? "any" : `${i.maxBytes.toLocaleString("en")} bytes`}`])
	)
	yield* marketTable(
		`Rules for ${r.revisions}, which A177 does not have`,
		["Rule", "Codes", "Checks that"],
		r.rules.map((rule) => [html`<code>${rule.rule}</code>`, html`${rule.codes.join(", ")}`, html`${rule.text}`])
	)
	yield* marketTable(
		`Severities for ${r.revisions}, instead of A177's`,
		["Code", "Severity"],
		r.severity.map((s) => [html`<code>${s.code}</code>`, html`${s.severity}`])
	)
}

/**
 * the /markets page (issue #119): each market, what it is, where its settings come from, the considerations behind them, and
 * what the validator checks differently for it
 *
 * @param {express.Request}     req      the request
 * @param {express.Response}    res      the response
 * @param {MarketDescription[]} markets  the markets
 */
export async function drawMarkets(req: express.Request, res: express.Response, markets: MarketDescription[]): Promise<void> {
	res.setHeader("Content-Type", "text/html")
	await sendHTML(
		res,
		(function* () {
			yield PAGE_TOP("Markets", req.secure)
			yield html`<section class="panel market"><h2>Markets</h2><p>A market is the settings of a DVB-I deployment: the A177 revisions it permits, values that differ from A177's (such as the days of programme guide), its own rules and image sizes, and the severity of some findings. A validation is for one market, chosen on the <a href="/check">form</a> or with <code>market=</code>, or for none, which is A177 itself (<code>market=none</code>). ${markets.some((m) => m.default) ? "A request that does not say is for the default market." : "A request that does not say is for none."} A market changes this page by changing <code>markets.json</code> in a pull request.</p>${markets.length > 0 ? html`<ul>${markets.map((m) => html`<li><a href="${marketLink(m.id)}">${marketName(m.id, m.name)}</a>${m.default && ": the default market"}</li>`)}</ul>` : html`<p class="hint">No markets are defined.</p>`}</section>`
			for (const m of markets) {
				yield html`<section class="panel market" id="${m.id}"><h2>${marketName(m.id, m.name)}</h2>`
				if (m.default) yield html`<p>This is the default market of this validator: a request that names no market is validated for it.</p>`
				if (m.description) yield html`<p>${m.description}</p>`
				if (m.references.length > 0)
					yield html`<h3>References</h3><ul>${m.references.map((r) => html`<li><a href="${r.url}" target="_blank" rel="noopener noreferrer">${r.title}</a></li>`)}</ul>`
				if (m.notes.length > 0) yield html`<h3>Considerations</h3>${m.notes.map((n) => html`<p>${n}</p>`)}`
				yield html`<h3>A177 revisions</h3><p>${m.permitted ? `Only ${m.permitted.join(", ")}: a document of another revision is reported with MKT001 and not validated.` : "Every revision."}</p>`
				for (const r of m.revisions) yield* marketRevision(r)
				yield* marketTable(
					"What the codes mean for this market",
					["Code", "Meaning", "Reference"],
					m.findings.map((f) => [html`<code>${f.code}</code>`, html`${f.description}`, html`<a href="${f.url}" target="_blank" rel="noopener noreferrer">${f.clause}</a>`])
				)
				if (m.revisions.length == 0) yield html`<p class="hint">The settings are those of A177.</p>`
				yield "</section>"
			}
			yield PAGE_BOTTOM
		})()
	)
}

/**
 * the /langs page: the languages known, in groups
 *
 * @param {express.Request}          req    the request
 * @param {express.Response}         res    the response
 * @param {Record<string, string[]>} langs  the languages of each group, or { empty: [] } when there are none
 */
export async function drawLanguages(req: express.Request, res: express.Response, langs: Record<string, string[]>): Promise<void> {
	res.setHeader("Content-Type", "text/html")
	await sendHTML(
		res,
		(function* () {
			yield PAGE_TOP("Languages", req.secure)
			if (HasProperty(langs, "empty")) yield `<p class="hint">No statistics</p>`
			else for (const group of Object.getOwnPropertyNames(langs)) yield* valuesSection(group, langs[group])
			yield PAGE_BOTTOM
		})()
	)
}
