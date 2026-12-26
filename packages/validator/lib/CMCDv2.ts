/**
 * CMCDv2.ts
 *
 *  DVB-I-tools
 *  Copyright (c) 2021-2026, Paul Higgs
 *  BSD-2-Clause license, see LICENSE.txt file
 *
 * Definitions and check related to CMCD
 */

// CTA-5004-B (a.k.a. second revision of CMCDv2) is available
// at https://www.cta.tech/standards/wave-common-media-client-data/

/**
 * CMCDv2 example
 * 
	<DASHDeliveryParameters>
	  <UriBasedLocation contentType="application/dash+xml">
	    <dvbi-types:URI>http://123.123.123.123/manifest.mpd</dvbi-types:URI> 
	  </UriBasedLocation>
    <CMCD CMCDversion="2" contentId="123‑123‑123‑123-456-789">
      <Report reportingMode="urn:dvb:metadata:cmcd:delivery:request" 
				transmissionMode="urn:dvb:metadata:cmcd:delivery:queryArguments" 
				enabledKeys="cid sid br bl mtp bs su v"/>
      <Report reportingMode="urn:dvb:metadata:cmcd:delivery:event" 
				transmissionMode="urn:dvb:metadata:cmcd:delivery:body" 
				eventURL="https://somehost.net/CMCDreporting" 
				enabledKeys="e ts cid sid br bl mtp bs su v"/>
      <Report reportingMode="urn:dvb:metadata:cmcd:delivery:event" 
				transmissionMode="urn:dvb:metadata:cmcd:delivery:body" 
				eventURL="https://someotherhost.net/CMCDreporting" 
				batchSize="12" 
				enabledKeys="e ts br bl d ot pr sf sid sta cid dfa bs su v x‑paul1"/>
			<Report reportingMode="urn:dvb:metadata:cmcd:delivery:event" 
				transmissionMode="urn:dvb:metadata:cmcd:delivery:body" 
				eventURL="https://v1host.net/CMCDreporting" 
				obfuscateURL="true" 
				enabledKeys="cid sid br bl mtp bs su v e ts"/>
    </CMCD>
	</DASHDeliveryParameters> 
 */

import { dvbi } from "dvb-i-common/internal/DVB-I_definitions.ts"
import { CMCD_MODE_REQUEST, CMCD_MODE_EVENT } from "dvb-i-common/internal/DVB-I_definitions.ts"
import { CMCD_METHOD_HTTP_HEADER, CMCD_METHOD_QUERY_ARGUMENT, CMCD_METHOD_BODY } from "dvb-i-common/internal/DVB-I_definitions.ts"
import { WARNING } from "./error_list.ts"
import type { ReportedErrorType } from "./error_list.ts"
import { HasProperty } from "dvb-i-common/internal/utils.ts"
import { isObjectEmpty } from "dvb-i-common/internal/utils.ts"
import { isHTTPURL } from "dvb-i-common/internal/pattern_checks.ts"
import { InvalidURL, keys, parameterCheck } from "./common_errors.ts"
import { isKnownCMCDCustomKey } from "./CMCD_custom_keys.ts"

import ErrorList from "./error_list.ts"
import type { XmlElement } from "libxml2-wasm"

const supported_CMCD_versions: number[] = [1, 2]

const CMCD_keys = new (class {
	aggregate_encoded_bitrate: string = "ab"
	buffer_length: string = "bl"
	backgrounded: string = "bg"
	encoded_bitrate: string = "br"
	buffer_starvation: string = "bs"
	buffer_starvation_absolute: string = "bsa"
	buffer_starvation_duration: string = "bsd"
	buffer_starvation_duration_absolute: string = "bsda"
	custom_event_name: string = "cen"
	content_id: string = "cid"
	CMSD_dynamic_header: string = "cmsdd"
	CMSD_static_header: string = "cmsds"
	content_signature: string = "cs"
	object_duration: string = "d"
	dropped_frames_absolute: string = "dfa"
	deadline: string = "dl"
	event: string = "e"
	player_error_code: string = "ec"
	hostname: string = "h"
	lowest_aggregated_encoded_bitrate: string = "lab"
	lowest_encoded_bitrate: string = "lb"
	live_stream_latency: string = "ltc"
	media_start_delay: string = "msd"
	measured_throughput: string = "mtp"
	next_object_request: string = "nor"
	non_rendered: string = "nr"
	next_range_request: string = "nrr" // removed from CMCDv2
	object_type: string = "ot"
	playhead_bitrate: string = "pb"
	playback_rate: string = "pr"
	playhead_time: string = "pt"
	response_code: string = "rc"
	requested_maximum_throughput: string = "rtp"
	streaming_format: string = "sf"
	session_id: string = "sid"
	SMRT_data_header: string = "smrt"
	sequence_number: string = "sn"
	stream_type: string = "st"
	state: string = "sta"
	startup: string = "su"
	top_aggregated_encoded_bitrate: string = "tab"
	top_encoded_bitrate: string = "tb"
	target_buffer_length: string = "tbl"
	top_playable_bitrate: string = "tpb"
	timestamp: string = "ts"
	time_to_first_byte: string = "ttfb"
	time_to_first_body_byte: string = "ttfbb"
	time_to_last_byte: string = "ttlb"
	request_url: string = "url"
	CMCD_version: string = "v"
})()

