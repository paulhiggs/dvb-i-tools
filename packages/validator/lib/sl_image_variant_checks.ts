/**
 * sl_image_variant_checks.ts
 *
 *  DVB-I-tools
 *  Copyright (c) 2021-2026, Paul Higgs
 *  BSD-2-Clause license, see LICENSE.txt file
 *
 * The image variants that the market of a validation requires for the service logos of a service list (A177r8 clause
 * 5.2.8.2.1, issue #153): the service list is requested with each of them, and compared with the list. Issue #328, from
 * sl_check.ts
 */

import type { XmlElement } from "libxml2-wasm"

import { tva } from "dvb-i-common/internal/TVA_definitions.ts"
import { dvbi } from "dvb-i-common/internal/DVB-I_definitions.ts"
import ErrorList, { WARNING } from "./error_list.ts"
import { isDataURI, isHTTPURL } from "dvb-i-common/internal/pattern_checks.ts"
import { SchemaLoad } from "./schema_checks.ts"
import { SL_SchemaVersion } from "./sl_data_versions.ts"
import { validServiceLogo } from "./sl_data_versions.ts"
import { digestsOf, retrieveResource } from "./resource_checks.ts"
import { recordImage, recordInlineImage } from "./image_details.ts"
import { readImageInfo, measurePixels } from "./image_format.ts"
import { currentFetchPolicy, currentMarket, currentRequest, currentValidation, deferRetrieval, deferTask, imageColours, safeFetch } from "./safe_fetch.ts"
import { checkImageVariant, urlImageVariant, withImageVariant, withoutImageVariant } from "./image_variants.ts"
import { checkImagePixels, inlineDataOf } from "./image_checks.ts"
import { reportNoRequest } from "./request_checks.ts"

// initialise string formatting extensions
import {} from "dvb-i-common/internal/string_extensions.ts"

/**
 * the image variants that the market of the validation requires for service logos (parameter imageVariants.required,
 * issue #153 phase 2, #139 DE-3). The service list is also requested with each of them (with the image_variant query
 * parameter of A177r8 clause 5.2.8.2.1), and each service with a service logo in its <Service> must also have one in each
 * variant (MKT014). A variant that cannot be retrieved, or is not a service list, is MKT015. When images are checked, the
 * service logos of each variant are retrieved and checked against it (IMV004, IMV005), and one that cannot be retrieved is
 * MKT016. The variant that the service list itself was requested with is not requested again
 *
 * @param {XmlElement} ServiceList  the root of the service list
 * @param {string}     documentUrl  the URL the service list was retrieved from, if any
 * @param {ErrorList}  errs         the results of the service list
 */
