/**
 * cg_group_information_checks.ts
 *
 *  DVB-I-tools
 *  Copyright (c) 2021-2026, Paul Higgs
 *  BSD-2-Clause license, see LICENSE.txt file
 *
 * The rules of the <GroupInformationTable> of a content guide response and its <GroupInformation> elements: the groups of a
 * Box Set (Categories, Lists and Contents), of a schedule, of More Episodes and of a Now/Next response (A177r8 clause
 * 6.10.17, issue #328, from cg_check.ts). With traversal, the documents that a group refers to are validated by the checker
 * (ContentGuideReferences.validateContentGuide)
 */

import type { XmlElement } from "libxml2-wasm"

import { tva, tvaEA, tvaEC } from "dvb-i-common/internal/TVA_definitions.ts"
import { dvbi } from "dvb-i-common/internal/DVB-I_definitions.ts"
import ErrorList, { APPLICATION } from "./error_list.ts"
import { keys, parameterCheck } from "./common_errors.ts"
import { DuplicatedValue } from "dvb-i-common/internal/utils.ts"
import { isCRIDURI } from "dvb-i-common/internal/pattern_checks.ts"
import { checkAttributes, checkTopElementsAndCardinality } from "./schema_checks.ts"
import { GetNodeLanguage } from "./multilingual_element.ts"
import { currentRequest } from "./safe_fetch.ts"
import { nestedTraversal } from "./traversal.ts"
import { withImageVariant } from "./image_variants.ts"
import { FORMAT_GROUPED, FORMAT_PAGINATED, withBoxSetFormat } from "./box_set_format.ts"
import { CaseInsensitiveSet } from "./case_insensitive_set.ts"
import {
	CG_REQUEST_SCHEDULE_NOWNEXT,
	CG_REQUEST_SCHEDULE_WINDOW,
	CG_REQUEST_MORE_EPISODES,
	CG_REQUEST_BS_CATEGORIES,
	CG_REQUEST_BS_LISTS,
	CG_REQUEST_BS_CONTENTS,
} from "./request_checks.ts"
import { ValidateBasicDescription } from "./cg_basic_description_checks.ts"
import { traverseNextPage } from "./cg_pagination_checks.ts"
import { checkTAGUri, NotCRIDFormat, TrueValue, valUnsignedInt } from "./cg_common.ts"
import type { CG_Validator_Options } from "./cg_check.ts"
import type { ContentGuideReferences } from "./cg_common.ts"

// initialise string formatting extensions
import {} from "dvb-i-common/internal/string_extensions.ts"

// the name of a category group in a message
const CATEGORY_GROUP_NAME = '"category group"'

/**
 * validate the <GroupInformation> element for Box Set related requests
 *
 * @param {ContentGuideReferences} refs  what the checker loads, and its rules that are not moved
 * @param {XmlElement}  GroupInformation   the element whose children should be checked
 * @param {string}      requestType        the type of content guide request being checked
 * @param {XmlElement | null}  categoryGroup      the GroupInformationElement that others must refer to through <MemberOf>
 * @param {Set<number> | null} indexes            an accumulation of the @index values found
 * @param {CaseInsensitiveSet | null}    groupsFound        groupId values found (null if not needed)
 * @param {ErrorList}   errs               errors found in validaton
 * @param {CG_Validator_Options}    options
 *                      log_prefix            the first part of the logging location (or null if no logging)
 *                      report_schema_version report the state of the schema in the error/warning list
 *                      traverse              validate referenced DVB-I documents
 *                      progInfo_ep           URL to the detailed program information endpoint
 *                      grpInfo_ep            URL to the group information endpoint
 */