const CMCD_EVENT_TYPES: string[] = ["abs", "abe", "ae", "as", "b", "bc", "c", "ce", "e", "h", "m", "pc", "pe", "pr", "ps", "rr", "sk", "t", "um"]
const CMCD_OBJECT_TYPES: string[] = ["m", "a", "v", "av", "i", "c", "tt", "k", "o"]

const request_mode_only: string[] = [CMCD_MODE_REQUEST],
	event_mode_only: string[] = [CMCD_MODE_EVENT],
	request_and_event_modes: string[] = [CMCD_MODE_REQUEST, CMCD_MODE_EVENT]

const CMCDv1_keys = [
	{ key: CMCD_keys.encoded_bitrate, allow_modes: request_mode_only },
	{ key: CMCD_keys.buffer_length, allow_modes: request_mode_only },
	{ key: CMCD_keys.buffer_starvation, allow_modes: request_mode_only },
	{ key: CMCD_keys.content_id, allow_modes: request_mode_only },
	{ key: CMCD_keys.object_duration, allow_modes: request_mode_only },
	{ key: CMCD_keys.deadline, allow_modes: request_mode_only },
	{ key: CMCD_keys.measured_throughput, allow_modes: request_mode_only },
	{ key: CMCD_keys.next_object_request, allow_modes: request_mode_only },
	{ key: CMCD_keys.next_range_request, allow_modes: request_mode_only },
	{ key: CMCD_keys.object_type, allow_modes: request_mode_only },
	{ key: CMCD_keys.playback_rate, allow_modes: request_mode_only },
	{ key: CMCD_keys.requested_maximum_throughput, allow_modes: request_mode_only },
	{ key: CMCD_keys.streaming_format, allow_modes: request_mode_only },
	{ key: CMCD_keys.session_id, allow_modes: request_mode_only },
	{ key: CMCD_keys.stream_type, allow_modes: request_mode_only },
	{ key: CMCD_keys.startup, allow_modes: request_mode_only },
	{ key: CMCD_keys.top_encoded_bitrate, allow_modes: request_mode_only },
	{ key: CMCD_keys.CMCD_version, allow_modes: request_mode_only },
]

