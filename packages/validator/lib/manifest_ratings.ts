/**
 * manifest_ratings.ts
 *
 *  DVB-I-tools
 *  Copyright (c) 2026, Paul Higgs
 *  BSD-2-Clause license, see LICENSE.txt file
 *
 * The parental ratings of the DVB-DASH manifest of a service instance, compared with the parental rating of its service
 * (A177r8 clause 4.4, issue #238). The manifest is retrieved once per validation, and only the Rating descriptors of its
 * Adaptation Sets are kept (ISO/IEC 23009-1 clause 5.8.4.4), not its content
 */

import { XmlDocument } from "libxml2-wasm"
import type { XmlElement } from "libxml2-wasm"
import {} from "dvb-i-common/internal/libxml2-wasm-extensions.ts"

import { dvbi } from "dvb-i-common/internal/DVB-I_definitions.ts"
import ErrorList, { INFORMATION, WARNING } from "./error_list.ts"
import { safeFetch, sharedRetrieval, normaliseURL } from "./safe_fetch.ts"
import type { ValidationHandle } from "./safe_fetch.ts"

// initialise string formatting extensions
import {} from "dvb-i-common/internal/string_extensions.ts"

// the parental rating scheme of DVB-DASH (ETSI TS 103 285 clause 9.1.2.3): "the id is a decimal number representing the
// minimum recommended age encoded as per ETSI EN 300 468", where the minimum age is the encoded value plus three
export const DVB_RATING_SCHEME = "urn:dvb:iptv:rating:2014"
const DVB_RATING_MIN = 0x01,
	DVB_RATING_MAX = 0x0f,
	EN300468_AGE_OFFSET = 3

// the elements of an MPD (ISO/IEC 23009-1), in any namespace
const MPD = "MPD",
	PERIOD = "Period",
	ADAPTATION_SET = "AdaptationSet",
	CONTENT_COMPONENT = "ContentComponent",
	RATING = "Rating",
	SCHEME_ID_URI = "schemeIdUri",
	VALUE = "value",
	ID = "id"

export type ManifestRating = Readonly<{ scheme: string; value: string }>

// the ratings of a manifest, or why they are not known
export type ManifestRatings = Readonly<{
	error?: string // the manifest could not be retrieved or read
	adaptationSets: ReadonlyArray<ReadonlyArray<ManifestRating>> // the ratings of each Adaptation Set, with those of its content components
}>

/**
 * the Rating descriptors of each Adaptation Set of an MPD, and of its ContentComponent elements
 *
 * @param {string} text  the MPD
 * @returns {ManifestRatings} the ratings, or why they could not be read
 */
export function manifestRatings(text: string): ManifestRatings {
	let mpd: XmlDocument
	try {
		mpd = XmlDocument.fromString(text)
	} catch {
		return { error: "it is not XML", adaptationSets: [] }
	}
	try {
		const root = mpd.root as XmlElement
		if (root.name != MPD) return { error: `its root element is ${root.name.elementize()}, not ${MPD.elementize()}`, adaptationSets: [] }
		const adaptationSets: ManifestRating[][] = []
		const ratingsOf = (element: XmlElement, into: ManifestRating[]) =>
			element.forEachNamedChildElement(RATING, (Rating) => {
				const scheme = Rating.attrAnyNsValueOr(SCHEME_ID_URI)?.trim()
				// the term of a DescriptorType is its @value: DVB-DASH calls it the id (ETSI TS 103 285 clause 9.1.2.3, NOTE)
				const value = (Rating.attrAnyNsValueOr(VALUE) ?? Rating.attrAnyNsValueOr(ID) ?? "").trim()
				if (scheme) into.push(Object.freeze({ scheme, value }))
			})
		root.forEachNamedChildElement(PERIOD, (Period) =>
			Period.forEachNamedChildElement(ADAPTATION_SET, (AdaptationSet) => {
				const ratings: ManifestRating[] = []
				ratingsOf(AdaptationSet, ratings)
				AdaptationSet.forEachNamedChildElement(CONTENT_COMPONENT, (ContentComponent) => ratingsOf(ContentComponent, ratings))
				adaptationSets.push(ratings)
			})
		)
		return { adaptationSets }
	} finally {
		mpd.dispose()
	}
}

/**
 * retrieve a manifest and keep its ratings, once per validation
 *
 * @param {string}           url         the URL of the manifest
 * @param {ValidationHandle} validation  the validation the retrieval belongs to
 * @returns {Promise<ManifestRatings>} its ratings, or why they are not known. It never rejects
 */
export function retrieveManifestRatings(url: string, validation?: ValidationHandle): Promise<ManifestRatings> {
	return sharedRetrieval(
		`manifest ratings ${normaliseURL(url)}`,
		async (): Promise<ManifestRatings> => {
			const { response, error } = await safeFetch(url, validation)
			if (!response) return { error: error ?? "it could not be retrieved", adaptationSets: [] }
			if (!response.ok) return { error: `${response.status} ${response.statusText}`, adaptationSets: [] }
			return manifestRatings(response.text())
		},
		validation
	)
}

// the minimum age of a value of the DVB rating scheme, or undefined when it is not one (0 is undefined, and 0x10 to 0xFF are
// defined by the broadcaster, ETSI EN 300 468 table 92)
export function dvbRatingAge(value: string): number | undefined {
	if (!/^[0-9]+$/.test(value)) return undefined
	const rating = parseInt(value, 10)
	return rating >= DVB_RATING_MIN && rating <= DVB_RATING_MAX ? rating + EN300468_AGE_OFFSET : undefined
}

const CLAUSE = "A177r8 clause 4.4"
const KEY = "parental rating"

