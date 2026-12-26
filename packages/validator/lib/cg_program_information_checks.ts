/**
 * cg_program_information_checks.ts
 *
 *  DVB-I-tools
 *  Copyright (c) 2021-2026, Paul Higgs
 *  BSD-2-Clause license, see LICENSE.txt file
 *
 * The rules of the <ProgramInformationTable> of a content guide response and its <ProgramInformation> elements (A177r8
 * clause 6.10.4, issue #328, from cg_check.ts). With traversal, the Programme Information and More Episodes documents that a
 * ProgramInformation refers to are validated by the checker (ContentGuideReferences.validateContentGuide)
 */

import type { XmlElement } from "libxml2-wasm"

import { tva, tvaEA, tvaEC } from "dvb-i-common/internal/TVA_definitions.ts"
import { dvbi } from "dvb-i-common/internal/DVB-I_definitions.ts"
import ErrorList from "./error_list.ts"
import { attribute } from "dvb-i-common/internal/utils.ts"
import { parameterCheck } from "./common_errors.ts"
import { isCRIDURI } from "dvb-i-common/internal/pattern_checks.ts"
import { checkAttributes, checkTopElementsAndCardinality } from "./schema_checks.ts"
import { GetNodeLanguage } from "./multilingual_element.ts"
import { currentRequest } from "./safe_fetch.ts"
import { nestedTraversal } from "./traversal.ts"
import { withImageVariant } from "./image_variants.ts"
import { CaseInsensitiveSet } from "./case_insensitive_set.ts"
import { CG_REQUEST_SCHEDULE_NOWNEXT, CG_REQUEST_SCHEDULE_WINDOW, CG_REQUEST_PROGRAM, CG_REQUEST_MORE_EPISODES, responseClause } from "./request_checks.ts"
import { ValidateBasicDescription } from "./cg_basic_description_checks.ts"
import { NotCRIDFormat, valUnsignedInt } from "./cg_common.ts"
import type { CG_Validator_Options } from "./cg_check.ts"
import type { ContentGuideReferences } from "./cg_common.ts"

// initialise string formatting extensions
import {} from "dvb-i-common/internal/string_extensions.ts"

/**
 * validate the <ProgramInformation> element against the profile for the given request/response type
 *
 * @param {ContentGuideReferences} refs  what the checker loads, and its rules that are not moved
 * @param {XmlElement} ProgramInformation  the element whose children should be checked
 * @param {CaseInsensitiveSet}   programCRIDs        array to record CRIDs for later use
 * @param {CaseInsensitiveSet}   groupCRIDs          array of CRIDs found in the GroupInformationTable (null if not used)
 * @param {string}     requestType         the type of content guide request being checked
 * @param {CaseInsensitiveSet}   indexes             array of @index values from other elements in the same table - for duplicate detection
 * @param {ErrorList}  errs                errors found in validaton
 * @param {CG_Validator_Options}    options
 *                      log_prefix            the first part of the logging location (or null if no logging)
 *                      report_schema_version report the state of the schema in the error/warning list
 *                      traverse              validate referenced DVB-I documents
 *                      progInfo_ep           URL to the detailed program information endpoint
 *                      grpInfo_ep            URL to the group information endpoint
 * @returns {string | null} 	CRID of the current program, if this is it
 */