const CMCDv2_keys = [
	{ key: CMCD_keys.aggregate_encoded_bitrate, allow_modes: request_and_event_modes },
	{ key: CMCD_keys.buffer_length, allow_modes: request_and_event_modes },
	{ key: CMCD_keys.backgrounded, allow_modes: request_and_event_modes },
	{ key: CMCD_keys.encoded_bitrate, allow_modes: request_and_event_modes },
	{ key: CMCD_keys.buffer_starvation, allow_modes: request_and_event_modes },
	{ key: CMCD_keys.buffer_starvation_absolute, allow_modes: request_and_event_modes },
	{ key: CMCD_keys.buffer_starvation_duration, allow_modes: request_and_event_modes },
	{ key: CMCD_keys.buffer_starvation_duration_absolute, allow_modes: request_and_event_modes },
	{ key: CMCD_keys.custom_event_name, allow_modes: event_mode_only },
	{ key: CMCD_keys.content_id, allow_modes: request_and_event_modes },
	{ key: CMCD_keys.CMSD_dynamic_header, allow_modes: event_mode_only },
	{ key: CMCD_keys.CMSD_static_header, allow_modes: event_mode_only },
	{ key: CMCD_keys.content_signature, allow_modes: request_and_event_modes },
	{ key: CMCD_keys.object_duration, allow_modes: request_and_event_modes },
	{ key: CMCD_keys.dropped_frames_absolute, allow_modes: request_and_event_modes },
	{ key: CMCD_keys.deadline, allow_modes: request_and_event_modes },
	{ key: CMCD_keys.event, allow_modes: event_mode_only },
	{ key: CMCD_keys.player_error_code, allow_modes: request_and_event_modes },
	{ key: CMCD_keys.hostname, allow_modes: event_mode_only },
	{ key: CMCD_keys.lowest_aggregated_encoded_bitrate, allow_modes: request_and_event_modes },
	{ key: CMCD_keys.lowest_encoded_bitrate, allow_modes: request_and_event_modes },
	{ key: CMCD_keys.live_stream_latency, allow_modes: request_and_event_modes },
	{ key: CMCD_keys.media_start_delay, allow_modes: request_and_event_modes },
	{ key: CMCD_keys.measured_throughput, allow_modes: request_and_event_modes },
	{ key: CMCD_keys.next_object_request, allow_modes: request_and_event_modes },
	{ key: CMCD_keys.non_rendered, allow_modes: request_and_event_modes },
	{ key: CMCD_keys.object_type, allow_modes: request_and_event_modes },
	{ key: CMCD_keys.playhead_bitrate, allow_modes: request_and_event_modes },
	{ key: CMCD_keys.playback_rate, allow_modes: request_and_event_modes },
	{ key: CMCD_keys.playhead_time, allow_modes: request_and_event_modes },
	{ key: CMCD_keys.response_code, allow_modes: event_mode_only },
	{ key: CMCD_keys.requested_maximum_throughput, allow_modes: request_and_event_modes },
	{ key: CMCD_keys.streaming_format, allow_modes: request_and_event_modes },
	{ key: CMCD_keys.session_id, allow_modes: request_and_event_modes },
	{ key: CMCD_keys.SMRT_data_header, allow_modes: event_mode_only },
	{ key: CMCD_keys.sequence_number, allow_modes: request_and_event_modes },
	{ key: CMCD_keys.stream_type, allow_modes: request_and_event_modes },
	{ key: CMCD_keys.state, allow_modes: request_and_event_modes },
	{ key: CMCD_keys.startup, allow_modes: request_and_event_modes },
	{ key: CMCD_keys.top_aggregated_encoded_bitrate, allow_modes: request_and_event_modes },
	{ key: CMCD_keys.top_encoded_bitrate, allow_modes: request_and_event_modes },
	{ key: CMCD_keys.target_buffer_length, allow_modes: request_and_event_modes },
	{ key: CMCD_keys.top_playable_bitrate, allow_modes: request_and_event_modes },
	{ key: CMCD_keys.timestamp, allow_modes: event_mode_only },
	{ key: CMCD_keys.time_to_first_byte, allow_modes: event_mode_only },
	{ key: CMCD_keys.time_to_first_body_byte, allow_modes: event_mode_only },
	{ key: CMCD_keys.time_to_last_byte, allow_modes: event_mode_only },
	{ key: CMCD_keys.request_url, allow_modes: event_mode_only },
	{ key: CMCD_keys.CMCD_version, allow_modes: request_and_event_modes },
]

const isCustomKey = (key: string) => key.includes("-")
const reportingMode = (mode: string) => (mode.indexOf(":") != -1 ? mode.substring(mode.lastIndexOf(":") + 1) : "***")

const error_key = keys.k_CMCD

type CountsAccumulator = Record<string, number[]>