function ValidateGroupInformationBoxSets(
	refs: ContentGuideReferences,
	GroupInformation: XmlElement,
	requestType: string,
	categoryGroup: XmlElement | null,
	indexes: Set<number> | null,
	groupsFound: CaseInsensitiveSet | null,
	errs: ErrorList,
	options: CG_Validator_Options | undefined
): void {
	if (!parameterCheck("ValidateGroupInformationBoxSets", GroupInformation, tva.e_GroupInformation, errs, "GIB000")) return

	const isParentGroup = GroupInformation.line == categoryGroup?.line
	switch (requestType) {
		case CG_REQUEST_BS_CATEGORIES:
			if (isParentGroup) {
				checkAttributes(GroupInformation, [tva.a_groupId], [tva.a_lang, tva.a_ordered, tva.a_numOfItems], tvaEA.GroupInformation, errs, "GIB011")
				checkTopElementsAndCardinality(GroupInformation, [{ name: tva.e_GroupType }, { name: tva.e_BasicDescription, minOccurs: 0 }], tvaEC.GroupInformation, false, errs, "GIB012")
				const ordered = GroupInformation.attrAnyNsValueOr(tva.a_ordered)
				if (ordered && ordered != "true")
					errs.addError({
						code: "GIB013",
						message: `the value of ${tva.a_ordered.attribute()} must be "true" when specified`,
						line: GroupInformation.line,
						key: keys.k_InvalidValue,
						clause: "A177r8 clause 6.10.17.2, table 63",
						description: "This shall always be set to true.",
					})
				traverseNextPage(refs, GroupInformation, CG_REQUEST_BS_CATEGORIES, "Box Set Categories", errs, options)
			} else {
				checkAttributes(GroupInformation, [tva.a_groupId], [tva.a_lang], tvaEA.GroupInformation, errs, "GIB014")
				checkTopElementsAndCardinality(
					GroupInformation,
					[{ name: tva.e_GroupType }, { name: tva.e_BasicDescription, minOccurs: 0 }, { name: tva.e_MemberOf }],
					tvaEC.GroupInformation,
					false,
					errs,
					"GIB015"
				)
				//traverse:: validate the Box Set List
				const list_groupId = GroupInformation.attrAnyNsValueOr(tva.a_groupId)
				if (list_groupId && currentRequest().traverse && options?.grpInfo_ep) {
					const bslURL = withImageVariant(`${options.grpInfo_ep}?groupId=${list_groupId}`)
					const bslErrs = nestedTraversal(errs, bslURL, CG_REQUEST_BS_LISTS, "Box Set List")
					if (bslErrs) refs.validateContentGuide(GroupInformation, bslURL, CG_REQUEST_BS_LISTS, bslErrs, options)
				}
			}
			break
		case CG_REQUEST_BS_LISTS:
			if (isParentGroup) {
				checkAttributes(GroupInformation, [tva.a_groupId], [tva.a_lang, tva.a_ordered, tva.a_numOfItems], tvaEA.GroupInformation, errs, "GIB021")
				checkTopElementsAndCardinality(GroupInformation, [{ name: tva.e_GroupType }, { name: tva.e_BasicDescription, minOccurs: 0 }], tvaEC.GroupInformation, false, errs, "GIB022")
				const ordered = GroupInformation.attrAnyNsValueOr(tva.a_ordered)
				if (ordered && ordered != "true")
					errs.addError({
						code: "GIB023",
						message: `the value of ${tva.a_ordered.attribute()} must be "true" when specified`,
						line: GroupInformation.line,
						key: keys.k_InvalidValue,
						clause: "A177r8 clause 6.10.17.2, table 63",
						description: "This shall always be set to true.",
					})
				traverseNextPage(refs, GroupInformation, CG_REQUEST_BS_LISTS, "Box Set Lists", errs, options)
			} else {
				checkAttributes(GroupInformation, [tva.a_groupId], [tva.a_lang, tva.a_serviceIDRef], tvaEA.GroupInformation, errs, "GIB024")
				checkTopElementsAndCardinality(
					GroupInformation,
					[{ name: tva.e_GroupType }, { name: tva.e_BasicDescription, minOccurs: 0 }, { name: tva.e_MemberOf }],
					tvaEC.GroupInformation,
					false,
					errs,
					"GIB025"
				)
				//traverse:: validate the Box Set Contents
				const list_groupId = GroupInformation.attrAnyNsValueOr(tva.a_groupId)
				if (list_groupId && currentRequest().traverse && options?.grpInfo_ep) {
					// with the default format explicitly, so that the response to the default is checked as such (issue #162)
					const bscURL = withImageVariant(withBoxSetFormat(`${options.grpInfo_ep}contents?groupId=${list_groupId}`))
					const bscErrs = nestedTraversal(errs, bscURL, CG_REQUEST_BS_CONTENTS, "Box Set Contents")
					if (bscErrs) refs.validateContentGuide(GroupInformation, bscURL, CG_REQUEST_BS_CONTENTS, bscErrs, options)
				}
			}
			break
		case CG_REQUEST_BS_CONTENTS:
			checkAttributes(GroupInformation, [tva.a_groupId], [tva.a_lang, tva.a_ordered, tva.a_numOfItems, tva.a_serviceIDRef], tvaEA.GroupInformation, errs, "GIB031")
			checkTopElementsAndCardinality(
				GroupInformation,
				[{ name: tva.e_GroupType }, { name: tva.e_BasicDescription, minOccurs: 0 }, { name: tva.e_MemberOf, minOccurs: 0 }],
				tvaEC.GroupInformation,
				false,
				errs,
				"GIB032"
			)
			break
	}

	const groupId = GroupInformation.attrAnyNsValueOr(tva.a_groupId)
	if (groupId && isCRIDURI(groupId) && groupsFound) groupsFound.add(groupId)

	const categoryCRID = categoryGroup ? categoryGroup.attrAnyNsValueOr(tva.a_groupId, "")! : ""

	if (!isParentGroup) {
		const MemberOf = GroupInformation.getAnyNs(tva.e_MemberOf)
		if (MemberOf) {
			checkAttributes(MemberOf, [tva.a_type, tva.a_index, tva.a_crid], [], tvaEA.MemberOf, errs, "GIB041")
			const member = MemberOf.attrAnyNsValueOr(tva.a_type)
			if (member && member != tva.t_MemberOfType)
				errs.addError({
					code: "GIB042",
					clause: "A177r8 clause 6.10.17.2, table 63",
					description: "The @xsi:type attribute of MemberOf shall always be set to MemberOfType.",
					message: `${GroupInformation.name}.${tva.e_MemberOf}@xsi:${tva.a_type} is invalid (${member.quote()})`,
					fragment: MemberOf,
					key: keys.k_InvalidValue,
				})
			const MemberOf_index = MemberOf.attrAnyNsValueOr(tva.a_index)
			if (MemberOf_index) {
				const index = valUnsignedInt(MemberOf_index)
				if (indexes && index >= 0 && DuplicatedValue(indexes, index))
					errs.addError({
						code: "GI043",
						clause: "A177r8 clause 6.10.17.2, table 63",
						description: "MemberOf@index defines the position of the member within the list of the group, so two members do not have the same index.",
						message: `duplicated ${tva.a_index.attribute(`${GroupInformation.name}.${tva.e_MemberOf}`)} values (${index})`,
						fragment: MemberOf,
						key: keys.k_DuplicateValue,
					})
			}
			const crid = MemberOf.attrAnyNsValueOr(tva.a_crid)
			if (crid && crid != categoryCRID)
				errs.addError({
					code: "GIB045",
					clause: "A177r8 clause 6.10.17.2, table 63",
					description: "For Box Set Lists responses, each Box Set is a member of the selected category, the parent group of the response.",
					message: `${tva.a_crid.attribute(`${GroupInformation.name}.${tva.e_MemberOf}`)} (${crid}) does not match the ${CATEGORY_GROUP_NAME} crid (${categoryCRID})`,
					fragment: MemberOf,
				})
		} else
			errs.addError({
				code: "GIB046",
				clause: "A177r8 clause 6.10.17.2, table 63",
				description: "For Box Set Lists responses, each Box Set is a member of the selected category, the parent group of the response.",
				message: `${GroupInformation.name} requires a ${tva.e_MemberOf.elementize()} element referring to the ${CATEGORY_GROUP_NAME} (${categoryCRID})`,
				line: GroupInformation.line,
				key: keys.k_MissingElement,
			})
	}

	checkTAGUri(GroupInformation, errs, "GIB051")

	// <GroupInformation><BasicDescription>
	ValidateBasicDescription(refs, GroupInformation, requestType, categoryGroup, errs)
}