function ValidateProgramInformation(
	refs: ContentGuideReferences,
	ProgramInformation: XmlElement,
	programCRIDs: CaseInsensitiveSet,
	groupCRIDs: CaseInsensitiveSet | null,
	requestType: string,
	indexes: CaseInsensitiveSet,
	errs: ErrorList,
	options: CG_Validator_Options | undefined
): string | null {
	if (!parameterCheck("ValidateProgramInformation", ProgramInformation, tva.e_ProgramInformation, errs, "PI000")) return null

	checkTopElementsAndCardinality(
		ProgramInformation,
		[
			{ name: tva.e_BasicDescription },
			{ name: tva.e_OtherIdentifier, minOccurs: 0, maxOccurs: Infinity },
			{ name: tva.e_MemberOf, minOccurs: 0, maxOccurs: Infinity },
			{ name: tva.e_EpisodeOf, minOccurs: 0, maxOccurs: Infinity },
		],
		tvaEC.ProgramInformation,
		false,
		errs,
		"PI001"
	)
	checkAttributes(
		ProgramInformation,
		[tva.a_programId],
		[tva.a_lang],
		[tva.a_metadataOriginIDRef, tva.a_fragmentId, tva.a_fragmentVersion, tva.a_fragmentExpirationDate],
		errs,
		"PI002"
	)

	GetNodeLanguage(ProgramInformation, false, errs, "PI010")
	let isCurrentProgram = false
	const programCRID = ProgramInformation.attrAnyNsValueOr(tva.a_programId)
	if (programCRID) {
		if (!isCRIDURI(programCRID))
			NotCRIDFormat(errs, {
				code: "PI011",
				message: `${tva.a_programId.attribute(ProgramInformation.name)} is not a valid CRID (${programCRID})`,
				line: ProgramInformation.line,
			})
		if (programCRIDs.isDuplicate(programCRID))
			errs.addError({
				code: "PI012",
				clause: "A177r8 clause 6.10.4, table 41",
				description: "ProgramInformation@programId is the CRID of the programme, which identifies one programme in the response.",
				message: `${tva.a_programId.attribute(ProgramInformation.name)}=${programCRID.quote()} is already used`,
				line: ProgramInformation.line,
			})

		if (currentRequest().traverse && options?.progInfo_ep) {
			const piURL = withImageVariant(`${options?.progInfo_ep}?pid=${programCRID}`)
			const piErrs = nestedTraversal(errs, piURL, CG_REQUEST_PROGRAM, "Program Information")
			// only the type of the endpoint: a programme information document does not traverse further
			if (piErrs) refs.validateContentGuide(ProgramInformation, piURL, CG_REQUEST_PROGRAM, piErrs, { progInfo_type: options?.progInfo_type })
		}

		// traverse more episodes if provided. The episodes in a More Episodes response are not themselves traversed for
		// more episodes, as each would request the same series again under a different URL
		if (currentRequest().traverse && options?.mEpisodes_ep && requestType != CG_REQUEST_MORE_EPISODES) {
			const mepURL = withImageVariant(`${options?.mEpisodes_ep}?pid=${programCRID}`)
			const mepErrs = nestedTraversal(errs, mepURL, CG_REQUEST_MORE_EPISODES, `More Episodes for ${programCRID}`)
			if (mepErrs) refs.validateContentGuide(ProgramInformation, mepURL, CG_REQUEST_MORE_EPISODES, mepErrs, options)
		}
	}

	// <ProgramInformation><BasicDescription>
	ValidateBasicDescription(refs, ProgramInformation, requestType, null, errs)
	let foundCRID = null

	ProgramInformation.forEachChildElement((child) => {
		switch (child.name) {
			case tva.e_OtherIdentifier: // <ProgramInformation><OtherIdentifier>
				// A177r8 table 41 does not constrain the attributes of this <OtherIdentifier>, so all those of the MPEG-7
				// UniqueIDType (@type, @organization, @authority, @encoding) may be used. Only the <OtherIdentifier> of an
				// <InstanceDescription> (ScheduleEvent, BroadcastEvent, OnDemandProgram) restricts them: see VID052 / ID050 (issue #117)
				checkAttributes(child, [], tvaEA.OtherIdentifier, tvaEA.OtherIdentifier, errs, "PI021")
				if (requestType == CG_REQUEST_MORE_EPISODES)
					errs.addError({
						code: "PI022",
						message: `${tva.e_OtherIdentifier.elementize()} is not permitted in this request type`,
						fragment: child,
						description: `The ${tva.e_OtherIdentifier.elementize()} element shall not be present in More Episodes responses.`,
						clause: "A177r8 clause 6.10.4, table 41",
					})
				break
			case tva.e_EpisodeOf: // <ProgramInformation><EpisodeOf>
				checkAttributes(child, [tva.a_crid], [tva.a_index], tvaEA.EpisodeOf, errs, "PI031")
				// <ProgramInformation><EpisodeOf>@crid
				foundCRID = child.attrAnyNsValueOr(tva.a_crid)
				if (foundCRID) {
					if (groupCRIDs && !groupCRIDs.has(foundCRID))
						errs.addError({
							code: "PI032",
							clause: "A177r8 clause 6.10.4, table 41",
							description: "EpisodeOf@crid identifies a group described in the GroupInformationTable of the response.",
							message: `${tva.a_crid.attribute(
								`${ProgramInformation.name}.${tva.e_EpisodeOf}`
							)}=${foundCRID.quote()} is not a defined Group CRID for ${tva.e_EpisodeOf.elementize()}`,
							fragment: child,
						})
					else if (!isCRIDURI(foundCRID))
						NotCRIDFormat(errs, {
							code: "PI033",
							message: `${tva.a_crid.attribute(`${ProgramInformation.name}.${tva.e_EpisodeOf}`)}=${foundCRID.quote()} is not a valid CRID`,
							fragment: child,
						})
				}
				break
			case tva.e_MemberOf: // <ProgramInformation><MemberOf>
				// eslint-disable-next-line no-case-declarations
				const child_type = child.attrAnyNsValueOr(tva.a_type),
					child_crid = child.attrAnyNsValueOr(tva.a_crid)
				if ([CG_REQUEST_SCHEDULE_NOWNEXT, CG_REQUEST_SCHEDULE_WINDOW].includes(requestType)) {
					// xsi:type is optional for Now/Next
					checkAttributes(child, [tva.a_index, tva.a_crid], [tva.a_type], tvaEA.MemberOf, errs, "PI041")
					if (child_crid && child_crid == dvbi.CRID_NOW) isCurrentProgram = true
				} else checkAttributes(child, [tva.a_type, tva.a_index, tva.a_crid], [], tvaEA.MemberOf, errs, "PI042")
				// <ProgramInformation><MemberOf>@xsi:type
				if (child_type && child_type != tva.t_MemberOfType)
					errs.addError({
						code: "PI043",
						message: `${attribute(`xsi:${tva.a_type}`)} must be ${tva.t_MemberOfType.quote()} for ${ProgramInformation.name}.${tva.e_MemberOf}`,
						fragment: child,
						description: "The @xsi:type attribute shall always be set to MemberOfType.",
						clause: "A177r8 clause 6.10.4, table 41",
					})
				// <ProgramInformation><MemberOf>@crid
				foundCRID = child_crid
				if (foundCRID) {
					if (groupCRIDs && !groupCRIDs.has(foundCRID))
						errs.addError({
							code: "PI044",
							clause: "A177r8 clause 6.10.4, table 41",
							description: "MemberOf@crid identifies a group described in the GroupInformationTable of the response.",
							message: `${tva.a_crid.attribute(
								`${ProgramInformation.name}.${tva.e_MemberOf}`
							)}=${foundCRID.quote()} is not a defined Group CRID for ${tva.e_MemberOf.elementize()}`,
							fragment: child,
						})
					else if (!isCRIDURI(foundCRID))
						NotCRIDFormat(errs, {
							code: "PI045",
							message: `${tva.a_crid.attribute(`${ProgramInformation.name}.${tva.e_MemberOf}`)}=${foundCRID.quote()} is not a valid CRID`,
							fragment: child,
						})
				}
				// <ProgramInformation><MemberOf>@index
				// eslint-disable-next-line no-case-declarations
				const MO_index = child.attrAnyNsValueOr(tva.a_index)
				if (MO_index) {
					const index = valUnsignedInt(MO_index)
					const indexInCRID = `${foundCRID ? foundCRID : "noCRID"}(${index})`
					if (indexes.isDuplicate(indexInCRID))
						errs.addError({
							code: "PI046",
							clause: "A177r8 clause 6.10.4, table 41",
							description: "MemberOf@index defines the programme's position within the list defined by @crid, so two programmes do not have the same index.",
							message: `${tva.a_index.attribute(tva.e_MemberOf)}=${index} is in use by another ${ProgramInformation.name} element`,
							fragment: child,
						})
				}
				break
		}
	})

	return isCurrentProgram ? programCRID : null
}