function checkCMCDkeys(Report: XmlElement, version: number, errs: ErrorList, errCode: string) {
	if (!parameterCheck("checkCMCDkeys", Report, dvbi.e_Report, errs, `${errCode}-00`)) return
	if (Number.isNaN(version)) return

	const keys_to_use = version == 1 ? CMCDv1_keys : CMCDv2_keys
	const ctaKeyTable = version == 1 ? "CTA-5004 table 1" : "CTA-5004-B table 1"
	const ctaCustomKeys = version == 1 ? "CTA-5004 clause 3.2 item 4" : "CTA-5004-B clause 4.1 item 5"
	const configured_keys = Report.attrAnyNsValueOr(dvbi.a_enabledKeys)
	const reporting_mode: string = Report.attrAnyNsValueOr(dvbi.a_reportingMode, "undefined")!
	const obfuscate_url = Report.attrAnyNsValueOr(dvbi.a_obfuscateURL)

	if (configured_keys && configured_keys.length > 0) {
		let hasURL = false
		configured_keys.split(" ").forEach((key: string) => {
			if (key == CMCD_keys.request_url) hasURL = true
			const reserved_key = keys_to_use.find((e) => e.key == key)
			if (reserved_key) {
				if (!reserved_key.allow_modes.includes(reporting_mode))
					errs.addError({
						code: `${errCode}-01`,
						clause: ctaKeyTable,
						description:
							version == 1
								? "Table 1 of CTA-5004 gives the reserved keys of CMCD version 1, which are sent with the requests for media objects."
								: "Table 1 of CTA-5004-B gives the reporting modes in which each key is allowed. Only keys defined in Table 1 as being allowed for Event reporting may be included with Event reports.",
						message: `${key.quote()} is not allowed for the specified reporting mode (${reportingMode(reporting_mode)})`,
						fragment: Report,
						key: error_key,
					})
			} else if (isCustomKey(key)) {
				const knownCustomKey = isKnownCMCDCustomKey(key)
				if (knownCustomKey)
					errs.addError({
						type: WARNING,
						code: `${errCode}-02`,
						message: `known custom CMCD key ${key.quote()} in use`,
						fragment: Report,
						key: error_key,
						clause: "SVTA",
						description: `known CMCD Custom Key ${key.quote()}=${knownCustomKey.quote()}`,
					})
				else
					errs.addError({
						type: WARNING,
						code: `${errCode}-03`,
						clause: ctaCustomKeys,
						description: `${version == 1 ? "Custom key names may be used, but they MUST carry a hyphenated prefix to ensure that there will not be a namespace collision with future revisions to this specification. Clients SHOULD use a reverse-DNS syntax when defining their own prefix." : "Custom key names may be used, but they MUST carry a hyphenated prefix to ensure that there will not be a namespace collision with future revisions to this specification. Players SHOULD use a reverse-DNS syntax when defining their own prefix. Custom keys MUST have a value type of STRING or TOKEN and a maximum character count of 64."} This custom key is not one registered with the SVTA.`,
						message: `custom CMCD key ${key.quote()} in use`,
						fragment: Report,
						key: error_key,
					})
			} else
				errs.addError({
					code: `${errCode}-04`,
					clause: version == 1 ? "CTA-5004 table 1 and clause 3.2 item 4" : "CTA-5004-B table 1 and clause 4.1 item 5",
					description: `The key names described in Table 1 are reserved. Custom key names may be used, but they MUST carry a hyphenated prefix${version == 1 ? "" : ", and have a value type of STRING or TOKEN and a maximum character count of 64"}.`,
					message: `${key.quote()} is not a reserved CMCDv${version} key or the correct format for a custom key`,
					fragment: Report,
					key: error_key,
				})
		})
		if (obfuscate_url && obfuscate_url == "true" && !hasURL)
			errs.addError({
				type: WARNING,
				code: `${errCode}-11`,
				clause: "A177r8 clause 5.5.30, table 37h",
				description:
					"@obfuscateURL instructs that any URLs provided in the reported CMCD data are to be obfuscated. No URL is reported when the 'url' key is not in @enabledKeys, so it has no effect.",
				fragment: Report,
				message: `${dvbi.a_obfuscateURL.attribute()}="true" is only relevant when '${CMCD_keys.request_url}' is specified in ${dvbi.a_enabledKeys.attribute()}`,
				key: error_key,
			})
	}
	const configured_keys_array = configured_keys ? configured_keys.split(" ") : null
	if (configured_keys_array && reporting_mode == CMCD_MODE_EVENT) {
		if (!configured_keys_array.includes(CMCD_keys.timestamp))
			errs.addError({
				code: `${errCode}-21`,
				clause: "CTA-5004-B clause 2.2",
				description: "In event mode, each report MUST include a 'ts' key, defining the time at which the event was triggered.",
				message: `the key ${CMCD_keys.timestamp.quote()} is required to be specified for ${reportingMode(reporting_mode)} reporting`,
				fragment: Report,
				key: error_key,
			})
		if (!configured_keys_array.includes(CMCD_keys.event))
			errs.addError({
				code: `${errCode}-22`,
				clause: "CTA-5004-B clause 2.2",
				description: "In event mode, each report MUST carry the event key 'e', defining the event that triggered the report.",
				message: `${reportingMode(reporting_mode)} mode report will include ${CMCD_keys.event.quote()} - it is not specified here`,
				fragment: Report,
				key: error_key,
			})
	}
	// CTA-5004-B clause 4.1 item 9: "All keys are OPTIONAL except for 'v' which is now required as of version 2" ('bs' and 'su' were
	// also required by CTA-5004-A, but are optional in CTA-5004-B, which A177r8 refers to). All keys are optional in CMCDv1 (CTA-5004 clause 3.2 item 8)
	if (version >= 2 && configured_keys_array && !configured_keys_array.includes(CMCD_keys.CMCD_version))
		errs.addError({
			code: `${errCode}-31`,
			type: WARNING,
			message: `key ${CMCD_keys.CMCD_version.quote()} is required in all reports since CMCDv2 and should be included`,
			fragment: Report,
			key: error_key,
			description: "All keys are OPTIONAL except for 'v' which is now required as of version 2.",
			clause: "CTA-5004-B clause 4.1 item 9",
		})
}