/**
 * validate the <GroupInformation> element for Schedules related requests
 *
 * @param {ContentGuideReferences} refs  what the checker loads, and its rules that are not moved
 * @param {XmlElement} GroupInformation   the element whose children should be checked
 * @param {string}     requestType        the type of content guide request being checked
 * @param {XmlElement | null} categoryGroup      the GroupInformationElement that others must refer to through <MemberOf>
 * @param {ErrorList}  errs               errors found in validaton
 */
function ValidateGroupInformationSchedules(
	refs: ContentGuideReferences,
	GroupInformation: XmlElement,
	requestType: string,
	categoryGroup: XmlElement | null,
	errs: ErrorList
): void {
	if (!parameterCheck("ValidateGroupInformationSchedules", GroupInformation, tva.e_GroupInformation, errs, "GIS000")) return

	checkAttributes(GroupInformation, [tva.a_groupId, tva.a_ordered, tva.a_numOfItems], [tva.a_lang], tvaEA.GroupInformation, errs, "GIS001")

	const groupId = GroupInformation.attrAnyNsValueOr(tva.a_groupId)
	if (groupId && [CG_REQUEST_SCHEDULE_NOWNEXT, CG_REQUEST_SCHEDULE_WINDOW].includes(requestType))
		if (![dvbi.CRID_NOW, dvbi.CRID_LATER, dvbi.CRID_EARLIER].includes(groupId))
			errs.addError({
				code: "GIS011",
				clause: "A177r8 clause 6.10.17.3, table 64",
				description:
					"The @groupId of a Now/Next group is the CRID identifying whether the group represents the current, future or previous events: one of crid://dvb.org/metadata/schedules/now-next/now, /later or /earlier.",
				message: `${tva.a_groupId.attribute(GroupInformation.name)} value ${groupId.quote()} is not valid for this request type`,
				line: GroupInformation.line,
			})

	if ([CG_REQUEST_SCHEDULE_NOWNEXT, CG_REQUEST_SCHEDULE_WINDOW].includes(requestType)) {
		TrueValue(GroupInformation, tva.a_ordered, errs, "GIS013", "A177r8 clause 6.10.17.3, table 64")
		if (!GroupInformation.attrAnyNs(tva.a_numOfItems))
			errs.addError({
				code: "GIS015",
				clause: "A177r8 clause 6.10.17.3, table 64",
				description: "@numOfItems is mandatory in the GroupInformation of a Now/Next Filtered Schedule, and defines the number of members within the group.",
				message: `${tva.a_numOfItems.attribute(GroupInformation.name)} is required for this request type`,
				line: GroupInformation.line,
			})
	}

	// <GroupInformation><BasicDescription>
	ValidateBasicDescription(refs, GroupInformation, requestType, categoryGroup, errs)
}

/**
 * validate the <GroupInformation> element for More Episodes requests
 *
 * @param {ContentGuideReferences} refs  what the checker loads, and its rules that are not moved
 * @param {XmlElement} GroupInformation    the element whose children should be checked
 * @param {string}     requestType         the type of content guide request being checked
 * @param {XmlElement | null} categoryGroup       the GroupInformationElement that others must refer to through <MemberOf>
 * @param {CaseInsensitiveSet | null}   groupsFound         groupId values found (null if not needed)
 * @param {ErrorList}  errs                errors found in validaton
 */
