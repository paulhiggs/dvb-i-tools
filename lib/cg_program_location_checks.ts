/**
 * cg_program_location_checks.ts
 *
 *  DVB-I-tools
 *  Copyright (c) 2021-2026, Paul Higgs
 *  BSD-2-Clause license, see LICENSE.txt file
 *
 * The rules of the <ProgramLocationTable> of a content guide response: its <OnDemandProgram> elements (A177r8 clause
 * 6.10.8), with their <ProgramURL> and <AuxiliaryURL> player applications, and its <BroadcastEvent> and <Schedule> elements,
 * whose rules are in cg_schedule_checks.ts. Issue #328, from cg_check.ts
 */

import type { XmlElement } from "libxml2-wasm"

import { tva, tvaEA, tvaEC } from "./TVA_definitions.ts"
import { cgVersions, dvbi } from "./DVB-I_definitions.ts"
import ErrorList, { APPLICATION } from "./error_list.ts"
import { DuplicatedValue, parameterCheck } from "./utils.ts"
import { isHTTPURL, isCRIDURI } from "./pattern_checks.ts"
import { checkReferencedResource } from "./resource_checks.ts"
import { keys } from "./common_errors.ts"
import { checkAttributes, checkTopElementsAndCardinality } from "./schema_checks.ts"
import type { ElementCardinalityType } from "./schema_checks.ts"
import { GetNodeLanguage } from "./multilingual_element.ts"
import { CaseInsensitiveSet } from "./case_insensitive_set.ts"
import { AIT_ROLE_DEEPLINK, AIT_ROLE_TEMPLATE } from "./MHP_definitions.ts"
import { FoundDocumentItems } from "./sl_check.ts"
import {
	responseClause,
	CG_REQUEST_SCHEDULE_TIME,
	CG_REQUEST_SCHEDULE_NOWNEXT,
	CG_REQUEST_SCHEDULE_WINDOW,
	CG_REQUEST_PROGRAM,
	CG_REQUEST_MORE_EPISODES,
	CG_REQUEST_BS_CATEGORIES,
	CG_REQUEST_BS_LISTS,
	CG_REQUEST_BS_CONTENTS,
} from "./request_checks.ts"
import { BooleanValue, checkTAGUri } from "./cg_common.ts"
import { ValidateBroadcastEvent, ValidateSchedule } from "./cg_schedule_checks.ts"
import type { ContentGuideReferences } from "./cg_common.ts"
import type { InstanceDescriptionRule } from "./cg_schedule_checks.ts"
import { ValidateInstanceDescription } from "./cg_instance_description_checks.ts"
import { CG_SchemaVersion } from "./cg_check.ts"

// initialise string formatting extensions
import {} from "./string_extensions.ts"

/**
 * the clause and table of A177r8 that profile the OnDemandProgram of a response (clause 6.10.8, issue #273)
 *
 * @param {string} requestType  the type of content guide request
 * @returns {string} the clause and table
 */
const onDemandProgramClause = (requestType: string): string =>
	requestType == CG_REQUEST_MORE_EPISODES
		? "A177r8 clause 6.10.8.3, table 53"
		: requestType == CG_REQUEST_BS_CONTENTS
			? "A177r8 clause 6.10.8.4, table 54"
			: "A177r8 clause 6.10.8.2, table 52"

/**
 * the rules of an <InstanceDescription>, for the rules of the events in cg_schedule_checks.ts
 *
 * @param {ContentGuideReferences} refs  what the checker loads, and its rules that are not moved
 * @returns {InstanceDescriptionRule} the rules of an <InstanceDescription> with these references
 */
const instanceDescriptionRule =
	(refs: ContentGuideReferences): InstanceDescriptionRule =>
	(VerifyType, InstanceDescription, timing, errs) =>
		ValidateInstanceDescription(refs, VerifyType, InstanceDescription, timing, errs)

