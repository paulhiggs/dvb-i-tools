/**
 * cg_instance_description_checks.ts
 *
 *  DVB-I-tools
 *  Copyright (c) 2021-2026, Paul Higgs
 *  BSD-2-Clause license, see LICENSE.txt file
 *
 * The rules of the <InstanceDescription> of an event or on demand program of a content guide response (A177r8 clause
 * 6.10.16, table 62): its <AVAttributes> (clauses 6.10.9 to 6.10.11), captions and sign language, its Genres of
 * availability, its <OtherIdentifier> and the <RelatedMaterial> of Restart Application Linking (clause 6.5.5.3). Issue #328,
 * from cg_check.ts
 */

import type { XmlElement } from "libxml2-wasm"

import { elementize } from "dvb-i-common/internal/utils.ts"
import { mpeg7 } from "dvb-i-common/internal/MPEG7_definitions.ts"
import { tva, tvaEA, tvaEC } from "dvb-i-common/internal/TVA_definitions.ts"
import { cgVersions, slVersions, dvbi } from "dvb-i-common/internal/DVB-I_definitions.ts"
import ErrorList, { WARNING, APPLICATION } from "./error_list.ts"
import type { ReportedErrorType } from "./error_list.ts"
import { DuplicatedValue } from "dvb-i-common/internal/utils.ts"
import { isCRIDURI } from "dvb-i-common/internal/pattern_checks.ts"
import { keys, CStermUsage, parameterCheck } from "./common_errors.ts"
import { checkAttributes, checkTopElementsAndCardinality } from "./schema_checks.ts"
import { checkLanguage } from "./multilingual_element.ts"
import CheckAccessibilityAttributes from "./accessibility_attributes_checks.ts"
import { AIT_ROLE_DEEPLINK, AIT_ROLE_TEMPLATE } from "./MHP_definitions.ts"
import type ClassificationScheme from "dvb-i-common/internal/classification_scheme.ts"
import { BooleanValue, FalseValue } from "./cg_common.ts"
import type { ContentGuideReferences } from "./cg_common.ts"
import type { EventTiming } from "./cg_schedule_checks.ts"
import { CG_SchemaVersion } from "./cg_check.ts"

// initialise string formatting extensions
import "dvb-i-common/internal/string_extensions.ts"

/**
 * @param {string} genre the value to check as being a restart availability genre
 * @returns {boolean} true if the value provided is a valid restart availability genre
 */
const isRestartAvailability = (genre: string): boolean => [dvbi.RESTART_AVAILABLE, dvbi.RESTART_CHECK, dvbi.RESTART_PENDING].includes(genre)

/**
 * @param {string} href the value to check as being a link to a restart Template XML AIT link
 * @returns {boolean} true if the value provided is a valid restart link
 */
const isRestartLink = (href: string): boolean => href == dvbi.RESTART_LINK

/**
 * validate any <AVAttributes> elements in <InstanceDescription> elements
 *
 * @param {ContentGuideReferences} refs  what the checker loads, and its rules that are not moved
 * @param {XmlElement} AVAttributes            the <AVAttributes> node to be checked
 * @param {ClassificationScheme} AudioCodecCS  loaded classification scheme terms
 * @param {ErrorList}  errs                    errors found in validaton
 */
