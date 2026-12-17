/**
 * market_images.mts
 *
 *  DVB-I-tools
 *  Copyright (c) 2026, Paul Higgs
 *  BSD-2-Clause license, see LICENSE.txt file
 *
 * the images that show the markets in the pages (issue #265): the flag of each market, named by its "flag" in markets.json,
 * from icon/flags (flag-icons, MIT, see icon/flags/LICENSE), and the DVB-I logo for no market (the A177 baseline). The logo
 * is a trademark of DVB, licensed through DVB Services, so it is not in the repository: a deployment that may use it puts it
 * in icon/dvb-i-logo.svg, and without it the choice is shown by its name. The images are read once, and served from memory
 * like the stylesheet and script of the pages, with a hash of their content in their address
 */

import { createHash } from "crypto"
import { existsSync, readdirSync, readFileSync } from "fs"
import { join } from "path"

import { __dirname } from "./data_locations.mts"

// a file that the pages load from the validator (the same as PageAsset of ui.mts)
export type ImageAsset = { path: string; href: string; type: string; body: string }

const SVG = "image/svg+xml"
const imageAsset = (path: string, body: string): ImageAsset => ({ path, type: SVG, body, href: `${path}?v=${createHash("sha256").update(body).digest("hex").slice(0, 12)}` })

// the folder of the flags, and the name of a flag: the file name without .svg
export const flagsPath: string = join(__dirname, "icon", "flags")
export const FLAG_NAME = /^[A-Za-z0-9-]+$/
export const flagFileExists = (name: string): boolean => FLAG_NAME.test(name) && existsSync(join(flagsPath, `${name}.svg`))

const flags = new Map<string, ImageAsset>(
	(existsSync(flagsPath) ? readdirSync(flagsPath) : [])
		.filter((file) => file.endsWith(".svg") && FLAG_NAME.test(file.slice(0, -4)))
		.map((file) => [file.slice(0, -4), imageAsset(`/ui/flags/${file}`, readFileSync(join(flagsPath, file), "utf8"))])
)

// the flag of a market, by its name in markets.json
export const flagAsset = (name: string | undefined): ImageAsset | undefined => (name == undefined ? undefined : flags.get(name))

// the DVB-I logo, when the deployment supplies it
const LOGO_FILE = join(__dirname, "icon", "dvb-i-logo.svg")
export const NO_MARKET_LOGO: ImageAsset | undefined = existsSync(LOGO_FILE) ? imageAsset("/ui/dvb-i-logo.svg", readFileSync(LOGO_FILE, "utf8")) : undefined

// every image, served by app.mts
export const MARKET_IMAGE_ASSETS: readonly ImageAsset[] = [...flags.values(), ...(NO_MARKET_LOGO ? [NO_MARKET_LOGO] : [])]