/**
 * validate a <ProgramURL> or <AuxiliaryURL> element to see if it signals a Template XML AIT
 *
 * @param {XmlElement} node                 the element node containing the an XML AIT reference
 * @param {string[]}   allowedContentTypes  the contentTypes that can be signalled in the node@contentType attribute
 * @param {ErrorList}  errs                 errors found in validaton
 * @param {string}     errCode              error code to be used with any errors found
 * @param {string}     clause               the clause and table of the OnDemandProgram of this response (issue #273)
 */
function CheckPlayerApplication(node: XmlElement, allowedContentTypes: string[], errs: ErrorList, errCode: string, clause: string = "A177r8 clause 6.10.8"): void {
	if (!parameterCheck("CheckPlayerApplication", node, [tva.e_ProgramURL, tva.e_AuxiliaryURL], errs, `${errCode}000`)) return

	const allowedTypes = Array.isArray(allowedContentTypes) ? allowedContentTypes : [].concat(allowedContentTypes)
	if (!node.attrAnyNs(tva.a_contentType)) {
		errs.addError({
			code: `${errCode}-1`,
			clause,
			description:
				"The @contentType attribute of ProgramURL and AuxiliaryURL shall carry the value application/vnd.dvb.ait+xml, as they locate an XML AIT that launches the player.",
			message: `${tva.a_contentType.attribute()} attribute is required when signalling a player in ${node.name.elementize()}`,
			key: `missing ${tva.a_contentType.attribute()}`,
			fragment: node,
		})
		return
	}

	const node_contentType = node.attrAnyNsValueOr(tva.a_contentType)!
	if (allowedTypes.includes(node_contentType)) {
		switch (node_contentType) {
			case dvbi.XML_AIT_CONTENT_TYPE:
				if (!isHTTPURL(node.content))
					errs.addError({
						code: `${errCode}-2`,
						clause,
						description: "ProgramURL is a URL location of a content deep-linked XML AIT for the on-demand programme.",
						message: `${node.name.elementize()}=${node.content.quote()} is not a valid HTTP or HTTP URL`,
						key: keys.k_InvalidURL,
						fragment: node,
					})
				break
		}
	} else
		errs.addError({
			code: `${errCode}-4`,
			clause,
			description:
				"The @contentType attribute of ProgramURL and AuxiliaryURL shall carry the value application/vnd.dvb.ait+xml, as they locate an XML AIT that launches the player.",
			message: `${tva.a_contentType.attribute(node.name)}=${node_contentType.quote()} is not valid for a player`,
			fragment: node,
			key: `invalid ${tva.a_contentType}`,
		})
}

/**
 * validate an <OnDemandProgram> elements in the <ProgramLocationTable>
 *
 * @param {ContentGuideReferences} refs  what the checker loads, and its rules that are not moved
 * @param {XmlElement} OnDemandProgram    the node containing the <OnDemandProgram> being checked
 * @param {CaseInsensitiveSet}   programCRIDs       array of program crids defined in <ProgramInformationTable>
 * @param {CaseInsensitiveSet}    plCRIDs            array of program crids defined in <ProgramLocationTable>
 * @param {string}     requestType        the type of content guide request being checked
 * @param {ErrorList}  errs               errors found in validaton
 */