function ValidateAVAttributes(refs: ContentGuideReferences, AVAttributes: XmlElement, AudioCodecCS: ClassificationScheme, errs: ErrorList): void {
	if (!parameterCheck("ValidateAVAttributes", AVAttributes, tva.e_AVAttributes, errs, "AV000")) return

	const isValidAudioMixType = (mixType: string) => [mpeg7.AUDIO_MIX_MONO, mpeg7.AUDIO_MIX_STEREO, mpeg7.AUDIO_MIX_5_1].includes(mixType)

	// Since A177r6, only AudioLanguage@purpose=main is premitted in the Content Guide metadata. Language os accessibility services is signned
	// in explicitly in each service definition
	const profiledAudioPurposeCS = [dvbi.AUDIO_PURPOSE_MAIN]
	// where accessibility audio is also signalled here, at most 2 <AudioAttributes> are expected for a language (AV020)
	const accessibilityAudioInCG = CG_SchemaVersion(AVAttributes.documentNamespace()) < cgVersions.r2
	if (accessibilityAudioInCG) profiledAudioPurposeCS.push(dvbi.AUDIO_PURPOSE_VISUAL_IMPAIRED, dvbi.AUDIO_PURPOSE_HEARING_IMPAIRED, dvbi.AUDIO_PURPOSE_DIALOGUE_ENHANCEMENT)
	const isValidAudioLanguagePurpose = (purpose: string) => profiledAudioPurposeCS.includes(purpose)

	checkTopElementsAndCardinality(
		AVAttributes,
		CG_SchemaVersion(AVAttributes.documentNamespace()) >= cgVersions.r2
			? [
					{ name: tva.e_AudioAttributes, minOccurs: 0, maxOccurs: Infinity },
					{ name: tva.e_VideoAttributes, minOccurs: 0, maxOccurs: Infinity },
					{ name: tva.e_AccessibilityAttributes, minOccurs: 0 },
				]
			: [
					{ name: tva.e_AudioAttributes, minOccurs: 0, maxOccurs: Infinity },
					{ name: tva.e_VideoAttributes, minOccurs: 0, maxOccurs: Infinity },
					{ name: tva.e_CaptioningAttributes, minOccurs: 0, maxOccurs: Infinity },
				],
		tvaEC.AVAttributes,
		false,
		errs,
		"AV001"
	)

	// <AudioAttributes>
	const foundAttributes = new Set<string>(),
		audioCounts: Record<string, XmlElement[]> = {}
	AVAttributes.forEachNamedChildElement(tva.e_AudioAttributes, (AudioAttributes) => {
		checkTopElementsAndCardinality(
			AudioAttributes,
			[
				{ name: tva.e_Coding, minOccurs: 0 },
				{ name: tva.e_MixType, minOccurs: 0 },
				{ name: tva.e_AudioLanguage, minOccurs: 0 },
			],
			tvaEC.AudioAttributes,
			false,
			errs,
			"AV010"
		)

		const Coding = AudioAttributes.getAnyNs(tva.e_Coding)
		let Coding_val = undefined
		if (Coding) {
			checkAttributes(Coding, [tva.a_href], [], tvaEA.Coding, errs, "AV006")

			if (Coding.attrAnyNs(tva.a_href)) {
				Coding_val = Coding.attrAnyNs(tva.a_href)!.value
				if (AudioCodecCS.count() && !AudioCodecCS.isLeaf(Coding_val))
					errs.addError({
						type: WARNING,
						code: "AV007",
						clause: "A177r8 clause 6.10.10, table 56",
						description:
							"The coding format of the audio should be taken from the leaf terms of the AudioCodecCS classification schemes, or from the profile of values of urn:mpeg:mpeg7:cs:AudioCodingFormatCS:2001.",
						message: CStermUsage(Coding_val, `${tva.e_AudioAttributes}.${tva.e_Coding}`, true),
						fragment: Coding,
					})
			}
		}

		const MixType = AudioAttributes.getAnyNs(tva.e_MixType)
		let MixType_href = undefined
		if (MixType) {
			checkAttributes(MixType, [tva.a_href], [], tvaEA.MixType, errs, "AV011")
			MixType_href = MixType.attrAnyNsValueOr(tva.a_href)
			if (MixType_href) {
				if (!isValidAudioMixType(MixType_href))
					errs.addError({
						code: "AV012",
						clause: "A177r8 clause 6.10.10, table 56",
						description: "An item from the AudioPresentationCS vocabulary shall be assigned to the @href attribute of MixType, to indicate mono, stereo or 5.1 audio.",
						message: `${tva.e_AudioAttributes}.${tva.e_MixType} is not valid`,
						fragment: MixType,
					})
			}
		}

		const AudioLanguage = AudioAttributes.getAnyNs(tva.e_AudioLanguage)
		if (AudioLanguage) {
			checkAttributes(AudioLanguage, [tva.a_purpose], [], tvaEA.AudioLanguage, errs, "AV013")
			let validPurpose = false
			const audioLang = AudioLanguage.content
			const AudioLanguage_purpose = AudioLanguage.attrAnyNsValueOr(tva.a_purpose)
			if (AudioLanguage_purpose) {
				if (!(validPurpose = isValidAudioLanguagePurpose(AudioLanguage_purpose)))
					errs.addError({
						code: "AV014",
						message: `${tva.a_purpose.attribute(tva.e_AudioLanguage)} is not valid`,
						fragment: AudioLanguage,
						key: "audio purpose",
						clause: "A177r8 clause 6.11.3, table 67",
						description: `The allowed set of values for ${tva.a_purpose.attribute(tva.e_AudioLanguage)} was reduced wih the introduction of ${tva.e_AccessibilityAttributes.elementize()} in A177r${slVersions.r6}`,
					})
			}

			const validLanguage = checkLanguage(audioLang, AudioLanguage, errs, "AV015", `the ${AudioLanguage.name.elementize()} value`)
			if (validLanguage && validPurpose) {
				if (audioCounts[audioLang.toLowerCase()] === undefined) audioCounts[audioLang.toLowerCase()] = [AudioLanguage]
				else audioCounts[audioLang.toLowerCase()].push(AudioLanguage)

				// each <AudioAttributes> must differ in at least one of Coding, MixType, AudioLanguage and its @purpose
				const combo = `${Coding_val ? Coding_val : "dflt"}!--!${MixType_href ? MixType_href : "dflt"}!--!${audioLang.toLowerCase()}!--!${AudioLanguage_purpose}`
				if (DuplicatedValue(foundAttributes, combo)) {
					const unspecified = "not specified"
					errs.addError({
						code: "AV016",
						clause: "A177r8 clause 6.10.10, table 56",
						message: `${tva.e_AudioAttributes.elementize()} with ${tva.e_Coding} ${Coding_val ? Coding_val.quote() : unspecified}, ${tva.e_MixType} ${MixType_href ? MixType_href.quote() : unspecified} and ${tva.e_AudioLanguage} ${audioLang.quote()} (${tva.a_purpose.attribute()} ${AudioLanguage_purpose!.quote()}) is already specified`,
						fragment: AudioLanguage,
					})
				}
			}
		}
	})
	// since accessibility audio is signalled in <AccessibilityAttributes>, a language can have any number of <AudioAttributes>
	// (e.g. different codings or mixes of the main audio), as long as each is different (AV016)
	if (accessibilityAudioInCG)
		for (const audioLanguage in audioCounts) {
			if (audioCounts[audioLanguage].length > 2)
				errs.addError({
					code: "AV020",
					clause: "A177r8 clause 6.10.10, table 56",
					message: `more than 2 ${tva.e_AudioAttributes.elementize()} elements for language ${audioLanguage.quote()}`,
					multiElementError: audioCounts[audioLanguage],
				})
		}

	// <VideoAttributes>
	AVAttributes.forEachNamedChildElement(tva.e_VideoAttributes, (VideoAttributes) => {
		checkTopElementsAndCardinality(
			VideoAttributes,
			[
				{ name: tva.e_Coding, minOccurs: 0 },
				{ name: tva.e_HorizontalSize, minOccurs: 0 },
				{ name: tva.e_VerticalSize, minOccurs: 0 },
				{ name: tva.e_AspectRatio, minOccurs: 0 },
			],
			tvaEC.VideoAttributes,
			false,
			errs,
			"AV030"
		)
		// the coding format of the video, from the leaf terms of the VideoCodecCS and VisualCodingFormatCS (issue #273)
		const Coding = VideoAttributes.getAnyNs(tva.e_Coding)
		if (Coding) {
			checkAttributes(Coding, [tva.a_href], [], tvaEA.Coding, errs, "AV031")
			const Coding_val = Coding.attrAnyNsValueOr(tva.a_href)
			if (Coding_val && refs.allowedVideoSchemes.count() && !refs.allowedVideoSchemes.isLeaf(Coding_val))
				errs.addError({
					type: WARNING,
					code: "AV032",
					clause: "A177r8 clause 6.10.11, table 57",
					description:
						"The coding format of the video should be taken from the leaf terms of the classification schemes urn:dvb:metadata:cs:VideoCodecCS:2007, :2020, :2021 and :2022, and urn:mpeg:mpeg7:cs:VisualCodingFormatCS:2001.",
					message: CStermUsage(Coding_val, `${tva.e_VideoAttributes}.${tva.e_Coding}`, true),
					fragment: Coding,
				})
		}
	})

	// <CaptioningAttributes>
	const CaptioningAttributes = AVAttributes.getAnyNs(tva.e_CaptioningAttributes)
	if (CaptioningAttributes) {
		checkTopElementsAndCardinality(CaptioningAttributes, [{ name: tva.e_Coding, minOccurs: 0 }], tvaEC.CaptioningAttributes, false, errs, "AV040")

		const Coding = CaptioningAttributes.getAnyNs(tva.e_Coding)
		if (Coding) {
			checkAttributes(Coding, [tva.a_href], [], tvaEA.Coding, errs, "AV041")
			const codingHref = Coding.attrAnyNsValueOr(tva.a_href)
			if (codingHref && ![dvbi.DVB_BITMAP_SUBTITLES, dvbi.DVB_CHARACTER_SUBTITLES, dvbi.EBU_TT_D].includes(codingHref))
				errs.addError({
					code: "AV042",
					clause: "A177r8 clause 6.10.9, table 55",
					description:
						"CaptioningAttributes is a legacy field defined in a former version of the present document and should not be used. Its Coding is one of the DVB subtitle formats (bitmap or character) or EBU-TT-D.",
					message: `${tva.a_href.attribute(`${tva.e_CaptioningAttributes}.${tva.e_Coding}`)} is not valid - should be DVB (bitmap or character) or EBU TT-D`,
					fragment: Coding,
				})
		}
	}

	// <AccessibilityAttributes>
	const AccessibilityAttributes = AVAttributes.getAnyNs(tva.e_AccessibilityAttributes)
	if (AccessibilityAttributes) {
		CheckAccessibilityAttributes(
			AccessibilityAttributes,
			{
				AccessibilityPurposeCS: refs.accessibilityPurposes,
				VideoCodecCS: refs.allowedVideoSchemes,
				AudioCodecCS: refs.allowedAudioSchemes,
				SubtitleCarriageCS: refs.subtitleCarriages,
				SubtitleCodingFormatCS: refs.subtitleCodings,
				SubtitlePurposeTypeCS: refs.subtitlePurposes,
				AudioPresentationCS: refs.audioPresentations,
				KnownLanguages: refs.knownLanguages,
			},
			errs,
			"AV051"
		)
	}
}