/**
 * find and validate any <ProgramInformation> elements in the <ProgramInformationTable>
 *
 * @param {ContentGuideReferences} refs  what the checker loads, and its rules that are not moved
 * @param {XmlElement} ProgramDescription  the element containing the <ProgramInformationTable>
 * @param {CaseInsensitiveSet}   programCRIDs        array to record CRIDs for later use
 * @param {string[]}   groupCRIDs          array of CRIDs found in the GroupInformationTable (null if not used)
 * @param {string}     requestType         the type of content guide request being checked
 * @param {ErrorList}  errs                errors found in validaton
 * @param {CG_Validator_Options}    options
 *                      log_prefix            the first part of the logging location (or null if no logging)
 *                      report_schema_version report the state of the schema in the error/warning list
 *                      traverse              validate referenced DVB-I documents
 *                      progInfo_ep           URL to the detailed program information endpoint
 *                      grpInfo_ep            URL to the group information endpoint
 * @returns {string | null} the CRID of the currently airing program (that which is a member of the "now" structural crid)
 */
export function CheckProgramInformation(
	refs: ContentGuideReferences,
	ProgramDescription: XmlElement,
	programCRIDs: CaseInsensitiveSet,
	groupCRIDs: CaseInsensitiveSet | null,
	requestType: string,
	errs: ErrorList,
	options: CG_Validator_Options | undefined
): string | null {
	if (!parameterCheck("CheckProgramInformation", ProgramDescription, tva.e_ProgramDescription, errs, "CPI000")) return null

	const ProgramInformationTable = ProgramDescription.getAnyNs(tva.e_ProgramInformationTable)
	if (!ProgramInformationTable) {
		errs.addError({
			code: "PI101",
			message: `${tva.e_ProgramInformationTable.elementize()} not specified in ${ProgramDescription.name.elementize()}`,
			line: ProgramDescription.line,
			clause: responseClause(requestType),
			description: "A Content Guide Server shall return a well-formed XML document consisting of the tables given for the request.",
		})
		return null
	}
	checkAttributes(ProgramInformationTable, [], [tva.a_lang], tvaEA.ProgramInformationTable, errs, "PI102")
	GetNodeLanguage(ProgramInformationTable, false, errs, "PI103")

	let currentProgramCRID = null
	const indexes: CaseInsensitiveSet = new CaseInsensitiveSet()
	ProgramInformationTable.forEachNamedChildElement(tva.e_ProgramInformation, (ProgramInformation) => {
		const t = ValidateProgramInformation(refs, ProgramInformation, programCRIDs, groupCRIDs, requestType, indexes, errs, options)
		if (t) currentProgramCRID = t
	})
	return currentProgramCRID
}