function ValidateGroupInformationMoreEpisodes(
	refs: ContentGuideReferences,
	GroupInformation: XmlElement,
	requestType: string,
	categoryGroup: XmlElement | null,
	groupsFound: CaseInsensitiveSet | null,
	errs: ErrorList
): void {
	if (!parameterCheck("ValidateGroupInformationMoreEpisodes", GroupInformation, tva.e_GroupInformation, errs, "GIM000")) return

	if (categoryGroup)
		errs.addError({
			code: "GIM001",
			clause: "A177r8 clause 6.10.17.4, table 65",
			description: "Each More Episodes response shall contain a single structural Results Group GroupInformation fragment to which all results are a member.",
			message: `${CATEGORY_GROUP_NAME} should not be specified for this request type`,
			line: GroupInformation.line,
		})

	checkAttributes(GroupInformation, [tva.a_groupId, tva.a_ordered, tva.a_numOfItems], [tva.a_lang], tvaEA.GroupInformation, errs, "GIM002")

	const GroupInformation_groupId = GroupInformation.attrAnyNsValueOr(tva.a_groupId)
	if (GroupInformation_groupId) {
		if (!isCRIDURI(GroupInformation_groupId))
			NotCRIDFormat(errs, {
				code: "GIM003",
				message: `${tva.a_groupId.attribute(GroupInformation.name)} value ${GroupInformation_groupId.quote()} is not a valid CRID`,
				line: GroupInformation.line,
			})
		else if (groupsFound) groupsFound.add(GroupInformation_groupId)
	}

	TrueValue(GroupInformation, tva.a_ordered, errs, "GIM004", "A177r8 clause 6.10.17.4, table 65", false)

	const GroupType = GroupInformation.getAnyNs(tva.e_GroupType)
	if (GroupType) {
		checkAttributes(GroupType, [tva.a_type, tva.a_value], [], tvaEA.GroupType, errs, "GIM011")

		const GroupType_type = GroupType.attrAnyNsValueOr(tva.a_type)
		if (GroupType_type && GroupType_type != tva.t_ProgramGroupTypeType)
			errs.addError({
				code: "GIM012",
				clause: "A177r8 clause 6.10.17.4, table 65",
				description: "The @xsi:type attribute of GroupType shall always be ProgramGroupTypeType.",
				message: `${tva.e_GroupType}@xsi:${tva.a_type} must be ${tva.t_ProgramGroupTypeType.quote()}`,
				fragment: GroupType,
			})
		const GroupTYpe_value = GroupType.attrAnyNsValueOr(tva.a_value)
		if (GroupTYpe_value && GroupTYpe_value != tva.v_otherCollection)
			errs.addError({
				code: "GIM013",
				clause: "A177r8 clause 6.10.17.4, table 65",
				description: "The @value attribute of GroupType shall always have the value otherCollection.",
				message: `${tva.a_value.attribute(tva.e_GroupType)} must be ${tva.v_otherCollection.quote()}`,
				fragment: GroupType,
			})
	} else
		errs.addError({
			code: "GIM014",
			clause: "A177r8 clause 6.10.17.4, table 65",
			description: "GroupType is mandatory in GroupInformation.",
			message: `${tva.e_GroupType.elementize()} is required in ${GroupInformation.name.elementize()}`,
			line: GroupInformation.line,
		})

	// <GroupInformation><BasicDescription>
	ValidateBasicDescription(refs, GroupInformation, requestType, categoryGroup, errs)
}

/**
 * validate the <GroupInformation> element against the profile for the given request/response type
 *
 * @param {ContentGuideReferences} refs  what the checker loads, and its rules that are not moved
 * @param {XmlElement}  GroupInformation   the element whose children should be checked
 * @param {string}      requestType        the type of content guide request being checked
 * @param {XmlElement | null}  categoryGroup      the GroupInformationElement that others must refer to through <MemberOf>
 * @param {Set<number> | null} indexes            an accumulation of the @index values found
 * @param {CaseInsensitiveSet | null}    groupsFound        groupId values found (null if not needed)
 * @param {ErrorList}   errs               errors found in validaton
 * @param {CG_Validator_Options}    options
 *                      log_prefix            the first part of the logging location (or null if no logging)
 *                      report_schema_version report the state of the schema in the error/warning list
 *                      traverse              validate referenced DVB-I documents
 *                      progInfo_ep           URL to the detailed program information endpoint
 *                      grpInfo_ep            URL to the group information endpoint
 */