/**
 * validate a <RelatedMaterial> element conforms to the Restart Application Linking rules (A177r1 clause 6.5.5)
 *
 * @param {ContentGuideReferences} refs  what the checker loads, and its rules that are not moved
 * @param {XmlElement} RelatedMaterial  the <RelatedMaterial> node to be checked
 * @param {ErrorList}  errs             errors found in validaton
 * @returns {boolean}	true if this RelatedMaterial element contains a restart link (proper HowRelated@href and MediaLocator.MediaUri and MediaLocator.AuxiliaryURI)
 */
function ValidateRestartRelatedMaterial(refs: ContentGuideReferences, RelatedMaterial: XmlElement, errs: ErrorList): boolean {
	if (!parameterCheck("ValidateRestartRelatedMaterial", RelatedMaterial, tva.e_RelatedMaterial, errs, "RR000")) return false

	let isRestart = checkTopElementsAndCardinality(RelatedMaterial, [{ name: tva.e_HowRelated }, { name: tva.e_MediaLocator }], tvaEC.RelatedMaterial, false, errs, "RR001")

	const HowRelated = RelatedMaterial.getAnyNs(tva.e_HowRelated)
	if (HowRelated) {
		checkAttributes(HowRelated, [tva.a_href], [], tvaEA.HowRelated, errs, "RR002")
		const HowRelated_href = HowRelated.attrAnyNsValueOr(tva.a_href)
		if (HowRelated_href) {
			if (!isRestartLink(HowRelated_href)) {
				errs.addError({
					code: "RR003",
					clause: "A177r8 clause 6.5.5.3",
					description: "A Restart link is a RelatedMaterial whose HowRelated@href is the Restart Application Link.",
					message: `invalid ${tva.a_href.attribute(tva.e_HowRelated)} (${HowRelated_href}) for Restart Application Link`,
					fragment: HowRelated,
				})
				isRestart = false
			}
		}
	}

	const MediaLocator = RelatedMaterial.getAnyNs(tva.e_MediaLocator)
	if (MediaLocator)
		if (!checkTopElementsAndCardinality(MediaLocator, [{ name: tva.e_MediaUri }, { name: tva.e_AuxiliaryURI }], tvaEC.MediaLocator, true, errs, "RR006")) isRestart = false

	// the restart XML AIT is a content deep link, and the AuxiliaryURI is its Template XML AIT (A177r8 clause 6.5.5.3). Both
	// are XML AITs, so a @contentType that is omitted (as in A177r8 figure 11) is taken to be application/vnd.dvb.ait+xml
	if (isRestart && MediaLocator) {
		const restartAIT = (element: XmlElement | null, role: string) => {
			if (!element) return
			const contentType = element.attrAnyNsValueOr(tva.a_contentType)
			if (!contentType)
				errs.addError({
					type: WARNING,
					code: "RR004",
					message: `${tva.a_contentType.attribute()} is omitted from ${element.name.elementize()}, ${dvbi.XML_AIT_CONTENT_TYPE} is assumed`,
					fragment: element,
					key: `missing ${tva.a_contentType.attribute()}`,
					clause: "A177r8 clause 6.5.5.3",
					description: "The contentType for the MediaUri and AuxiliaryURI elements should be set to application/vnd.dvb.ait+xml.",
				})
			else if (contentType != dvbi.XML_AIT_CONTENT_TYPE) {
				errs.addError({
					code: "RR005",
					message: `${tva.a_contentType.attribute(element.name)}=${contentType.quote()} is not valid for a restart link, which refers to an XML AIT (${dvbi.XML_AIT_CONTENT_TYPE.quote()})`,
					fragment: element,
					key: keys.k_InvalidValue,
					clause: "A177r8 clause 5.2.4.3, 6.5.5.3",
					description:
						"The MediaUri of a Restart link is the content deep-linked XML AIT of the Restart stream, and its AuxiliaryURI the Restart Template XML AIT. The contentType for the MediaUri and AuxiliaryURI elements should be set to application/vnd.dvb.ait+xml.",
				})
				return
			}
			refs.validateReferencedAit(element, role, errs)
		}
		restartAIT(MediaLocator.getAnyNs(tva.e_MediaUri), AIT_ROLE_DEEPLINK)
		restartAIT(MediaLocator.getAnyNs(tva.e_AuxiliaryURI), AIT_ROLE_TEMPLATE)
	}

	return isRestart
}