/**
 * compare the ratings of the manifest of a DVB-DASH service instance with Service.ParentalRating (A177r8 clause 4.4).
 * Service.ParentalRating gives minimum ages, so the ratings of the DVB scheme (urn:dvb:iptv:rating:2014) are compared with
 * each of its MinimumAge, and those of any other scheme cannot be signalled in it
 *
 * @param {ManifestRatings} ratings   the ratings of the manifest
 * @param {XmlElement}      Service   the <Service> of the service instance
 * @param {XmlElement}      uri       the <URI> of the manifest, which the findings are reported at
 * @param {ErrorList}       errs      where the findings are reported
 */
export function checkManifestRatings(ratings: ManifestRatings, Service: XmlElement, uri: XmlElement, errs: ErrorList): void {
	const url = uri.content.trim()
	if (ratings.error) {
		errs.addError({
			type: INFORMATION,
			code: "SI246",
			message: `the parental ratings of the manifest ${url.quote()} are not compared with the service, as ${ratings.error}`,
			fragment: uri,
			key: KEY,
			clause: CLAUSE,
			description: "The parental ratings of the Adaptation Sets of a DVB-DASH manifest are compared with Service.ParentalRating when the manifest can be retrieved and read.",
		})
		return
	}
	const all = ratings.adaptationSets.flat()
	if (all.length == 0) return

	const ParentalRating = Service.getAnyNs(dvbi.e_ParentalRating)
	if (!ParentalRating) {
		errs.addError({
			code: "SI241",
			message: `the manifest ${url.quote()} signals a parental rating in an Adaptation Set, but the service has no ${dvbi.e_ParentalRating.elementize()}`,
			fragment: uri,
			key: KEY,
			clause: CLAUSE,
			description:
				"If AdaptationSet.Rating is signalled in any Adaptation Set in the manifest for a DVB-DASH delivered service instance, then Service.ParentalRating shall also be signalled for the parent service.",
		})
	}

	// the same schemes in each Adaptation Set
	const schemesOf = (set: ReadonlyArray<ManifestRating>) => [...new Set(set.map((r) => r.scheme))].sort().join(" ")
	const schemeSets = new Set(ratings.adaptationSets.map(schemesOf))
	if (schemeSets.size > 1)
		errs.addError({
			type: WARNING,
			code: "SI244",
			message: `the Adaptation Sets of the manifest ${url.quote()} do not signal the same parental rating schemes (${[...schemeSets].map((s) => (s ? s.quote() : "none")).join(", ")})`,
			fragment: uri,
			key: KEY,
			clause: CLAUSE,
			description: "If there is more than one Adaptation Set then the same parental rating schemes should be signalled in each such Adaptation Set.",
		})

	// a scheme that Service.ParentalRating, which only has minimum ages, cannot signal
	new Set(all.map((r) => r.scheme).filter((scheme) => scheme != DVB_RATING_SCHEME)).forEach((scheme) =>
		errs.addError({
			type: WARNING,
			code: "SI242",
			message: `the parental rating scheme ${scheme.quote()} of the manifest ${url.quote()} cannot be signalled in ${dvbi.e_ParentalRating.elementize()}, which only gives minimum ages (${DVB_RATING_SCHEME})`,
			fragment: uri,
			key: KEY,
			clause: `${CLAUSE}, 5.5.28`,
			description:
				"Each parental rating scheme signalled in any AdaptationSet.Rating shall be signalled in Service.ParentalRating. Service.ParentalRating gives the minimum age of the service, which is the rating scheme urn:dvb:iptv:rating:2014 of DVB-DASH.",
		})
	)

	// the DVB ratings: the most restrictive is the highest minimum age
	let highest: number | undefined
	new Set(all.filter((r) => r.scheme == DVB_RATING_SCHEME).map((r) => r.value)).forEach((value) => {
		const age = dvbRatingAge(value)
		if (age == undefined)
			errs.addError({
				type: WARNING,
				code: "SI245",
				message: `the parental rating ${value.quote()} of the scheme ${DVB_RATING_SCHEME} in the manifest ${url.quote()} is not a minimum age, and is not compared`,
				fragment: uri,
				key: KEY,
				clause: "ETSI TS 103 285 clause 9.1.2.3",
				description: `The id of the urn:dvb:iptv:rating:2014 scheme is a decimal number representing the minimum recommended age encoded as per ETSI EN 300 468: ${DVB_RATING_MIN} to ${DVB_RATING_MAX} for the ages ${DVB_RATING_MIN + EN300468_AGE_OFFSET} to ${DVB_RATING_MAX + EN300468_AGE_OFFSET}.`,
			})
		else if (highest == undefined || age > highest) highest = age
	})
	if (!ParentalRating || highest == undefined) return
	ParentalRating.forEachNamedChildElement(dvbi.e_MinimumAge, (MinimumAge) => {
		const age = parseInt(MinimumAge.content.trim(), 10)
		if (Number.isNaN(age) || age >= highest!) return
		const countries = MinimumAge.attrAnyNsValueOr(dvbi.a_countryCodes)
		errs.addError({
			code: "SI243",
			message: `${dvbi.e_MinimumAge.elementize()} ${age}${countries ? ` for ${countries}` : ""} is less restrictive than the minimum age ${highest} that the manifest ${url.quote()} signals with ${DVB_RATING_SCHEME}`,
			fragment: MinimumAge,
			key: KEY,
			clause: CLAUSE,
			description:
				"For each parental rating scheme, the value signalled in Service.ParentalRating shall be the same as, or more restrictive than, the most restrictive value signalled for that parental rating scheme in any Adaptation Set in the manifest.",
		})
	})
}