function list_versions(version_numbers: number[]) {
	if (version_numbers.length == 0) return ` NONE `
	if (version_numbers.length == 1) return ` ${version_numbers[0]} is`
	let rc = "s "
	version_numbers.forEach((version: number, ix: number, arr: number[]) => {
		rc += `${version}`
		rc += ix == arr.length - 2 ? " and " : ix == arr.length - 1 ? "" : ", "
	})
	return rc + " are"
}

function ValidateContentIdLength(contentId: string, element: XmlElement, CMCDversion: number, errs: ErrorList, errPrefix: string) {
	if (!contentId) return
	const contentIdLengthError = (version: number, maxLen: number, foundLen: number, clause: string): ReportedErrorType => ({
		code: `${errPrefix}-18`,
		message: `length of ${dvbi.a_contentId.attribute(element.name)} must be less than or equal to ${maxLen} (counted ${foundLen}) for CMCDv${version}`,
		fragment: element,
		key: error_key,
		clause,
		description: `A unique string identifying the current content. Maximum length is ${maxLen} characters.`,
	})
	if (!Number.isNaN(CMCDversion))
		switch (CMCDversion) {
			case 1:
				if (contentId.length > 64) errs.addError(contentIdLengthError(CMCDversion, 64, contentId.length, "CTA-5004 table 1"))
				break
			default:
				// should not happen as the schema supporting CMCDv2 constrains the maximum length to 128 characters.
				if (contentId.length > 128) errs.addError(contentIdLengthError(CMCDversion, 128, contentId.length, "CTA-5004-B table 1"))
				break
		}
}

