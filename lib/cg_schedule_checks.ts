/**
 * cg_schedule_checks.ts
 *
 *  DVB-I-tools
 *  Copyright (c) 2021-2026, Paul Higgs
 *  BSD-2-Clause license, see LICENSE.txt file
 *
 * The rules of a <Schedule> and its <ScheduleEvent> elements, and of a <BroadcastEvent>, in the <ProgramLocationTable> of a
 * content guide response (A177r8 clause 6.10.6 and 6.10.7, issue #328, from cg_check.ts). The <InstanceDescription> of an
 * event is checked by the rules that ContentGuideCheck gives, which need its classification schemes
 */

import type { XmlElement } from "libxml2-wasm"

import { tva, tvaEA, tvaEC } from "./TVA_definitions.ts"
import ErrorList, { APPLICATION } from "./error_list.ts"
import { DuplicatedValue, parameterCheck } from "./utils.ts"
import { isDVBLocator, isUTCDateTime, isCRIDURI } from "./pattern_checks.ts"
import { checkAttributes, checkTopElementsAndCardinality } from "./schema_checks.ts"
import { GetNodeLanguage } from "./multilingual_element.ts"
import type { CaseInsensitiveSet } from "./case_insensitive_set.ts"
import { BooleanValue, checkTAGUri, NotCRIDFormat } from "./cg_common.ts"

// initialise string formatting extensions
import {} from "./string_extensions.ts"

/**
 * when a program event is, for the restart signalling in its <InstanceDescription> (A177r8 clause 6.5.5.3, issue #224):
 * - current: the current ("now") program of a Now/Next filtered schedule
 * - future: a <ScheduleEvent> that starts after the time of the validation
 * - other: any other event, or an <OnDemandProgram>
 */
export type EventTiming = "current" | "future" | "other"

/**
 * when an event starts: its <ActualStartTime>, or else its <PublishedStartTime>, as a DVB-I client determines the current event
 * (A177r8 clause 6.5.6)
 *
 * @param {XmlElement} Event  the <ScheduleEvent> or <BroadcastEvent>
 * @returns {Temporal.Instant | undefined} the start, or undefined when it has no valid start time
 */
function eventStart(Event: XmlElement): Temporal.Instant | undefined {
	const start = [tva.e_ActualStartTime, tva.e_PublishedStartTime].map((name) => Event.getAnyNs(name)?.content.trim()).find((value) => value && isUTCDateTime(value))
	if (!start) return undefined
	try {
		return Temporal.Instant.from(start)
	} catch {
		// an invalid time is reported where the element itself is checked
		return undefined
	}
}

/** the rules of the <InstanceDescription> of an event, which ContentGuideCheck gives */
export type InstanceDescriptionRule = (VerifyType: string, InstanceDescription: XmlElement, timing: EventTiming, errs: ErrorList) => void

/**
 * validate any <ScheduleEvent> or <BroadcastEvent> elements
 *
 * @param {XmlElement} Event               the <BroadcastEvent> or <ScheduleEvent> element to be checked
 * @param {CaseInsensitiveSet}   programCRIDs        array of program crids defined in <ProgramInformationTable>
 * @param {CaseInsensitiveSet}   plCRIDs             array of program crids defined in <ProgramLocationTable>
 * @param {string}     currentProgramCRID  CRID of the currently airing program
 * @param {XmlElement | null} Schedule            the parent node of a <ScheduleEvent>
 * @param {ErrorList}  errs                errors found in validaton
 * @param {InstanceDescriptionRule} validateInstanceDescription  the rules of the <InstanceDescription> of an event
 */