export function checkRequiredImageVariants(ServiceList: XmlElement, documentUrl: string | undefined, errs: ErrorList): void {
	const required = currentMarket(SL_SchemaVersion(ServiceList.documentNamespace())).parameters.imageVariants.required ?? []
	if (required.length == 0) return
	const market = currentRequest().market
	const MARKET = "market"
	// the services of a service list, and the service logos of each in its <Service> (as for serviceLogoRequired)
	const servicesOf = (list: XmlElement) => {
		const services = new Map<string, { service: XmlElement; logos: string[] }>()
		for (const name of [dvbi.e_Service, dvbi.e_TestService])
			list.forEachNamedChildElement(name, (service) => {
				const id = service.getAnyNs(dvbi.e_UniqueIdentifier)?.content.trim()
				if (!id) return
				const logos: string[] = []
				service.forEachNamedChildElement(tva.e_RelatedMaterial, (RelatedMaterial) => {
					const HowRelated = RelatedMaterial.getAnyNs(tva.e_HowRelated)
					if (!HowRelated || !validServiceLogo(HowRelated)) return
					RelatedMaterial.forEachNamedChildElement(tva.e_MediaLocator, (MediaLocator) =>
						MediaLocator.forEachNamedChildElement(tva.e_MediaUri, (MediaUri) => {
							if (MediaUri.content.trim().length > 0) logos.push(MediaUri.content.trim())
						})
					)
				})
				services.set(id, { service, logos })
			})
		return services
	}
	const services = servicesOf(ServiceList)
	const withLogos = [...services.entries()].filter(([, s]) => s.logos.length > 0)
	// there is nothing to compare when no service has a service logo (serviceLogoRequired reports that)
	if (withLogos.length == 0) return
	if (!documentUrl || !isHTTPURL(documentUrl)) {
		// without the URL of the service list, it cannot be requested in the variants (issues #163 and #271)
		reportNoRequest([`the service list in the image variants ${required.map((v) => v.quote()).join(", ")} that the market ${market} requires (MKT014-MKT016)`], errs)
		return
	}
	const imagesChecked = currentFetchPolicy().checkImages && currentRequest().images != "no"
	// the colour checks of the service logos of each variant (issue #179)
	const colours = imagesChecked && imageColours(currentRequest().images)
	const validation = currentValidation()
	const own = urlImageVariant(documentUrl),
		base = withoutImageVariant(documentUrl)
	// the service logos of each service in each variant, to compare the light and dark ones (IMV010)
	const logosByVariant = new Map<string, Map<string, string[]>>()
	if (own) logosByVariant.set(own, new Map(withLogos.map(([id, s]) => [id, s.logos])))

	for (const variant of required.filter((v) => v != own)) {
		const url = withImageVariant(base, variant)
		deferRetrieval(
			() => safeFetch(url),
			async ({ response, error }) => {
				const refused = (reason: string) =>
					errs.addError({
						code: "MKT015",
						message: `the service list requested with the image variant ${variant.quote()} (${url}) ${reason}, but the market ${market} requires the service logos in it`,
						line: ServiceList.line,
						key: MARKET,
					})
				if (!response || !response.ok) return refused(response ? `was answered with ${response.status} ${response.statusText}` : `could not be retrieved: ${error}`)
				using SL = SchemaLoad(response.buffer(), new ErrorList(), "MKT015")
				if (!SL || SL.root.name != dvbi.e_ServiceList) return refused("is not a service list")
				const inVariant = servicesOf(SL.root as XmlElement)
				logosByVariant.set(variant, new Map([...inVariant].map(([id, s]) => [id, s.logos])))
				const checked = new Set<string>()
				for (const [id, { service }] of withLogos) {
					const logos = inVariant.get(id)?.logos ?? []
					if (logos.length == 0)
						errs.addError({
							code: "MKT014",
							message: `service ${id.quote()} has a service logo, but none in the image variant ${variant.quote()}${inVariant.has(id) ? "" : " (the service is not in the service list of that variant)"}, which the market ${market} requires`,
							line: service.line,
							key: MARKET,
						})
					if (!imagesChecked) continue
					// the service logos of the variant, each retrieved once in the validation
					// an inline (data:) logo of the variant needs no retrieval: its header, and with the colour checks its pixels,
					// are checked against the variant (issue #179)
					for (const logo of logos.filter((l) => isDataURI(l) && !checked.has(l))) {
						checked.add(logo)
						const content = inlineDataOf(logo)
						if (!content) continue
						const where = `the inline service logo of service ${id.quote()}`
						const info = readImageInfo(content),
							pixels = colours ? await measurePixels(content) : undefined
						checkImageVariant(info, where, service, errs, variant)
						if (pixels) checkImagePixels(pixels, where, service, errs, variant)
						recordInlineImage(info, pixels, { document: url })
					}
					for (const logo of logos.filter((l) => isHTTPURL(l) && !checked.has(l))) {
						checked.add(logo)
						const outcome = await retrieveResource(logo, validation, false, true, colours)
						recordImage(logo, outcome, { document: url })
						if (!outcome.ok || !outcome.image)
							errs.addError({
								code: "MKT016",
								message: `the service logo ${logo} of service ${id.quote()} in the image variant ${variant.quote()} could not be retrieved: ${outcome.error ?? `${outcome.status} ${outcome.statusText}`}`,
								line: service.line,
								key: MARKET,
							})
						else {
							checkImageVariant(outcome.image, `the service logo ${logo} of service ${id.quote()}`, service, errs, variant)
							if (outcome.pixels) checkImagePixels(outcome.pixels, `the service logo ${logo} of service ${id.quote()}`, service, errs, variant)
						}
					}
				}
			}
		)
	}
	// a service's light and dark logos of the same shape are not the same image (IMV010, issue #179): compared once every
	// variant has been retrieved, by URL, and by the content digest of the retrieved logos
	if (colours)
		deferTask(async () => {
			for (const [light, lights] of logosByVariant) {
				if (!light.endsWith("_colour_light")) continue
				const dark = light.replace(/_colour_light$/, "_colour_dark"),
					darks = logosByVariant.get(dark)
				if (!darks) continue
				for (const [id, { service }] of withLogos) {
					const l = lights.get(id) ?? [],
						d = darks.get(id) ?? []
					if (l.length == 0 || d.length == 0) continue
					// the digest of a logo: retrieved, or of the data of an inline logo
					const digest = async (logo: string) => {
						if (isHTTPURL(logo)) return (await retrieveResource(logo, validation, false, true, true)).digests?.sha256
						const content = isDataURI(logo) ? inlineDataOf(logo) : undefined
						return content ? digestsOf(content).sha256 : undefined
					}
					const lightDigests = new Set((await Promise.all(l.map(digest))).filter((x): x is string => x != undefined))
					let same = l.some((logo) => d.includes(logo))
					for (const logo of d) if (!same && lightDigests.has((await digest(logo)) ?? "")) same = true
					if (same)
						errs.addError({
							type: WARNING,
							code: "IMV010",
							message: `the service logos of service ${id.quote()} in the image variants ${light.quote()} and ${dark.quote()} are the same image, but one is for a dark background and the other for a light one`,
							line: service.line,
							key: MARKET,
							clause: "A177r8 clause 5.2.8.2.1",
							description:
								"The colour_light variant is a light coloured image for use on a dark background, and the colour_dark variant a dark coloured image for use on a light background, so they are different images.",
						})
				}
			}
		})
}