function ValidateGroupInformation(
	refs: ContentGuideReferences,
	GroupInformation: XmlElement,
	requestType: string,
	categoryGroup: XmlElement | null,
	indexes: Set<number> | null,
	groupsFound: CaseInsensitiveSet | null,
	errs: ErrorList,
	options: CG_Validator_Options | undefined
): void {
	if (!parameterCheck("ValidateGroupInformation", GroupInformation, tva.e_GroupInformation, errs, "GI000")) return

	GetNodeLanguage(GroupInformation, false, errs, "GI001")

	switch (requestType) {
		case CG_REQUEST_SCHEDULE_NOWNEXT:
		case CG_REQUEST_SCHEDULE_WINDOW:
			ValidateGroupInformationSchedules(refs, GroupInformation, requestType, categoryGroup, errs)
			break
		case CG_REQUEST_BS_CATEGORIES:
		case CG_REQUEST_BS_LISTS:
		case CG_REQUEST_BS_CONTENTS:
			ValidateGroupInformationBoxSets(refs, GroupInformation, requestType, categoryGroup, indexes, groupsFound, errs, options)
			break
		case CG_REQUEST_MORE_EPISODES:
			ValidateGroupInformationMoreEpisodes(refs, GroupInformation, requestType, categoryGroup, groupsFound, errs)
			traverseNextPage(refs, GroupInformation, CG_REQUEST_MORE_EPISODES, "More Episodes", errs, options)
			break
	}

	const GroupType = GroupInformation.getAnyNs(tva.e_GroupType)
	if (GroupType) {
		const GroupType_type = GroupType.attrAnyNsValueOr(tva.a_type)
		if (!GroupType_type || GroupType_type != tva.t_ProgramGroupTypeType)
			errs.addError({
				code: "GI011",
				clause: "A177r8 clause 6.10.17",
				description: "The @xsi:type attribute of GroupType shall always be ProgramGroupTypeType.",
				message: `${tva.e_GroupType}@xsi:${tva.a_type}=${tva.t_ProgramGroupTypeType.quote()} is required`,
				fragment: GroupType,
			})
		const GroupType_value = GroupType.attrAnyNsValueOr(tva.a_value)
		if (!GroupType_value || GroupType_value != tva.v_otherCollection)
			errs.addError({
				code: "GI022",
				clause: "A177r8 clause 6.10.17",
				description: "The @value attribute of GroupType shall always have the value otherCollection.",
				message: `${tva.a_value.attribute(tva.e_GroupType)}=${tva.v_otherCollection.quote()} is required`,
				fragment: GroupType,
			})
	} else
		errs.addError({
			code: "GI014",
			clause: "A177r8 clause 6.10.17",
			description: "GroupType is mandatory in GroupInformation.",
			message: `${tva.e_GroupType.elementize()} is required in ${GroupInformation.name.elementize()}`,
			line: GroupInformation.line,
		})
}

/**
 * find and validate any <GroupInformation> elements in the <GroupInformationTable>
 *
 * @param {ContentGuideReferences} refs  what the checker loads, and its rules that are not moved
 * @param {XmlElement} ProgramDescription  the element containing the <ProgramInformationTable>
 * @param {string}     requestType         the type of content guide request being checked
 * @param {CaseInsensitiveSet}   groupIds            buffer to recieve the group ids parsed (null if not needed)
 * @param {ErrorList}  errs                errors found in validaton
 * @param {CG_Validator_Options}    options
 *                      log_prefix            the first part of the logging location (or null if no logging)
 *                      report_schema_version report the state of the schema in the error/warning list
 *                      traverse              validate referenced DVB-I documents
 *                      progInfo_ep           URL to the detailed program information endpoint
 *                      grpInfo_ep            URL to the group information endpoint
 */
export function CheckGroupInformation(
	refs: ContentGuideReferences,
	ProgramDescription: XmlElement,
	requestType: string,
	groupIds: CaseInsensitiveSet | null,
	errs: ErrorList,
	options: CG_Validator_Options | undefined
): void {
	if (!parameterCheck("CheckGroupInformation", ProgramDescription, tva.e_ProgramDescription, errs, "CGI000")) return
	if (requestType == CG_REQUEST_BS_CONTENTS) {
		CheckGroupInformationBoxsetContents(refs, ProgramDescription, requestType, groupIds, errs, options)
		return
	}

	const GroupInformationTable = ProgramDescription.getAnyNs(tva.e_GroupInformationTable)
	if (!GroupInformationTable) {
		//errs.addError({code:"GI101", message:`${tva.e_GroupInformationTable.elementize()} not specified in ${ProgramDescription.name.elementize()}`, line:ProgramDescription.line});
		return
	}

	GetNodeLanguage(GroupInformationTable, false, errs, "GI102")

	// find which GroupInformation element is the "category group"
	let categoryGroup: XmlElement | null = null
	if ([CG_REQUEST_BS_LISTS, CG_REQUEST_BS_CATEGORIES].includes(requestType)) {
		GroupInformationTable.forEachNamedChildElement(tva.e_GroupInformation, (GroupInformation) => {
			// this GroupInformation element is the "category group" if it does not contain a <MemberOf> element
			if (GroupInformation.countChildElements(tva.e_MemberOf) == 0) {
				// this GroupInformation element is not a member of another GroupInformation so it must be the "category group" (also referred to as the "Parent Group" in A177)
				if (categoryGroup)
					errs.addError({
						code: "GI111",
						clause: "A177r8 clause 6.8.2.3, 6.8.3.3",
						description: "The response shall include a 'parent' GroupInformation fragment, to group the categories or the Box Sets.",
						message: `only a single ${CATEGORY_GROUP_NAME} can be present in ${tva.e_GroupInformationTable.elementize()}`,
						line: GroupInformation.line,
					})
				else categoryGroup = GroupInformation
			}
		})
		if (!categoryGroup)
			errs.addError({
				code: "GI112",
				clause: "A177r8 clause 6.8.2.3, 6.8.3.3",
				description: "The response shall include a 'parent' GroupInformation fragment, to group the categories or the Box Sets.",
				message: `a ${CATEGORY_GROUP_NAME} must be specified in ${tva.e_GroupInformationTable.elementize()} for this request type`,
				line: GroupInformationTable.line,
			})
	}

	const indexes = new Set<number>()
	let giCount = 0
	GroupInformationTable.forEachNamedChildElement(tva.e_GroupInformation, (GroupInformation) => {
		ValidateGroupInformation(refs, GroupInformation, requestType, categoryGroup, indexes, groupIds, errs, options)
		if (categoryGroup && GroupInformation.line != categoryGroup.line) giCount++
	})
	if (categoryGroup != null) {
		const cg = categoryGroup as XmlElement
		const numOfItems = valUnsignedInt(cg.attrAnyNsValueOr(tva.a_numOfItems, "0")!)
		if (requestType != CG_REQUEST_BS_CONTENTS && numOfItems != giCount)
			errs.addError({
				code: "GI113",
				clause: "A177r8 clause 6.8.2.3, 6.8.3.3",
				description: "The parent GroupInformation fragment shall indicate the number of categories present in the response using the @numOfItems attribute.",
				message: `${tva.a_numOfItems.attribute(tva.e_GroupInformation)} specified in ${CATEGORY_GROUP_NAME} (${numOfItems}) does match the number of items (${giCount})`,
				line: cg.line,
				key: "mismatch count",
			})
	}

	if (requestType == CG_REQUEST_MORE_EPISODES && giCount > 1)
		errs.addError({
			code: "GI114",
			clause: "A177r8 clause 6.7.3",
			description: "Each More Episodes response shall contain a single structural Results Group GroupInformation fragment to which all results are a member.",
			message: `only one ${tva.e_GroupInformation.elementize()} element is premitted for this request type`,
			line: GroupInformationTable.line,
		})
}

