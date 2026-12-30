/**
 * sl_common.ts
 *
 *  DVB-I-tools
 *  Copyright (c) 2021-2026, Paul Higgs
 *  BSD-2-Clause license, see LICENSE.txt file
 *
 * What the rules of a service list in other modules share: the references that ServiceListCheck gives them
 * (ServiceListReferences), and the helpers that more than one of them uses (issue #328, from sl_check.ts)
 */

import type { XmlElement } from "libxml2-wasm"

import { dvbi } from "dvb-i-common/internal/DVB-I_definitions.ts"
import type { ReportedErrorType } from "./error_list.ts"
import { isTAGURI } from "dvb-i-common/internal/pattern_checks.ts"
import { mlLanguage } from "./multilingual_element.ts"
import type ErrorList from "./error_list.ts"
import type IANAlanguages from "dvb-i-common/internal/IANA_languages.ts"
import type ISOCountries from "dvb-i-common/internal/ISO_countries.ts"
import type ClassificationScheme from "dvb-i-common/internal/classification_scheme.ts"
import type ContentGuideCheck from "./cg_check.ts"
import type PlaylistCheck from "./playlist_check.ts"
import type { AIT_Reference } from "./ait_check.ts"

// initialise string formatting extensions
import "dvb-i-common/internal/string_extensions.ts"

/**
 * what the rules of a service list in other modules get from ServiceListCheck (issue #328): the classification schemes and
 * other reference data it loads, the checkers it uses, and its rules that are not moved
 */
export type ServiceListReferences = Readonly<{
	knownLanguages: IANAlanguages
	knownCountries: ISOCountries
	allowedGenres: ClassificationScheme
	allowedVideoSchemes: ClassificationScheme
	allowedAudioSchemes: ClassificationScheme
	audioPresentations: ClassificationScheme
	accessibilityPurposes: ClassificationScheme
	subtitleCarriages: ClassificationScheme
	subtitleCodings: ClassificationScheme
	subtitlePurposes: ClassificationScheme
	allowedPictureFormats: ClassificationScheme
	allowedColorimetry: ClassificationScheme
	allowedServiceTypes: ClassificationScheme
	allowedAudioConformancePoints: ClassificationScheme
	allowedVideoConformancePoints: ClassificationScheme
	allowedDeviceTypes: ClassificationScheme
	RecordingInfoCSvalues: ClassificationScheme
	// the checker of the content guide documents that a service list refers to
	contentGuideCheck?: ContentGuideCheck
	// the checker of the playlists that a DASH service instance refers to
	playlistCheck?: PlaylistCheck
	// validate an XML AIT that the document refers to, when the request asks for it
	validateReferencedAit: (element: XmlElement, role: string, errs: ErrorList, reference?: AIT_Reference) => void
}>

/**
 * determines if the identifer provided complies with the requirements for a service identifier
 * at this stage only IETF RFC 4151 TAG URIs are permitted
 *
 * @param {string} identifier    The service identifier
 * @returns {boolean} true if the service identifier complies with the specification otherwise false
 */
export const validServiceIdentifier = (identifier: string) => isTAGURI(identifier)
export const validServiceListIdentifier = (identifier: string) => isTAGURI(identifier)

/**
 * Create a label for the optional language and value provided, with the language in lower case as language tags are compared without regard to case
 * @param {XmlElement} pkg
 * @param {string}     lang
 * @returns {string}
 */
export const localizedSubscriptionPackage = (pkg: XmlElement, lang?: string): string => `${pkg.content}/lang=${(lang ? lang : mlLanguage(pkg)).toLowerCase()}`

/**
 * Construct	 an error message an unspecifed target region is used
 *
 * @param {string} region      The unspecified target region
 * @param {string} loc         The location of the element
 * @param {string} errCode     The error code to be reported
 * @param {XmlElement} element The element using an undefined region if
 * @param {string} clause      The specification clause of the TargetRegion
 */
export const UnspecifiedTargetRegion = (region: string, loc: string, errCode: string, element: XmlElement, clause: string): ReportedErrorType => ({
	code: errCode,
	clause,
	message: `${loc} has an unspecified ${dvbi.e_TargetRegion.elementize()} ${region.quote()}`,
	key: "target region",
	fragment: element,
})

export const SERVICE_LIST_RM: string = "service list"
export const SERVICE_RM: string = "service"
export const SERVICE_INSTANCE_RM: string = "service instance"
export const CONTENT_GUIDE_RM: string = "content guide"
