/**
 * services.ts
 *
 *  DVB-I-tools
 *  Copyright (c) 2026, Paul Higgs
 *  BSD-2-Clause license, see LICENSE.txt file
 *
 * Builds the services the routes use: the reference data (classification schemes, languages, countries), the document
 * checkers and the service list registry (SLEPR). They are built once, as their constructors load the reference data and
 * schemas, and shared by every request
 */

import { LoadGenres, LoadLanguages, LoadCountries } from "dvb-i-common/internal/reference_data_loaders.ts"
import { LoadMarkets } from "dvb-i-validator/internal/markets.ts"
import ServiceListCheck from "dvb-i-validator/internal/sl_check.ts"
import PlaylistCheck from "dvb-i-validator/internal/playlist_check.ts"
import ContentGuideCheck from "dvb-i-validator/internal/cg_check.ts"
import ServiceListRegistryCheck from "dvb-i-validator/internal/slr_check.ts"
import XmlAitCheck from "dvb-i-validator/internal/ait_check.ts"
import ImageValidator from "dvb-i-validator/internal/image_validator.ts"
import SLEPR from "dvb-i-slepr"
import { createValidator } from "dvb-i-validator"
import { checkMarkets } from "./config.ts"
import type { ValidatorConfig } from "./config.ts"

export type ValidatorServices = Readonly<{
	slcheck?: ServiceListCheck
	plcheck?: PlaylistCheck
	cgcheck?: ContentGuideCheck
	slrcheck?: ServiceListRegistryCheck
	aitcheck?: XmlAitCheck
	imagecheck?: ImageValidator // validates an image on its own (issue #203)
	csr?: SLEPR // answers /query from the master SLEPR document
}>

/**
 * build the checkers and the service list registry that the configuration enables
 *
 * @param {ValidatorConfig} config  the configuration
 * @returns {ValidatorServices} the services
 */
export function createServices(config: ValidatorConfig): ValidatorServices {
	const load = { useURLs: config.useURLs, async: false, verbose: true }
	const { sl, pl, cg, slr, ait, image, csr: offerCSR } = config.features

	// the markets that a validation can be made for (issue #119). A markets file that is not valid stops the start-up,
	// and so does a default market that is not defined or allowed (issue #209), or an allowed market that is not defined (issue #213)
	LoadMarkets(load)
	checkMarkets(config)
	// the reference data that the checkers and the registry share
	const languages = LoadLanguages(load)
	const countries = LoadCountries(load)
	const genres = LoadGenres(load)

	// the checkers, connected so that they traverse into each other's documents (issue #313)
	const validator = createValidator({
		useURLs: config.useURLs,
		verbose: true,
		checkers: { serviceList: sl, contentGuide: cg, playlist: pl, registry: slr, ait, image },
		languages,
		countries,
		genres,
	})

	let csr: SLEPR | undefined = undefined
	if (offerCSR) {
		csr = new SLEPR(config.slrMode, { ...load, languages, countries, genres })
		csr.loadServiceListRegistry(config.csrFile)
	}

	return Object.freeze({
		slcheck: validator.serviceList,
		plcheck: validator.playlist,
		cgcheck: validator.contentGuide,
		slrcheck: validator.registry,
		aitcheck: validator.ait,
		imagecheck: validator.image,
		csr,
	})
}