function ValidateOnDemandProgram(
	refs: ContentGuideReferences,
	OnDemandProgram: XmlElement,
	programCRIDs: CaseInsensitiveSet,
	plCRIDs: CaseInsensitiveSet,
	requestType: string,
	errs: ErrorList
): void {
	if (!parameterCheck("ValidateOnDemandProgram", OnDemandProgram, tva.e_OnDemandProgram, errs, "OD000")) return
	const clause = onDemandProgramClause(requestType)

	let validRequest = true
	switch (requestType) {
		case CG_REQUEST_BS_CONTENTS:
			checkTopElementsAndCardinality(
				OnDemandProgram,
				[
					{ name: tva.e_Program },
					{ name: tva.e_ProgramURL },
					{ name: tva.e_AuxiliaryURL, minOccurs: 0 },
					{ name: tva.e_InstanceDescription, minOccurs: 0 },
					{ name: tva.e_PublishedDuration },
					{ name: tva.e_StartOfAvailability },
					{ name: tva.e_EndOfAvailability },
					{ name: tva.e_Free },
				],
				tvaEC.OnDemandProgram,
				false,
				errs,
				"OD001"
			)
			break
		case CG_REQUEST_MORE_EPISODES:
			checkTopElementsAndCardinality(
				OnDemandProgram,
				[
					{ name: tva.e_Program },
					{ name: tva.e_ProgramURL },
					{ name: tva.e_AuxiliaryURL, minOccurs: 0 },
					{ name: tva.e_PublishedDuration },
					{ name: tva.e_StartOfAvailability },
					{ name: tva.e_EndOfAvailability },
					{ name: tva.e_Free },
				],
				tvaEC.OnDemandProgram,
				false,
				errs,
				"OD002"
			)
			break
		case CG_REQUEST_SCHEDULE_NOWNEXT:
		case CG_REQUEST_SCHEDULE_TIME:
		case CG_REQUEST_SCHEDULE_WINDOW:
		case CG_REQUEST_PROGRAM:
			checkTopElementsAndCardinality(
				OnDemandProgram,
				[
					{ name: tva.e_Program },
					{ name: tva.e_ProgramURL },
					{ name: tva.e_AuxiliaryURL, minOccurs: 0 },
					{ name: tva.e_InstanceDescription },
					{ name: tva.e_PublishedDuration },
					{ name: tva.e_StartOfAvailability },
					{ name: tva.e_EndOfAvailability },
					{ name: tva.e_DeliveryMode },
					{ name: tva.e_Free },
				],
				tvaEC.OnDemandProgram,
				false,
				errs,
				"OD003"
			)
			break
		default:
			errs.addError({
				type: APPLICATION,
				code: "OD004",
				message: `requestType=${requestType} is not valid for ${OnDemandProgram.name}`,
			})
			validRequest = false
	}

	checkAttributes(OnDemandProgram, [tva.a_serviceIDRef], [tva.a_lang], tvaEA.OnDemandProgram, errs, "OD005")
	GetNodeLanguage(OnDemandProgram, false, errs, "OD006")
	checkTAGUri(OnDemandProgram, errs, "OD007")

	// <Program>
	const Program = OnDemandProgram.getAnyNs(tva.e_Program)
	if (Program) {
		checkAttributes(Program, [tva.a_crid], [], tvaEA.Program, errs, "OD012")
		const programCRID = Program.attrAnyNsValueOr(tva.a_crid)
		if (programCRID) {
			if (!isCRIDURI(programCRID))
				errs.addError({
					code: "OD010",
					clause,
					description: "Program@crid specifies the CRID of the matching ProgramInformation@programId attribute.",
					message: `${tva.a_crid.attribute(`${OnDemandProgram.name}.${tva.e_Program}`)} is not a CRID URI`,
					line: Program.line,
				})
			else {
				if (!programCRIDs.has(programCRID))
					errs.addError({
						code: "OD011",
						clause,
						description: "Program@crid specifies the CRID of the matching ProgramInformation@programId attribute.",
						message: `${tva.a_crid.attribute(
							`${OnDemandProgram.name}.${tva.e_Program}`
						)}=${programCRID.quote()} does not refer to a program in the ${tva.e_ProgramInformationTable.elementize()}`,
						line: Program.line,
					})
			}
			plCRIDs.add(programCRID)
		}
	}

	// <ProgramURL>
	const ProgramURL = OnDemandProgram.getAnyNs(tva.e_ProgramURL)
	if (ProgramURL) {
		CheckPlayerApplication(ProgramURL, [dvbi.XML_AIT_CONTENT_TYPE], errs, "OD020", clause)
		checkReferencedResource(ProgramURL, new FoundDocumentItems(false), errs, {
			digest: "OD021",
			policy: CG_SchemaVersion(ProgramURL.documentNamespace()) >= cgVersions.r3 ? "OD022" : undefined,
		})
		if (ProgramURL.attrAnyNsValueOr(tva.a_contentType) == dvbi.XML_AIT_CONTENT_TYPE) refs.validateReferencedAit(ProgramURL, AIT_ROLE_DEEPLINK, errs)
	}

	// <AuxiliaryURL>
	const AuxiliaryURL = OnDemandProgram.getAnyNs(tva.e_AuxiliaryURL)
	if (AuxiliaryURL) {
		CheckPlayerApplication(AuxiliaryURL, [dvbi.XML_AIT_CONTENT_TYPE /*, dvbi.HTML5_APP, dvbi.XHTML_APP, dvbi.iOS_APP, dvbi.ANDROID_APP*/], errs, "OD030", clause)
		checkReferencedResource(AuxiliaryURL, new FoundDocumentItems(false), errs, {
			digest: "OD031",
			policy: CG_SchemaVersion(AuxiliaryURL.documentNamespace()) >= cgVersions.r3 ? "OD032" : undefined,
		})
		if (AuxiliaryURL.attrAnyNsValueOr(tva.a_contentType) == dvbi.XML_AIT_CONTENT_TYPE) refs.validateReferencedAit(AuxiliaryURL, AIT_ROLE_TEMPLATE, errs)
	}

	// <InstanceDescription>
	if (validRequest && [CG_REQUEST_BS_CONTENTS, CG_REQUEST_SCHEDULE_NOWNEXT, CG_REQUEST_SCHEDULE_TIME, CG_REQUEST_SCHEDULE_WINDOW, CG_REQUEST_PROGRAM].includes(requestType)) {
		const InstanceDescription = OnDemandProgram.getAnyNs(tva.e_InstanceDescription)
		if (InstanceDescription) ValidateInstanceDescription(refs, OnDemandProgram.name, InstanceDescription, "other", errs)
	}

	// <PublishedDuration>

	// <StartOfAvailability> and <EndOfAvailability>
	const soa = OnDemandProgram.getAnyNs(tva.e_StartOfAvailability),
		eoa = OnDemandProgram.getAnyNs(tva.e_EndOfAvailability)

	if (soa && eoa) {
		try {
			const fr = Temporal.Instant.from(soa.content),
				to = Temporal.Instant.from(eoa.content)
			if (Temporal.Instant.compare(fr, to) == 1)
				errs.addError({
					code: "OD062",
					clause,
					description:
						"StartOfAvailability is the time and date that this programme will first be available for on-demand viewing, and EndOfAvailability the time and date that it will no longer be available.",
					message: `${tva.e_StartOfAvailability.elementize()} must be earlier than ${tva.e_EndOfAvailability.elementize()}`,
					multiElementError: [soa, eoa],
					key: "bad timing",
				})
		} catch (err) {
			const err_message = err instanceof TypeError || err instanceof RangeError ? err.message : "no message"
			errs.addError({
				type: APPLICATION,
				code: "OD063",
				message: `exception parsing ${tva.e_StartOfAvailability.elementize()} and/or ${tva.e_EndOfAvailability.elementize()}, message="${err_message}"`,
				multiElementError: [soa, eoa],
			})
		}
	}

	// <DeliveryMode>
	if ([CG_REQUEST_SCHEDULE_NOWNEXT, CG_REQUEST_SCHEDULE_TIME, CG_REQUEST_SCHEDULE_WINDOW, CG_REQUEST_PROGRAM].includes(requestType)) {
		const DeliveryMode = OnDemandProgram.getAnyNs(tva.e_DeliveryMode)
		if (DeliveryMode && DeliveryMode.content != tva.DELIVERY_MODE_STREAMING)
			errs.addError({
				code: "OD070",
				clause: "A177r8 clause 6.10.8.2, table 52",
				description: "An On Demand programme is delivered by streaming, so its DeliveryMode is streaming.",
				message: `${OnDemandProgram.name}.${tva.e_DeliveryMode} must be ${tva.DELIVERY_MODE_STREAMING.quote()}`,
				fragment: DeliveryMode,
			})
	}

	// <Free>
	const Free = OnDemandProgram.getAnyNs(tva.e_Free)
	// <Free>@value "shall be true or false" (A177r8 tables 52 to 54, as in every revision before)
	if (Free) BooleanValue(Free, tva.a_value, errs, "OD080", clause)
}