/**
 * validate any <InstanceDescription> elements in the <ScheduleEvent>, <BroadcastEvent> and <OnDemandProgram> elements
 *
 * @param {ContentGuideReferences} refs  what the checker loads, and its rules that are not moved
 * @param {string}     VerifyType            the type of verification to perform (OnDemandProgram | ScheduleEvent | BroadcastEvent). A
 *                                           BroadcastEvent has the same children as a ScheduleEvent (A177r8 table 62, issues #123
 *                                           and #186), and may signal restart whether or not it is the current program (#224)
 * @param {XmlElement} InstanceDescription   the <InstanceDescription> node to be checked
 * @param {EventTiming} timing               when the event of this <InstanceDescription> element is: the current program, a future
 *                                           ScheduleEvent or another (#224)
 * @param {ErrorList}  errs                  errors found in validaton
 */
export function ValidateInstanceDescription(refs: ContentGuideReferences, VerifyType: string, InstanceDescription: XmlElement, timing: EventTiming, errs: ErrorList): void {
	if (!parameterCheck("ValidateInstanceDescription", InstanceDescription, tva.e_InstanceDescription, errs, "ID000")) return

	function checkGenre(genre: XmlElement | null, errs: ErrorList, errCode: string) {
		if (!genre) return null
		checkAttributes(genre, [tva.a_href], [tva.a_type], tvaEA.Genre, errs, `${errCode}-1`)
		const GenreType = genre.attrAnyNsValueOr(tva.a_type, tva.DEFAULT_GENRE_TYPE)!
		if (GenreType != tva.GENRE_TYPE_OTHER)
			errs.addError({
				code: `${errCode}-2`,
				clause: "A177r8 clause 6.10.16, table 62",
				description: "The @type attribute of an availability Genre shall carry the value other.",
				message: `${tva.a_type.attribute(`${genre.parent!.name}.${genre.name}`)} must contain ${tva.GENRE_TYPE_OTHER.quote()}`,
				fragment: genre,
			})
		return genre.attrAnyNsValueOr(tva.a_href)
	}

	const isMediaAvailability = (href: string) => [dvbi.MEDIA_AVAILABLE, dvbi.MEDIA_UNAVAILABLE].includes(href)
	const isEPGAvailability = (href: string) => [dvbi.FORWARD_EPG_AVAILABLE, dvbi.FORWARD_EPG_UNAVAILABLE].includes(href)
	const isAvailability = (href: string) => isMediaAvailability(href) || isEPGAvailability(href)

	switch (VerifyType) {
		case tva.e_OnDemandProgram:
			// eslint-disable-next-line no-case-declarations
			const allowedODChildren =
				CG_SchemaVersion(InstanceDescription.documentNamespace()) < cgVersions.r2
					? [
							{ name: tva.e_Genre, minOccurs: 2, maxOccurs: 2 },
							{ name: tva.e_CaptionLanguage, minOccurs: 0 },
							{ name: tva.e_SignLanguage, minOccurs: 0 },
							{ name: tva.e_AVAttributes, minOccurs: 0 },
							{ name: tva.e_OtherIdentifier, minOccurs: 0, maxOccurs: Infinity },
						]
					: [
							{ name: tva.e_Genre, minOccurs: 2, maxOccurs: 2 },
							{ name: tva.e_AVAttributes, minOccurs: 0 },
							{ name: tva.e_OtherIdentifier, minOccurs: 0, maxOccurs: Infinity },
						]
			checkTopElementsAndCardinality(InstanceDescription, allowedODChildren, tvaEC.InstanceDescription, false, errs, "ID001")
			break
		case tva.e_ScheduleEvent:
		case tva.e_BroadcastEvent:
			// eslint-disable-next-line no-case-declarations
			const allowedSEChildren =
				CG_SchemaVersion(InstanceDescription.documentNamespace()) < cgVersions.r2
					? [
							{ name: tva.e_Genre, minOccurs: 0 },
							{ name: tva.e_CaptionLanguage, minOccurs: 0 },
							{ name: tva.e_SignLanguage, minOccurs: 0 },
							{ name: tva.e_AVAttributes, minOccurs: 0 },
							{ name: tva.e_OtherIdentifier, minOccurs: 0, maxOccurs: Infinity },
							{ name: tva.e_RelatedMaterial, minOccurs: 0 },
						]
					: [
							{ name: tva.e_Genre, minOccurs: 0 },
							{ name: tva.e_AVAttributes, minOccurs: 0 },
							{ name: tva.e_OtherIdentifier, minOccurs: 0, maxOccurs: Infinity },
							{ name: tva.e_RelatedMaterial, minOccurs: 0 },
						]
			checkTopElementsAndCardinality(InstanceDescription, allowedSEChildren, tvaEC.InstanceDescription, false, errs, "ID002")
			break
		default:
			errs.addError({
				type: APPLICATION,
				code: "ID003",
				message: `message:ValidateInstanceDescription() called with VerifyType=${VerifyType}`,
			})
	}

	// @serviceInstanceId
	const InstanceDescription_serviceInstanceID = InstanceDescription.attrAnyNs(tva.a_serviceInstanceID)
	if (InstanceDescription_serviceInstanceID && InstanceDescription_serviceInstanceID.value.trim().length == 0)
		errs.addError({
			code: "ID009",
			clause: "A177r8 clause 6.10.16, table 62",
			description:
				"InstanceDescription@serviceInstanceID is the identifier of the service instance that this instance description is associated with. When omitted, the instance description should be applied to all service instances that do not have a corresponding InstanceDescription.",
			message: `${tva.a_serviceInstanceID.attribute()} should not be empty if specified`,
			line: InstanceDescription.line,
			key: "empty ID",
		})

	let restartGenre = null,
		restartRelatedMaterial = null
	// <Genre>
	switch (VerifyType) {
		case tva.e_OnDemandProgram:
			// A177r1 Table 54 - must be 2 elements

			/* eslint-disable no-case-declarations */
			const Genre1 = InstanceDescription.getAnyNs(tva.e_Genre, 1),
				Genre2 = InstanceDescription.getAnyNs(tva.e_Genre, 2)
			const g1href = checkGenre(Genre1, errs, "ID011")
			/* eslint-enable */
			if (g1href && !isAvailability(g1href))
				errs.addError({
					code: "ID012",
					clause: "A177r8 clause 6.10.16, table 62",
					description:
						"The two Genre elements of the InstanceDescription of an OnDemandProgram indicate the availability of the media asset and of the programme in a forwards EPG, from the MediaAvailabilityCS and the FEPGAvailabilityCS.",
					message: `first ${elementize(`${InstanceDescription.name}.${tva.e_Genre}`)} must contain a media or fepg availability indicator`,
					fragment: Genre1!,
				})

			// eslint-disable-next-line no-case-declarations
			const g2href = checkGenre(Genre2, errs, "ID013")
			if (g2href && !isAvailability(g2href))
				errs.addError({
					code: "ID014",
					clause: "A177r8 clause 6.10.16, table 62",
					description:
						"The two Genre elements of the InstanceDescription of an OnDemandProgram indicate the availability of the media asset and of the programme in a forwards EPG, from the MediaAvailabilityCS and the FEPGAvailabilityCS.",
					message: `second ${elementize(`${InstanceDescription.name}.${tva.e_Genre}`)} must contain a media or fepg availability indicator`,
					fragment: Genre2!,
				})

			if (Genre1 && Genre2) {
				if ((isMediaAvailability(g1href!) && isMediaAvailability(g2href!)) || (isEPGAvailability(g1href!) && isEPGAvailability(g2href!))) {
					errs.addError({
						code: "ID015-1",
						clause: "A177r8 clause 6.10.16, table 62",
						description:
							"The two Genre elements of the InstanceDescription of an OnDemandProgram indicate the availability of the media asset and of the programme in a forwards EPG: one from the MediaAvailabilityCS, and one from the FEPGAvailabilityCS.",
						message: `${elementize(`${InstanceDescription.name}.${tva.e_Genre}`)} elements must indicate different availabilities`,
						fragments: [Genre1, Genre2],
					})
				}
			}
			break
		case tva.e_ScheduleEvent:
		case tva.e_BroadcastEvent:
			// eslint-disable-next-line no-case-declarations
			const Genre = InstanceDescription.getAnyNs(tva.e_Genre)
			if (Genre) {
				checkAttributes(Genre, [tva.a_href], [tva.a_type], tvaEA.Genre, errs, "ID016")
				const Genre_href = Genre.attrAnyNsValueOr(tva.a_href),
					Genre_type = Genre.attrAnyNsValueOr(tva.a_type)
				if (Genre_href) {
					if (isRestartAvailability(Genre_href)) {
						restartGenre = Genre
						if (Genre_type && Genre_type != tva.GENRE_TYPE_OTHER)
							errs.addError({
								code: "ID018",
								clause: "A177r8 clause 6.10.16, table 62",
								description: "The @type attribute of an availability Genre shall carry the value other.",
								message: `${tva.a_type.attribute(Genre.name)} must be ${tva.GENRE_TYPE_OTHER.quote()}`,
								fragment: Genre,
							})
					} else
						errs.addError({
							code: "ID017",
							clause: "A177r8 clause 6.10.16, table 62",
							description: "The @href attribute of the Genre element of a ScheduleEvent's InstanceDescription shall indicate the availability of Restart.",
							message: `${elementize(`${InstanceDescription.name}.${tva.e_Genre}`)} must contain a restart link indicator`,
							line: InstanceDescription.line,
						})
				}
			}
			break
	}

	// <CaptionLanguage> and <SignLanguage> are legacy fields of A177r1 (table 62), no longer in A177r8 (table 18, note 3). From
	// TV-Anytime 2024 (A177r6) they are reported as not included in DVB-I (ID001-10), and their values are not checked (#242)
	if (CG_SchemaVersion(InstanceDescription.documentNamespace()) < cgVersions.r2) {
		const LEGACY_LANGUAGE_CLAUSE = "A177r1 clause 6.10.16, table 62"
		// <CaptionLanguage>
		const CaptionLanguage = InstanceDescription.getAnyNs(tva.e_CaptionLanguage)
		if (CaptionLanguage) {
			checkLanguage(CaptionLanguage.content, CaptionLanguage, errs, "ID021", `the ${CaptionLanguage.name.elementize()} value`)
			BooleanValue(CaptionLanguage, tva.a_closed, errs, "ID022", LEGACY_LANGUAGE_CLAUSE)
		}

		// <SignLanguage>
		const SignLanguage = InstanceDescription.getAnyNs(tva.e_SignLanguage)
		if (SignLanguage) {
			checkLanguage(SignLanguage.content, SignLanguage, errs, "ID031", `the ${SignLanguage.name.elementize()} value`)
			FalseValue(SignLanguage, tva.a_closed, errs, "ID032", LEGACY_LANGUAGE_CLAUSE)
			// check value is "sgn" according to ISO 639-2 or a sign language listed in ISO 639-3
			if (SignLanguage.content.toLowerCase() != "sgn" && !refs.knownLanguages.isKnownSignLanguage(SignLanguage.content))
				errs.addError({
					code: "ID033",
					clause: LEGACY_LANGUAGE_CLAUSE,
					description: "The value of SignLanguage shall be set to sgn as defined in ISO 639-2 or the language of the sign language as defined in ISO 639-3.",
					message: `invalid ${tva.e_SignLanguage.elementize()} ${SignLanguage.content.quote()} in ${InstanceDescription.name.elementize()}`,
					fragment: SignLanguage,
				})
		}
	}

	// <AVAttributes>
	const AVAttributes = InstanceDescription.getAnyNs(tva.e_AVAttributes)
	if (AVAttributes) ValidateAVAttributes(refs, AVAttributes, refs.allowedAudioSchemes, errs)

	// <OtherIdentifier>
	// A177r8 clause 6.10.16 - @type is the only attribute used (@organization, @authority and @encoding are profiled out),
	// and its value is restricted according to the element containing the <InstanceDescription>
	// however we should not check the value of @type if @organisation or @authority are present as these would denote that they are defined
	// elsewhere and their exclusion is handled elsewhere
	InstanceDescription.forEachNamedChildElement(tva.e_OtherIdentifier, (OtherIdentifier) => {
		checkAttributes(OtherIdentifier, [tva.a_type], [], tvaEA.OtherIdentifier, errs, "VID052")
		const OtherIdentifier_type = OtherIdentifier.attrAnyNsValueOr(tva.a_type)
		if (OtherIdentifier_type && !(OtherIdentifier.attrAnyNs(mpeg7.a_organization) || OtherIdentifier.attrAnyNs(mpeg7.a_authority))) {
			const allowedTypes: string[] =
				VerifyType == tva.e_ScheduleEvent || VerifyType == tva.e_BroadcastEvent
					? [dvbi.EIT_PROGRAMME_CRID_TYPE, dvbi.EIT_SERIES_CRID_TYPE, "CPSIndex"]
					: VerifyType == tva.e_OnDemandProgram
						? ["CPSIndex"]
						: []
			if (!allowedTypes.includes(OtherIdentifier_type))
				errs.addError({
					code: "ID050",
					message: `${tva.a_type.attribute(tva.e_OtherIdentifier)}=${OtherIdentifier_type.quote()} is not valid for ${VerifyType}.${InstanceDescription.name}${
						allowedTypes.length ? `, permitted values are ${allowedTypes.map((t) => t.quote()).join(", ")}` : ""
					}`,
					fragment: OtherIdentifier,
					clause: "A177r8 clause 6.10.16",
					description: "OtherIdentifier@type gives the kind of identifier: the CRIDs of the programme and of the series carried in the EIT, or the CPS index.",
				})
			if ([dvbi.EIT_PROGRAMME_CRID_TYPE, dvbi.EIT_SERIES_CRID_TYPE].includes(OtherIdentifier_type))
				if (!isCRIDURI(OtherIdentifier.content))
					errs.addError({
						code: "ID051",
						clause: "A177r8 clause 6.10.16, table 62",
						description: "The programme and series identifiers carried in the EIT are CRIDs.",
						message: `${tva.e_OtherIdentifier} must be a CRID for ${tva.a_type.attribute()}=${OtherIdentifier_type.quote()}`,
						fragment: OtherIdentifier,
					})
		}
	})

	// <RelatedMaterial>
	const RelatedMaterial = InstanceDescription.getAnyNs(tva.e_RelatedMaterial)
	if (RelatedMaterial) {
		if (ValidateRestartRelatedMaterial(refs, RelatedMaterial, errs)) restartRelatedMaterial = RelatedMaterial //THIS
	}

	// Genre and RelatedMaterial for restart capability should only be specified for the "current" (ie. 'now') program of a
	// schedule. Table 62 of A177r8 permits them in a BroadcastEvent, which is never the current program (issue #224). For a
	// future ScheduleEvent, clause 6.5.5.3 has the DVB-I client keep the information until the event is current, so it is
	// only a warning there (#224)
	const restartPermitted = timing == "current" || VerifyType == tva.e_BroadcastEvent
	const futureEvent = timing == "future"
	const restartFinding = (code: string, element: string, fragment: XmlElement): ReportedErrorType =>
		futureEvent
			? {
					type: WARNING,
					code,
					message: `restart ${element.elementize()} for a future event is only used once the event is the current ("now") program`,
					fragment,
					clause: "A177r8 clause 6.5.5.3",
					description:
						"For future events, the DVB-I client shall not display the option to restart to the user, but the client should cache the information, ready for when the event becomes current.",
				}
			: {
					code,
					message: `restart ${element.elementize()} is only permitted for the current ("now") program`,
					fragment,
					clause: "A177r8 clause 6.5.5.3",
					description:
						"Restart is offered for a current on-air event. For past events, the DVB-I client shall ignore the restart availability and shall not display the option to restart to the user.",
				}
	if (!restartPermitted && restartGenre) errs.addError(restartFinding("ID061", tva.e_Genre, restartGenre))
	if (!restartPermitted && restartRelatedMaterial) errs.addError(restartFinding("ID062", tva.e_RelatedMaterial, restartRelatedMaterial))

	if ((restartGenre && !restartRelatedMaterial) || (restartRelatedMaterial && !restartGenre))
		errs.addError({
			code: "ID063",
			clause: "A177r8 clause 6.5.5.3",
			description:
				"The Genre of the InstanceDescription indicates the availability of Restart, and the RelatedMaterial gives the Restart link: one is not given without the other.",
			message: `both ${tva.e_Genre.elementize()} and ${tva.e_RelatedMaterial.elementize()} are required together for ${VerifyType}`,
			multiElementError: [restartGenre, restartRelatedMaterial],
		})
}