/**
 * find and validate any <GroupInformation> elements in the <GroupInformationTable> for a Boxset Contents response
 * (A177 clause 6.8.4.3): the Contents group, which represents the whole box set (the one without a <MemberOf>), and any
 * series groups, which are members of it. Each group is validated against table 63 and its <BasicDescription> against
 * table 46a (issue #157)
 *
 * @param {ContentGuideReferences} refs  what the checker loads, and its rules that are not moved
 * @param {XmlElement}           ProgramDescription  the element containing the <ProgramInformationTable>
 * @param {string}               requestType         the type of content guide request being checked
 * @param {CaseInsensitiveSet}   groupIds            buffer to recieve the group ids parsed (null if not needed)
 * @param {ErrorList}            errs                errors found in validaton
 * @param {CG_Validator_Options} options             the endpoints of the document
 */
function CheckGroupInformationBoxsetContents(
	refs: ContentGuideReferences,
	ProgramDescription: XmlElement,
	requestType: string,
	groupIds: CaseInsensitiveSet | null,
	errs: ErrorList,
	options: CG_Validator_Options | undefined
): void {
	if (!parameterCheck("CheckGroupInformationBoxsetContents", ProgramDescription, tva.e_ProgramDescription, errs, "GIC000")) return

	if (requestType != CG_REQUEST_BS_CONTENTS) {
		errs.addError({
			type: APPLICATION,
			code: "GIC001",
			message: `CheckGroupInformationBoxsetContents() called invalid requestType (${requestType})`,
		})
		return
	}
	const GroupInformationTable = ProgramDescription.getAnyNs(tva.e_GroupInformationTable)
	if (!GroupInformationTable) {
		//errs.addError({code:"GIC101", message:`${tva.e_GroupInformationTable.elementize()} not specified in ${ProgramDescription.name.elementize()}`, line:ProgramDescription.line});
		return
	}
	const ERROR_KEY = "boxset contents"

	GetNodeLanguage(GroupInformationTable, false, errs, "GIC102")

	// find which GroupInformation element is the "contents group"
	let contentsGroup: XmlElement | null = null
	GroupInformationTable.forEachNamedChildElement(tva.e_GroupInformation, (GroupInformation) => {
		// this GroupInformation element is the "contents group" if it does not contain a <MemberOf> element
		if (GroupInformation.countChildElements(tva.e_MemberOf) == 0) {
			if (contentsGroup)
				errs.addError({
					code: "GIC112",
					clause: "A177r8 clause 6.8.4.3",
					description: "One Results Group GroupInformation fragment shall represent the whole Box Set to which all ProgramInformation elements will belong.",
					message: `only a single Contents group (a ${tva.e_GroupInformation} without a ${tva.e_MemberOf} child element) can be present in ${tva.e_GroupInformationTable.elementize()}`,
					line: GroupInformation.line,
					key: ERROR_KEY,
				})
			else contentsGroup = GroupInformation
		}
		if (groupIds && GroupInformation.attrAnyNs(tva.a_groupId)) groupIds.add(GroupInformation.attrAnyNs(tva.a_groupId)!.value)
	})
	if (!contentsGroup)
		errs.addError({
			code: "GIC115",
			clause: "A177r8 clause 6.8.4.3",
			description:
				"Each response shall contain at least one Results Group GroupInformation fragment: one shall represent the whole Box Set to which all ProgramInformation elements will belong.",
			message: `a Contents group (a ${tva.e_GroupInformation} element without a ${tva.e_MemberOf} child element) must be specified in ${tva.e_GroupInformationTable.elementize()} for this request type`,
			line: GroupInformationTable.line,
			key: ERROR_KEY,
		})

	// the Contents group carries the pagination links (A177 clause 6.9)
	if (contentsGroup) traverseNextPage(refs, contentsGroup, CG_REQUEST_BS_CONTENTS, "Box Set Contents", errs, options)

	// each group against table 63 (attributes GIB031, children GIB032, and the <MemberOf> of a series group, which refers
	// to the Contents group GIB041-GIB046), and its <BasicDescription> against table 46a (BD090-BD093)
	const indexes = new Set<number>()
	GroupInformationTable.forEachNamedChildElement(tva.e_GroupInformation, (GroupInformation) =>
		ValidateGroupInformation(refs, GroupInformation, requestType, contentsGroup, indexes, null, errs, options)
	)

	// the format of the request (issue #162): known from the URL the document was requested with, the default
	// (paginated) when it has no format, and unknown for a document without a URL
	const CLAUSE = "A177r8 clause 6.8.4.2, 6.8.4.3"
	const format = options?.boxSetFormat
	const groups: XmlElement[] = []
	GroupInformationTable.forEachNamedChildElement(tva.e_GroupInformation, (GroupInformation) => groups.push(GroupInformation))
	// "If a paginated response is selected then only a single GroupInformation element, of which all ProgramInformation
	// elements are members, is allowed"
	if (format == FORMAT_PAGINATED)
		groups.slice(1).forEach((GroupInformation) =>
			errs.addError({
				code: "GIC113",
				message: `only a single ${tva.e_GroupInformation.elementize()} is permitted in a paginated Box Set Contents response (the request has format=${FORMAT_PAGINATED}, or no format), but ${groups.length} are given`,
				line: GroupInformation.line,
				key: ERROR_KEY,
				clause: CLAUSE,
				description: "If a paginated response is selected then only a single GroupInformation element, of which all ProgramInformation elements are members, is allowed.",
			})
		)

	// every ProgramInformation belongs to the Contents group, and "Where the second level of grouping is used, all
	// ProgramInformation elements shall belong to both the parent and one of the second level groups". Series groups are
	// only allowed with format=grouped, so they are checked whenever they are given, unless the request is paginated
	// (which GIC113 reports)
	const contents = contentsGroup as XmlElement | null
	const contentsCRID = contents?.attrAnyNsValueOr(tva.a_groupId)?.toLowerCase()
	if (!contentsCRID) return
	const seriesCRIDs = new Set(
		groups
			.filter((GroupInformation) => GroupInformation !== contents && GroupInformation.hasChild(tva.e_MemberOf))
			.map((GroupInformation) => GroupInformation.attrAnyNsValueOr(tva.a_groupId)?.toLowerCase())
			.filter((crid): crid is string => crid != undefined)
	)
	ProgramDescription.getAnyNs(tva.e_ProgramInformationTable)?.forEachNamedChildElement(tva.e_ProgramInformation, (ProgramInformation) => {
		const memberOf: string[] = []
		ProgramInformation.forEachNamedChildElement(tva.e_MemberOf, (MemberOf) => {
			const crid = MemberOf.attrAnyNsValueOr(tva.a_crid)
			if (crid) memberOf.push(crid.toLowerCase())
		})
		const programme = (ProgramInformation.attrAnyNsValueOr(tva.a_programId) ?? "").quote()
		if (!memberOf.includes(contentsCRID))
			errs.addError({
				code: "GIC116",
				message: `${tva.e_ProgramInformation.elementize()} ${programme} is not a member of the Contents group ${contents!.attrAnyNsValueOr(tva.a_groupId)!.quote()}`,
				line: ProgramInformation.line,
				key: ERROR_KEY,
				clause: CLAUSE,
				description: "One Results Group GroupInformation fragment shall represent the whole Box Set to which all ProgramInformation elements will belong",
			})
		if (format == FORMAT_PAGINATED || seriesCRIDs.size == 0) return
		const series = memberOf.filter((crid) => seriesCRIDs.has(crid))
		if (series.length != 1)
			errs.addError({
				code: series.length == 0 ? "GIC117" : "GIC118",
				message:
					series.length == 0
						? `${tva.e_ProgramInformation.elementize()} ${programme} is not a member of any of the series groups of the grouped Box Set Contents response`
						: `${tva.e_ProgramInformation.elementize()} ${programme} is a member of ${series.length} series groups, but belongs to only one of them in a grouped Box Set Contents response`,
				line: ProgramInformation.line,
				key: ERROR_KEY,
				clause: CLAUSE,
				description: `With format=${FORMAT_GROUPED}, where the second level of grouping is used, all ProgramInformation elements shall belong to both the parent and one of the second level groups`,
			})
	})
}