function ValidateReportType(Report: XmlElement, CMCDversion: number, errs: ErrorList, errCode: string) {
	const reporting_mode = Report.attrAnyNsValueOr(dvbi.a_reportingMode),
		transmission_mode = Report.attrAnyNsValueOr(dvbi.a_transmissionMode)
	switch (reporting_mode) {
		case CMCD_MODE_REQUEST:
			if (transmission_mode && ![CMCD_METHOD_HTTP_HEADER, CMCD_METHOD_QUERY_ARGUMENT].includes(transmission_mode))
				errs.addError({
					code: `${errCode}a`,
					message: `only request header and query parameter methods are permitted for request based reporting`,
					fragment: Report,
					key: error_key,
					description:
						CMCDversion == 1
							? "A HTTP request can carry a Common Media Client Data (CMCD) header or a CMCD query arg."
							: "The player attaches CMCD data to each media object request, using either query arguments or request headers.",
					clause: CMCDversion == 1 ? "CTA-5004 clause 2" : "CTA-5004-B clause 2.1",
				})
			if (Report.attrAnyNs(dvbi.a_eventURL))
				errs.addError({
					type: WARNING,
					code: `${errCode}b`,
					clause: "A177r8 clause 5.5.30, table 37h",
					description:
						"@eventURL indicates the URL that event reports are to be sent to. In request mode, the CMCD data is attached to each media object request, so no event report is sent.",
					message: `${dvbi.a_eventURL.attribute(dvbi.e_Report)} is not used in request reporting mode`,
					fragment: Report,
					key: error_key,
				})
			if (Report.attrAnyNs(dvbi.a_batchSize))
				errs.addError({
					type: WARNING,
					code: `${errCode}c`,
					clause: "A177r8 clause 5.5.30, table 37h",
					description:
						"@batchSize is only applicable when @transmissionMode is urn:dvb:metadata:cmcd:delivery:body, and batch object data transfer mode is explicitly not allowed with request mode (CTA-5004-B clause 2.1).",
					message: `${dvbi.a_batchSize.attribute(dvbi.e_Report)} is not applicable in request reporting mode`,
					fragment: Report,
					key: error_key,
				})
			if (Report.attrAnyNs(dvbi.a_eventTypes))
				errs.addError({
					type: WARNING,
					code: `${errCode}d`,
					clause: "A177r8 clause 5.5.30, table 37h",
					description:
						"@eventTypes lists the CMCD event types which can trigger the report, and is only applicable when @transmissionMode is urn:dvb:metadata:cmcd:delivery:body. In request mode, the CMCD data is attached to each media object request instead.",
					message: `${dvbi.a_eventTypes.attribute(dvbi.e_Report)} is not applicable in request reporting mode`,
					fragment: Report,
					key: error_key,
				})
			break

		case CMCD_MODE_EVENT:
			if (transmission_mode && transmission_mode != CMCD_METHOD_BODY)
				errs.addError({
					code: `${errCode}e`,
					message: `only the body reporting method is permitted for evenet based reporting`,
					fragment: Report,
					key: error_key,
					description: "The player reports CMCD data to one or more alternate destinations in batches in the HTTP request body as defined in Section 3.3..",
					clause: "CTA-5004-B clause 2.2",
				})
			// eslint-disable-next-line no-case-declarations
			const Report_eventURL = Report.attrAnyNsValueOr(dvbi.a_eventURL)
			if (Report_eventURL) {
				if (!isHTTPURL(Report_eventURL)) errs.addError(InvalidURL(Report_eventURL, Report, dvbi.a_eventURL.attribute(), `${errCode}-2b`, "A177r8 clause 5.5.30, table 37h"))
			} else
				errs.addError({
					code: `${errCode}f`,
					clause: "A177r8 clause 5.5.30, table 37h",
					description: "@eventURL indicates the URL that event reports are to be sent to. It must be specified when @reportingMode is urn:dvb:metadata:cmcd:delivery:event.",
					message: `${dvbi.a_eventURL.attribute()} must be specified for event reporting mode`,
					fragment: Report,
					key: error_key,
				})
			break
	}
}

function ValidateKeys(Report: XmlElement, CMCDversion: number, errs: ErrorList, errCode: string) {
	const enabledKeys = Report.attrAnyNsValueOr(dvbi.a_enabledKeys)
	if (!enabledKeys) return

	const keys = enabledKeys.split(" ")
	let contentId = Report.attrAnyNsValueOr(dvbi.a_contentId)
	if (!contentId) contentId = (Report.parent as XmlElement).attrAnyNsValueOr(dvbi.a_contentId)
	if (!contentId && keys.includes(CMCD_keys.content_id))
		errs.addError({
			code: `${errCode}a`,
			clause: "A177r8 clause 5.5.30, table 37h",
			description: "@contentId is required to be specified if the cid key is included in @enabledKeys.",
			message: `${dvbi.a_contentId.attribute()} must be specified when ${dvbi.a_enabledKeys.attribute()} contains '${CMCD_keys.content_id}'`,
			fragment: Report,
			key: error_key,
		})

	checkCMCDkeys(Report, CMCDversion, errs, `${errCode}b`)
}