function ValidateEvent(
	Event: XmlElement,
	programCRIDs: CaseInsensitiveSet,
	plCRIDs: CaseInsensitiveSet,
	currentProgramCRID: string | null,
	Schedule: XmlElement | null,
	errs: ErrorList,
	validateInstanceDescription: InstanceDescriptionRule
): void {
	if (!parameterCheck("ValidateEvent", Event, [tva.e_BroadcastEvent, tva.e_ScheduleEvent], errs, "VE000")) return

	const prefix = Event.name == tva.e_BroadcastEvent ? "BE" : "SE"
	const eventClause = prefix == "BE" ? "A177r8 clause 6.10.18, table 65a" : "A177r8 clause 6.10.7, table 51"
	const startSchedule = Schedule ? Schedule.attrAnyNs(tva.a_start) : null,
		endSchedule = Schedule ? Schedule.attrAnyNs(tva.a_end) : null

	let start_schedule_period = null,
		end_schedule_period = null
	try {
		if (startSchedule) start_schedule_period = Temporal.Instant.from(startSchedule.value)
	} catch (err) {
		const err_message = err instanceof TypeError || err instanceof RangeError ? err.message : "no message"
		errs.addError({
			type: APPLICATION,
			code: "VE000a",
			message: `exception parsing ${tva.a_start.attribute()}, message="${err_message}"`,
			fragment: Schedule!,
		})
	}
	try {
		if (endSchedule) end_schedule_period = Temporal.Instant.from(endSchedule.value)
	} catch (err) {
		const err_message = err instanceof TypeError || err instanceof RangeError ? err.message : "no message"
		errs.addError({
			type: APPLICATION,
			code: "VE000b",
			message: `exception parsing ${tva.a_end.attribute()}, message="${err_message}"`,
			fragment: Schedule!,
		})
	}

	try {
		if (start_schedule_period && end_schedule_period && Temporal.Instant.compare(start_schedule_period, end_schedule_period) == 1)
			errs.addError({
				code: `${prefix}005`,
				clause: eventClause,
				description: "A ScheduleEvent ends after it starts.",
				message: `${tva.a_end.attribute(tva.e_Schedule)} is earlier than ${tva.a_start.attribute(tva.e_Schedule)}`,
				fragment: Schedule!,
			})
	} catch (err) {
		const err_message = err instanceof TypeError || err instanceof RangeError ? err.message : "no message"
		errs.addError({
			code: `${prefix}006`,
			clause: eventClause,
			message: `could not compare ${tva.a_start.attribute(tva.e_Schedule)} and ${tva.a_end.attribute(tva.e_Schedule)} values, mesage="${err_message}"`,
			fragment: Schedule!,
		})
	}
	try {
		if (start_schedule_period && end_schedule_period && Temporal.Instant.compare(start_schedule_period, end_schedule_period) == 1)
			errs.addError({
				code: `${prefix}005`,
				clause: eventClause,
				description: "A ScheduleEvent ends after it starts.",
				message: `${tva.a_end.attribute(tva.e_Schedule)} is earlier than ${tva.a_start.attribute(tva.e_Schedule)}`,
				fragment: Schedule!,
			})
	} catch (err) {
		errs.addError({
			code: `${prefix}006`,
			clause: eventClause,
			message: `could not compare ${tva.a_start.attribute(tva.e_Schedule)} and ${tva.a_end.attribute(tva.e_Schedule)} values, error="${err}"`,
			fragment: Schedule!,
		})
	}
	let isCurrentProgram = false
	GetNodeLanguage(Event, false, errs, `${prefix}001`)
	checkAttributes(Event, prefix == "BE" ? [tva.a_serviceIDRef] : [], [], tvaEA.ScheduleEvent, errs, `${prefix}002`)
	checkTopElementsAndCardinality(
		Event,
		prefix == "BE"
			? [
					{ name: tva.e_Program },
					{ name: tva.e_ProgramURL, minOccurs: 0 },
					{ name: tva.e_InstanceDescription, minOccurs: 0, maxOccurs: Infinity },
					{ name: tva.e_PublishedStartTime, minOccurs: 0 },
					{ name: tva.e_PublishedDuration, minOccurs: 0 },
					{ name: tva.e_ActualStartTime, minOccurs: 0 },
					{ name: tva.e_ActualDuration, minOccurs: 0 },
					{ name: tva.e_FirstShowing, minOccurs: 0 },
					{ name: tva.e_Free, minOccurs: 0 },
				]
			: [
					{ name: tva.e_Program },
					{ name: tva.e_ProgramURL, minOccurs: 0 },
					{ name: tva.e_InstanceDescription, minOccurs: 0, maxOccurs: Infinity },
					{ name: tva.e_PublishedStartTime },
					{ name: tva.e_PublishedDuration },
					{ name: tva.e_ActualStartTime, minOccurs: 0 },
					{ name: tva.e_ActualDuration, minOccurs: 0 },
					{ name: tva.e_FirstShowing, minOccurs: 0 },
					{ name: tva.e_Free, minOccurs: 0 },
				],
		prefix == "BE" ? tvaEC.BroadcastEvent : tvaEC.ScheduleEvent,
		false,
		errs,
		`${prefix}003`
	)

	// <Program>
	const Program = Event.getAnyNs(tva.e_Program)
	if (Program) {
		checkAttributes(Program, [tva.a_crid], [], tvaEA.Program, errs, `${prefix}010`)

		const ProgramCRID = Program.attrAnyNsValueOr(tva.a_crid)
		if (ProgramCRID) {
			if (!isCRIDURI(ProgramCRID)) {
				NotCRIDFormat(errs, {
					code: `${prefix}011`,
					message: `${tva.a_crid.attribute(tva.e_Program)} is not a valid CRID (${ProgramCRID})`,
					fragment: Program,
				})
			}
			if (!programCRIDs.has(ProgramCRID))
				errs.addError({
					code: `${prefix}012`,
					clause: eventClause,
					description: "Program specifies the CRID of the matching ProgramInformation@programId attribute.",
					message: `${tva.a_crid.attribute(tva.e_Program)}=${ProgramCRID.quote()} does not refer to a program in the ${tva.e_ProgramInformationTable.elementize()}`,
					fragment: Program,
				})
			plCRIDs.add(ProgramCRID)
			isCurrentProgram = ProgramCRID == currentProgramCRID
		}
	}

	// <ProgramURL>
	const ProgramURL = Event.getAnyNs(tva.e_ProgramURL)
	if (ProgramURL)
		if (!isDVBLocator(ProgramURL.content))
			errs.addError({
				code: `${prefix}021`,
				clause: eventClause,
				description: "ProgramURL is a DVB locator of ETSI TS 102 851 containing only a DVB service URL and event_id, but no time duration.",
				message: `${Event.name}.${tva.e_ProgramURL} (${ProgramURL.content}) is not a valid DVB locator`,
				fragment: ProgramURL,
			})

	// <InstanceDescription>
	const start = prefix == "BE" ? undefined : eventStart(Event)
	const timing: EventTiming = isCurrentProgram ? "current" : start && Temporal.Instant.compare(start, Temporal.Now.instant()) == 1 ? "future" : "other"
	const serviceIDs = new Set<string>()
	Event.forEachNamedChildElement(tva.e_InstanceDescription, (thisInstanceDescription) => {
		validateInstanceDescription(Event.name, thisInstanceDescription, timing, errs)
		const instanceServiceID = thisInstanceDescription.attrAnyNsValueOr(tva.a_serviceInstanceID, "dflt")!
		if (DuplicatedValue(serviceIDs, instanceServiceID))
			errs.addError({
				code: instanceServiceID == "dflt" ? `${prefix}031` : `${prefix}032`,
				clause: eventClause,
				description: "Only one InstanceDescription without @serviceInstanceID is permitted in the containing element, and one for each service instance.",
				line: thisInstanceDescription.line,
				message: instanceServiceID == "dflt" ? "Default instance description is already specified" : `Instance description for ${instanceServiceID} is already specified`,
				key: "duplicate instance",
			})
	})

	// <PublishedStartTime> and <PublishedDuration>
	const pstElem = Event.getAnyNs(tva.e_PublishedStartTime)
	if (pstElem) {
		if (isUTCDateTime(pstElem.content)) {
			let PublishedStartTime = null
			try {
				PublishedStartTime = Temporal.Instant.from(pstElem.content)
			} catch (err) {
				const err_message = err instanceof TypeError || err instanceof RangeError ? err.message : "no message"
				errs.addError({
					type: APPLICATION,
					code: "VE000c",
					message: `exception parsing ${tva.e_PublishedStartTime.elementize()}, message="${err_message}"`,
					fragment: pstElem,
				})
			}
			if (start_schedule_period && PublishedStartTime && Temporal.Instant.compare(PublishedStartTime, start_schedule_period) == -1)
				errs.addError({
					code: `${prefix}041`,
					clause: eventClause,
					description: "Schedule@start specifies the start time of the earliest ScheduleEvent within the provided schedule, so no event starts before it.",
					message: `${tva.e_PublishedStartTime.elementize()} (${PublishedStartTime.toString()}) is earlier than ${tva.a_start.attribute(tva.e_Schedule)}`,
					multiElementError: [Schedule, pstElem],
				})
			if (end_schedule_period && PublishedStartTime && Temporal.Instant.compare(PublishedStartTime, end_schedule_period) == 1)
				errs.addError({
					code: `${prefix}042`,
					clause: eventClause,
					description: "Schedule@end specifies the end time of the latest ScheduleEvent within the provided schedule, so no event starts after it.",
					message: `${tva.e_PublishedStartTime.elementize()} (${PublishedStartTime.toString()}) is after ${tva.a_end.attribute(tva.e_Schedule)}`,
					multiElementError: [Schedule, pstElem],
				})

			const pdElem = Event.getAnyNs(tva.e_PublishedDuration)
			if (endSchedule && pdElem) {
				let parsedPublishedDuration = null
				try {
					parsedPublishedDuration = Temporal.Duration.from(pdElem.content)
				} catch (err) {
					const err_message = err instanceof TypeError || err instanceof RangeError ? err.message : "no message"
					errs.addError({
						type: APPLICATION,
						code: "VE000d",
						message: `exception parsing ${tva.e_PublishedDuration.elementize()}, code="${err_message}"`,
						fragment: pdElem,
					})
				}
				try {
					if (
						parsedPublishedDuration &&
						PublishedStartTime &&
						end_schedule_period &&
						Temporal.Instant.compare(PublishedStartTime.add(parsedPublishedDuration), end_schedule_period) == 1
					)
						errs.addError({
							code: `${prefix}043`,
							clause: eventClause,
							description: "Schedule@end specifies the end time of the latest ScheduleEvent within the provided schedule, so no event ends after it.",
							message: `${tva.e_PublishedStartTime}+${tva.e_PublishedDuration} of event is after ${tva.a_end.attribute(tva.e_Schedule)}`,
							multiElementError: [Schedule, pdElem],
						})
				} catch (err) {
					const err_message = err instanceof TypeError || err instanceof RangeError ? err.message : "no message"
					errs.addError({
						type: APPLICATION,
						code: "VE000e",
						message: `exception comparing endtime, code="${err_message}"`,
						fragment: pdElem,
					})
				}
			}
		} else
			errs.addError({
				code: `${prefix}049`,
				clause: eventClause,
				description:
					"PublishedStartTime is a time in UTC, which the DVB-I client adjusts to local time, using broadcast mechanisms such as the Time Offset Table (TOT) where relevant.",
				message: `${tva.e_PublishedStartTime.elementize()} is not expressed in UTC format (${pstElem.content})`,
				fragment: pstElem,
			})
	}

	// <ActualStartTime>
	const astElem = Event.getAnyNs(tva.e_ActualStartTime)
	if (astElem && !isUTCDateTime(astElem.content))
		errs.addError({
			code: `${prefix}051`,
			clause: eventClause,
			description: "ActualStartTime is a time in UTC, which the DVB-I client adjusts to local time, using broadcast mechanisms such as the Time Offset Table (TOT) where relevant.",
			message: `${tva.e_ActualStartTime.elementize()} is not expressed in UTC format (${astElem.content})`,
			fragment: astElem,
		})

	// <FirstShowing>
	const FirstShowing = Event.getAnyNs(tva.e_FirstShowing)
	if (FirstShowing) BooleanValue(FirstShowing, tva.a_value, errs, `${prefix}061`, eventClause)

	// <Free>
	const Free = Event.getAnyNs(tva.e_Free)
	if (Free) BooleanValue(Free, tva.a_value, errs, `${prefix}071`, eventClause)
}