/**
 * validate the <GroupInformation> element against the profile for the given request/response type
 *
 * @param {ContentGuideReferences} refs  what the checker loads, and its rules that are not moved
 * @param {XmlElement} GroupInformation    the element whose children should be checked
 * @param {string}     requestType         the type of content guide request being checked
 * @param {number}     numEarlier          maximum number of <GroupInformation> elements that are earlier
 * @param {number}     numNow              maximum number of <GroupInformation> elements that are now
 * @param {number}     numLater            maximum number of <GroupInformation> elements that are later
 * @param {CaseInsensitiveSet}   groupCRIDsFound     list of structural crids already found in this response
 * @param {ErrorList}  errs                errors found in validaton
 */
function ValidateGroupInformationNowNext(
	refs: ContentGuideReferences,
	GroupInformation: XmlElement,
	requestType: string,
	numEarlier: number,
	numNow: number,
	numLater: number,
	groupCRIDsFound: CaseInsensitiveSet,
	errs: ErrorList
): void {
	if (!parameterCheck("ValidateGroupInformationNowNext", GroupInformation, tva.e_GroupInformation, errs, "VNN000")) return

	function validValues(errs: ErrorList, numOfItems: number, numAllowed: number, grp: string, element: XmlElement) {
		if (numOfItems <= 0)
			errs.addError({
				code: "VNN101",
				clause: "A177r8 clause 6.5.4.4",
				description:
					"For crid://dvb.org/metadata/schedules/now-next/now there shall only be one event; the later and earlier groups have up to ten events, depending on the now_next query parameter. A group that is given has at least one event.",
				message: `${tva.a_numOfItems.attribute(tva.e_GroupInformation)} must be > 0 for ${grp.quote()}`,
				line: element.line,
			})
		if (numOfItems > numAllowed)
			errs.addError({
				code: "VNN102",
				clause: "A177r8 clause 6.5.4.4",
				description:
					"For crid://dvb.org/metadata/schedules/now-next/now there shall only be one event. For now_next=true there shall be one event in the later group and none in the earlier group; for now_next=window there shall be up to ten events in each of the later and earlier groups.",
				message: `${tva.a_numOfItems.attribute(tva.e_GroupInformation)} must be <= ${numAllowed} for ${grp.quote()}`,
				line: element.line,
			})
	}

	// NOWNEXT and WINDOW GroupInformationElements contains the same syntax as other GroupInformationElements
	ValidateGroupInformation(refs, GroupInformation, requestType, null, null, null, errs, undefined)

	const GroupInformation_groupId = GroupInformation.attrAnyNsValueOr(tva.a_groupId)
	if (GroupInformation_groupId) {
		if (
			(GroupInformation_groupId == dvbi.CRID_EARLIER && numEarlier > 0) ||
			(GroupInformation_groupId == dvbi.CRID_NOW && numNow > 0) ||
			(GroupInformation_groupId == dvbi.CRID_LATER && numLater > 0)
		) {
			const numOfItems = GroupInformation.attrAnyNs(tva.a_numOfItems) ? valUnsignedInt(GroupInformation.attrAnyNs(tva.a_numOfItems)!.value) : -1
			switch (GroupInformation_groupId) {
				case dvbi.CRID_EARLIER:
					validValues(errs, numOfItems, numEarlier, GroupInformation_groupId, GroupInformation)
					break
				case dvbi.CRID_NOW:
					validValues(errs, numOfItems, numNow, GroupInformation_groupId, GroupInformation)
					break
				case dvbi.CRID_LATER:
					validValues(errs, numOfItems, numLater, GroupInformation_groupId, GroupInformation)
					break
			}
			if (groupCRIDsFound.isDuplicate(GroupInformation_groupId))
				errs.addError({
					code: "VNN001",
					clause: "A177r8 clause 6.5.4.4",
					description: "A Now/Next Filtered Schedule response has one structural group for each of the current, later and earlier events.",
					message: `only a single ${GroupInformation_groupId.quote()} structural CRID is premitted in this request`,
					line: GroupInformation.line,
				})
		} else
			errs.addError({
				code: "VNN002",
				clause: "A177r8 clause 6.5.4.4",
				description: "For now_next=true there shall be one event in the later group and none in the earlier group.",
				message: `${tva.e_GroupInformation.elementize()} for ${GroupInformation_groupId.quote()} is not permitted for this request type`,
				line: GroupInformation.line,
			})
	}
}