function ValidateAttributes(Report: XmlElement, CMCDversion: number, counts: CountsAccumulator, errs: ErrorList, errCode: string) {
	const objectTypes = Report.attrAnyNsValueOr(dvbi.a_objectTypes)
	if (objectTypes) {
		const objectTypes_array = objectTypes.split(" ")
		objectTypes_array.forEach((objectType: string) => {
			if (objectType.length != 0 && !CMCD_OBJECT_TYPES.includes(objectType))
				errs.addError({
					code: `${errCode}a`,
					clause: "A177r8 clause 5.5.30, table 37h",
					description: "The values in @objectTypes are the same as those defined for the Object type (ot) key in CTA-5004-B.",
					message: `invalid object type ${objectType.quote()} specified in ${dvbi.a_objectTypes.attribute()}`,
					fragment: Report,
					key: error_key,
				})
		})
	}

	const eventTypes = Report.attrAnyNsValueOr(dvbi.a_eventTypes)
	if (eventTypes) {
		const eventTypes_array = eventTypes.split(" ")
		eventTypes_array.forEach((eventType: string) => {
			if (eventType.length != 0 && !CMCD_EVENT_TYPES.includes(eventType))
				errs.addError({
					code: `${errCode}b`,
					clause: "A177r8 clause 5.5.30, table 37h",
					description: "@eventTypes is a space separated list of the CMCD event types defined for the Event (e) key in table 1 of CTA-5004-B.",
					message: `invalid event type ${eventType.quote()} specified in ${dvbi.a_eventTypes.attribute()}`,
					fragment: Report,
					key: error_key,
				})
		})
	}

	const reporting_mode = Report.attrAnyNsValueOr(dvbi.a_reportingMode)

	if (reporting_mode && supported_CMCD_versions.includes(CMCDversion) && HasProperty(counts, reportingMode(reporting_mode))) {
		counts[reportingMode(reporting_mode)][CMCDversion - 1]++
		// the request mode report is the CMCD data attached to the requests for the media segments and manifests (CTA-5004-B clause 2.1),
		// so a second one would contradict the first. Reported on each extra request mode <Report>, not on the reports after it
		if (reporting_mode == CMCD_MODE_REQUEST && counts[reportingMode(CMCD_MODE_REQUEST)][CMCDversion - 1] > 1)
			errs.addError({
				code: `${errCode}c`,
				message: "only a single reporting configuration for Request Mode can be specified",
				fragment: Report,
				key: error_key,
				clause: CMCDversion == 1 ? "A177r8 clause 5.5.30, table 37h and CTA-5004 clause 2" : "A177r8 clause 5.5.30, table 37h and CTA-5004-B clause 2.1",
				description:
					"The request mode report is sent with the requests for the media segments and manifests, to the server that provides them, so there can only be one: a second would contradict it.",
			})
	}
}

function ValidateCMCDv1Element(CMCDelem: XmlElement, counts: CountsAccumulator, errs: ErrorList, errCode: string) {
	CMCDelem.forEachNamedChildElement(dvbi.e_Report, (Report: XmlElement) => {
		const reporting_mode = Report.attrAnyNsValueOr(dvbi.a_reportingMode)
		if (reporting_mode != CMCD_MODE_REQUEST)
			errs.addError({
				code: `${errCode}-12`,
				clause: "A177r8 clause 5.5.30, table 37h and CTA-5004 clause 2",
				description: "CMCD version 1 (CTA-5004) sends the data with the HTTP requests for media objects. Event mode was introduced in CMCD version 2 (CTA-5004-B).",
				message: "This reporting type is not permitted in CMCDv1",
				fragment: Report,
				key: error_key,
			})
		ValidateReportType(Report, 1, errs, `${errCode}-21`)
		let contentId = Report.attrAnyNsValueOr(dvbi.a_contentId)
		if (!contentId) contentId = CMCDelem.attrAnyNsValueOr(dvbi.a_contentId)
		if (contentId) ValidateContentIdLength(contentId, Report, 1, errs, `${errCode}-23`)
		ValidateKeys(Report, 1, errs, `${errCode}-25`)
		ValidateAttributes(Report, 1, counts, errs, `${errCode}-27`)
		if (Report.attrAnyNs(dvbi.a_contentId)) {
			const enabledKeys = Report.attrAnyNsValueOr(dvbi.a_enabledKeys)
			if (enabledKeys) {
				const keys = enabledKeys.split(" ")
				if (!keys.includes(CMCD_keys.content_id))
					errs.addError({
						type: WARNING,
						code: `${errCode}-31`,
						clause: "A177r8 clause 5.5.30, table 37h",
						description:
							"@contentId is the Content ID ('cid') to report, and it is only reported when the cid key is included in @enabledKeys: to be clear, sid and cid need to be included in order to be reported.",
						message: `${dvbi.a_contentId.attribute()} is specified but key '${CMCD_keys.content_id}' not requested for reporting`,
						fragment: Report,
						key: error_key,
					})
			}
		}
	})
}