/**
 * validate a <BroadcastEvent> elements in the <ProgramLocationTable>
 *
 * @param {XmlElement} BroadcastEvent       the node containing the <BroadcastEvent> being checked
 * @param {CaseInsensitiveSet}   programCRIDs         array of program crids defined in <ProgramInformationTable>
 * @param {CaseInsensitiveSet}   plCRIDs              array of program crids defined in <ProgramLocationTable>
 * @param {string}     currentProgramCRID   CRID of the currently airing program
 * @param {string}     requestType          the type of content guide request being checked
 * @param {ErrorList}  errs                 errors found in validaton
 * @param {InstanceDescriptionRule} validateInstanceDescription  the rules of the <InstanceDescription> of an event
 */
export function ValidateBroadcastEvent(
	BroadcastEvent: XmlElement,
	programCRIDs: CaseInsensitiveSet,
	plCRIDs: CaseInsensitiveSet,
	currentProgramCRID: string | null,
	requestType: string,
	errs: ErrorList,
	validateInstanceDescription: InstanceDescriptionRule
): void {
	if (!parameterCheck("ValidateBroadcastEvent", BroadcastEvent, tva.e_BroadcastEvent, errs, "BE000")) return
	checkTAGUri(BroadcastEvent, errs, "BE999")
	ValidateEvent(BroadcastEvent, programCRIDs, plCRIDs, currentProgramCRID, null, errs, validateInstanceDescription)
}