/**
 * find and validate any <GroupInformation> elements used for now/next in the <GroupInformationTable>
 *
 * @param {ContentGuideReferences} refs  what the checker loads, and its rules that are not moved
 * @param {XmlElement} ProgramDescription  the element containing the <ProgramInformationTable>
 * @param {CaseInsensitiveSet}   groupIds            array of GroupInformation@CRID values found
 * @param {string}     requestType         the type of content guide request being checked
 * @param {ErrorList}  errs                errors found in validaton
 */
export function CheckGroupInformationNowNext(
	refs: ContentGuideReferences,
	ProgramDescription: XmlElement,
	groupIds: CaseInsensitiveSet,
	requestType: string,
	errs: ErrorList
): void {
	if (!parameterCheck("CheckGroupInformationNowNext", ProgramDescription, tva.e_ProgramDescription, errs, "NN000")) return

	const GroupInformationTable = ProgramDescription.getAnyNs(tva.e_GroupInformationTable)
	if (!GroupInformationTable) {
		errs.addError({
			code: "NN001",
			clause: "A177r8 clause 6.5.4.4",
			description: "The structural groups of a Now/Next Filtered Schedule response, which give the relative position of each event, are in its GroupInformationTable.",
			message: `${tva.e_GroupInformationTable.elementize()} not specified in ${ProgramDescription.name.elementize()}`,
			line: ProgramDescription.line,
		})
		return
	}
	GetNodeLanguage(GroupInformationTable, false, errs, "NM002")

	GroupInformationTable.forEachNamedChildElement(tva.e_GroupInformation, (GroupInformation) => {
		switch (requestType) {
			case CG_REQUEST_SCHEDULE_NOWNEXT:
				ValidateGroupInformationNowNext(refs, GroupInformation, requestType, 0, 1, 1, groupIds, errs)
				break
			case CG_REQUEST_SCHEDULE_WINDOW:
				ValidateGroupInformationNowNext(refs, GroupInformation, requestType, 10, 1, 10, groupIds, errs)
				break
			default:
				errs.addError({
					type: APPLICATION,
					code: "NN003",
					message: `${tva.e_GroupInformation.elementize()} not processed for this request type`,
					line: GroupInformation.line,
				})
		}
	})
}