function ValidateCMCDv2Element(CMCDelem: XmlElement, counts: CountsAccumulator, errs: ErrorList, errCode: string) {
	const contentId = CMCDelem.attrAnyNsValueOr(dvbi.a_contentId)
	if (contentId) {
		ValidateContentIdLength(contentId, CMCDelem, 2, errs, `${errCode}-23`)
	}
	CMCDelem.forEachNamedChildElement(dvbi.e_Report, (Report) => {
		ValidateReportType(Report, 2, errs, `${errCode}-21`)
		ValidateKeys(Report, 2, errs, `${errCode}-25`)
		ValidateAttributes(Report, 2, counts, errs, `${errCode}-27`)
	})
}

function cidRequested(CMCDelem: XmlElement): boolean {
	// return true if the 'cid' metric is used in any child <Report>
	let rc = false
	CMCDelem.forEachNamedChildElement(dvbi.e_Report, (Report) => {
		const enabledKeys = Report.attrAnyNsValueOr(dvbi.a_enabledKeys)
		if (enabledKeys) {
			const keys = enabledKeys.split(" ")
			if (keys.includes(CMCD_keys.content_id)) rc = true
		}
	})
	return rc
}

function check_CMCD(CMCDelem: XmlElement, counts: CountsAccumulator, errs: ErrorList) {
	if (!parameterCheck("check_CMCD", CMCDelem, dvbi.e_CMCD, errs, "CD000")) return

	if (isObjectEmpty(counts)) {
		counts.version = []
		counts[reportingMode(CMCD_MODE_REQUEST)] = []
		counts[reportingMode(CMCD_MODE_EVENT)] = []
		for (let i = 0; i < supported_CMCD_versions.length; i++) {
			counts.version.push(0)
			counts[reportingMode(CMCD_MODE_REQUEST)].push(0)
			counts[reportingMode(CMCD_MODE_EVENT)].push(0)
		}
	}

	const CMCDversion = parseInt(CMCDelem.attrAnyNsValueOr(dvbi.a_CMCDversion) as string) // should result in a number or NaN, which is handled in the checks below

	if (supported_CMCD_versions.includes(CMCDversion)) {
		if (counts.version[CMCDversion - 1] != 0)
			errs.addError({
				code: "CD001",
				message: `Only a single ${dvbi.e_CMCD} element with ${dvbi.a_CMCDversion.attribute()}=${CMCDversion} is permitted`,
				line: CMCDelem.line,
				key: error_key,
				clause: "A177r8 clause 5.5.18.6, table 32",
				description: "Only a single CMCD element for each CMCDversion is permited.",
			})
		counts.version[CMCDversion - 1]++
	} else {
		// shouldn't happen as the value space is constrained in the schema
		errs.addError({
			code: "CD002",
			clause: "A177r8 clause 5.5.30, table 37h",
			description: "@CMCDversion is the CMCD specification version number that should be followed when reporting: 1 for CTA-5004, and 2 for CTA-5004-B.",
			message: `Only CMCD version${list_versions(supported_CMCD_versions)} supported, got (${CMCDversion})`,
			fragment: CMCDelem,
			key: error_key,
		})
		return
	}

	//const specVersion = SL_SchemaVersion(CMCDelem.documentNamespace());
	switch (CMCDversion) {
		case 1:
			ValidateCMCDv1Element(CMCDelem, counts, errs, "CD011")
			break
		case 2:
			ValidateCMCDv2Element(CMCDelem, counts, errs, "CD012")
			break
	}

	if (CMCDelem.attrAnyNs(dvbi.a_contentId) && !cidRequested(CMCDelem)) {
		errs.addError({
			type: WARNING,
			code: "CD021",
			clause: "A177r8 clause 5.5.30, table 37h",
			description:
				"@contentId is the Content ID ('cid') to report, and it is only reported when the cid key is included in @enabledKeys: to be clear, sid and cid need to be included in order to be reported.",
			message: `${dvbi.a_contentId.attribute()} is specified but key '${CMCD_keys.content_id}' not requested for reporting`,
			fragment: CMCDelem,
			key: error_key,
		})
	}
}

export function ValidateCMCDinDASH(DASHDeliveryParameters: XmlElement, errs: ErrorList) {
	const mode_counts: CountsAccumulator = {} // accumulator of each request type
	DASHDeliveryParameters.forEachNamedChildElement(dvbi.e_CMCD, (CMCDelem) => {
		check_CMCD(CMCDelem, mode_counts, errs)
	})
}