/**
 * validate any <ScheduleEvent> elements in the <ProgramLocationTable.Schedule>
 *
 * @param {XmlElement} Schedule            the <Schedule> node containing the <ScheduleEvent> element to be checked
 * @param {CaseInsensitiveSet}   programCRIDs        array of program crids defined in <ProgramInformationTable>
 * @param {CaseInsensitiveSet}   plCRIDs             array of program crids defined in <ProgramLocationTable>
 * @param {string}     currentProgramCRID  CRID of the currently airing program
 * @param {ErrorList}  errs                errors found in validaton
 * @param {InstanceDescriptionRule} validateInstanceDescription  the rules of the <InstanceDescription> of an event
 */
function ValidateScheduleEvents(
	Schedule: XmlElement,
	programCRIDs: CaseInsensitiveSet,
	plCRIDs: CaseInsensitiveSet,
	currentProgramCRID: string | null,
	errs: ErrorList,
	validateInstanceDescription: InstanceDescriptionRule
): void {
	if (!parameterCheck("ValidateScheduleEvents", Schedule, tva.e_Schedule, errs, "SE000")) return

	Schedule.forEachNamedChildElement(tva.e_ScheduleEvent, (ScheduleEvent) =>
		ValidateEvent(ScheduleEvent, programCRIDs, plCRIDs, currentProgramCRID, Schedule, errs, validateInstanceDescription)
	)
}