/**
 * find and validate any <ProgramLocation> elements in the <ProgramLocationTable>
 *
 * @param {ContentGuideReferences} refs  what the checker loads, and its rules that are not moved
 * @param {XmlElement} ProgramDescription  the element containing the <ProgramInformationTable>
 * @param {CaseInsensitiveSet}   programCRIDs        array to record CRIDs for later use
 * @param {string}     currentProgramCRID  CRID of the currently airing program
 * @param {string}     requestType         the type of content guide request being checked
 * @param {ErrorList}  errs                errors found in validaton
 */
export function CheckProgramLocation(
	refs: ContentGuideReferences,
	ProgramDescription: XmlElement,
	programCRIDs: CaseInsensitiveSet,
	currentProgramCRID: string | null,
	requestType: string,
	errs: ErrorList
): void {
	if (!parameterCheck("CheckProgramLocation", ProgramDescription, tva.e_ProgramDescription, errs, "PLT000")) return

	const ProgramLocationTable = ProgramDescription.getAnyNs(tva.e_ProgramLocationTable)
	if (!ProgramLocationTable) {
		//errs.addError({code:"PL001", message:`${tva.e_ProgramLocationTable.elementize()} is not specified`, line:ProgramDescription.line});
		return
	}

	const allowedElements: ElementCardinalityType[] = [{ name: tva.e_OnDemandProgram, minOccurs: 0, maxOccurs: Infinity }]
	switch (requestType) {
		case CG_REQUEST_SCHEDULE_NOWNEXT:
		case CG_REQUEST_SCHEDULE_TIME:
		case CG_REQUEST_SCHEDULE_WINDOW:
			allowedElements.push({ name: tva.e_Schedule, minOccurs: 0, maxOccurs: Infinity })
			break
		case CG_REQUEST_PROGRAM:
			allowedElements.push({
				name: CG_SchemaVersion(ProgramDescription.documentNamespace()) >= cgVersions.r3 ? tva.e_BroadcastEvent : tva.e_Schedule,
				minOccurs: 0,
				maxOccurs: Infinity,
			})
			break
		case CG_REQUEST_BS_CONTENTS:
			if (CG_SchemaVersion(ProgramDescription.documentNamespace()) >= cgVersions.r3) allowedElements.push({ name: tva.e_BroadcastEvent, minOccurs: 0, maxOccurs: Infinity })
			break
		case CG_REQUEST_BS_LISTS:
		case CG_REQUEST_BS_CATEGORIES:
			// ProgramLocationTable is not included in these response types
			break
		case CG_REQUEST_MORE_EPISODES:
			// the response may contain the future broadcasts of the episodes (A177 clause 6.7.3), which can be on several
			// services, each with its own Schedule. A response with no results has an empty ProgramLocationTable
			allowedElements.push(
				CG_SchemaVersion(ProgramDescription.documentNamespace()) >= cgVersions.r3
					? { name: tva.e_BroadcastEvent, minOccurs: 0, maxOccurs: Infinity }
					: { name: tva.e_Schedule, minOccurs: 0, maxOccurs: Infinity }
			)
			break
	}

	checkTopElementsAndCardinality(ProgramLocationTable, allowedElements, tvaEC.ProgramLocationTable, false, errs, "PLT010")
	checkAttributes(ProgramLocationTable, [], [tva.a_lang], tvaEA.ProgramLocationTable, errs, "PLT011")

	if (requestType == CG_REQUEST_PROGRAM) {
		if (ProgramLocationTable.hasChild(tva.e_Schedule) && ProgramLocationTable.hasChild(tva.e_BroadcastEvent))
			errs.addError({
				code: "PT015",
				clause: "A177r8 clause 6.6.2",
				description:
					"The ProgramLocationTable of a Program Information response may contain a single OnDemandProgram element representing the current On Demand availability of this programme.",
				message: `The ${tva.e_ProgramLocationTable.elementize()} may not contain both ${tva.e_Schedule.elementize()} and ${tva.e_BroadcastEvent.elementize()} elements`,
				line: ProgramLocationTable.line,
				key: "mixed schedule and broadcast events",
			})
	}

	GetNodeLanguage(ProgramLocationTable, false, errs, "PLT018")

	let cntODP = 0,
		cntSE = 0
	const foundServiceIds = new Set<string>(),
		plCRIDs: CaseInsensitiveSet = new CaseInsensitiveSet()

	ProgramLocationTable?.forEachChildElement((child) => {
		switch (child.name) {
			case tva.e_OnDemandProgram:
				ValidateOnDemandProgram(refs, child, programCRIDs, plCRIDs, requestType, errs)
				cntODP++
				break
			case tva.e_BroadcastEvent:
				ValidateBroadcastEvent(child, programCRIDs, plCRIDs, currentProgramCRID, requestType, errs, instanceDescriptionRule(refs))
				break
			case tva.e_Schedule:
				// eslint-disable-next-line no-case-declarations
				const thisServiceIdRef = ValidateSchedule(child, programCRIDs, plCRIDs, currentProgramCRID, requestType, errs, instanceDescriptionRule(refs))
				if (thisServiceIdRef?.length)
					if (DuplicatedValue(foundServiceIds, thisServiceIdRef))
						errs.addError({
							code: "PLT020",
							message: `A ${tva.e_Schedule.elementize()} element with ${tva.a_serviceIDRef.attribute()}=${thisServiceIdRef.quote()} is already specified`,
							line: child.line,
							clause: "A177r8 clauses 6.10.6 and 6.10.7",
							description:
								"The Schedule element provides an envelope for the ScheduleEvent elements associated with a single service, with a Schedule element per service in Schedule endpoint responses.",
						})
				cntSE++
				break
		}
	})

	if (requestType == CG_REQUEST_PROGRAM) {
		if (cntODP > 1 || cntSE != 0)
			errs.addError({
				code: "PLT023",
				clause: "A177r8 clause 6.6.2",
				description:
					"The ProgramLocationTable of a Program Information response may contain a single OnDemandProgram element representing the current On Demand availability of this programme.",
				message: `The ${tva.e_ProgramLocationTable.elementize()} may only contain a single OnDemandProgram element representing the current On Demand availability of this programme`,
			})
	}

	if ((requestType == CG_REQUEST_PROGRAM && cntODP != 0) || requestType != CG_REQUEST_PROGRAM)
		programCRIDs.forEach((programCRID: string) => {
			if (!plCRIDs.has(programCRID))
				errs.addError({
					code: "PLT022",
					message: `CRID ${programCRID.quote()} specified in ${tva.e_ProgramInformationTable.elementize()} is not specified in ${tva.e_ProgramLocationTable.elementize()}`,
					clause: responseClause(requestType),
					description:
						"ProgramInformation@programId associates a ProgramInformation element with the ScheduleEvent, BroadcastEvent and OnDemandProgram elements of the ProgramLocationTable, whose Program@crid it matches.",
				})
		})
}