/**
 * validate a <Schedule> elements in the <ProgramLocationTable>
 *
 * @param {XmlElement} Schedule             the node containing the <Schedule> being checked
 * @param {CaseInsensitiveSet}   programCRIDs         array of program crids defined in <ProgramInformationTable>
 * @param {CaseInsensitiveSet}   plCRIDs              array of program crids defined in <ProgramLocationTable>
 * @param {string}     currentProgramCRID   CRID of the currently airing program
 * @param {string}     requestType          the type of content guide request being checked
 * @param {ErrorList}  errs                 errors found in validaton
 * @param {InstanceDescriptionRule} validateInstanceDescription  the rules of the <InstanceDescription> of an event
 * @returns {string | null}	the serviceIdRef for this <Schedule> element
 */
export function ValidateSchedule(
	Schedule: XmlElement,
	programCRIDS: CaseInsensitiveSet,
	plCRIDs: CaseInsensitiveSet,
	currentProgramCRID: string | null,
	requestType: string,
	errs: ErrorList,
	validateInstanceDescription: InstanceDescriptionRule
): string | null {
	if (!parameterCheck("ValidateSchedule", Schedule, tva.e_Schedule, errs, "VS000")) return null

	checkTopElementsAndCardinality(Schedule, [{ name: tva.e_ScheduleEvent, minOccurs: 0, maxOccurs: Infinity }], tvaEC.Schedule, false, errs, "VS001")
	checkAttributes(Schedule, [tva.a_serviceIDRef, tva.a_start, tva.a_end], [], tvaEA.Schedule, errs, "VS002")

	GetNodeLanguage(Schedule, false, errs, "VS003")
	const serviceIdRef = checkTAGUri(Schedule, errs, "VS004")
	const startSchedule = Schedule.attrAnyNs(tva.a_start),
		endSchedule = Schedule.attrAnyNs(tva.a_end)
	let fr = null,
		to = null
	try {
		if (startSchedule) fr = Temporal.Instant.from(startSchedule.value)
		if (endSchedule) to = Temporal.Instant.from(endSchedule.value)
	} catch (err) {
		const err_message = err instanceof TypeError || err instanceof RangeError ? err.message : "no message"
		errs.addError({
			type: APPLICATION,
			code: "VS011",
			message: `exception parsing ${tva.a_start.attribute()} and/or ${tva.a_end.attribute()}, code="${err_message}"`,
			fragment: Schedule,
		})
	}
	if (fr && to)
		if (Temporal.Instant.compare(fr, to) == 1)
			errs.addError({
				code: "VS012",
				clause: "A177r8 clause 6.10.6, table 50",
				description: "Schedule@start specifies the start time of the earliest ScheduleEvent within the provided schedule, and Schedule@end the end time of the latest.",
				message: `${tva.a_start.attribute(Schedule.name)} must be earlier than ${tva.a_end.attribute()}`,
				fragment: Schedule,
			})

	ValidateScheduleEvents(Schedule, programCRIDS, plCRIDs, currentProgramCRID, errs, validateInstanceDescription)

	return serviceIdRef
}
