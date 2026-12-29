/**
 * validate-other-documents.ts
 *
 *  DVB-I-tools
 *  Copyright (c) 2026, Paul Higgs
 *  BSD-2-Clause license, see LICENSE.txt file
 *
 * An example of dvb-i-validator (issue #313): the checkers of the other documents. A content guide response is validated as
 * the response to one type of request (CG_REQUEST_TYPES), an XML AIT in one role (AIT_ROLES), a registry response (a Service
 * List Entry Points document) and an image on its own. Each validates a small document of its own, or a file given.
 *
 *     node validate-other-documents.ts [cg <request type> | ait <role> | registry | image] [file]
 *
 * In dvb-i-tools itself: node --conditions=source examples/validate-other-documents.ts
 */

import { readFileSync } from "node:fs"
import { AIT_ROLES, CG_REQUEST_TYPES, configureFetchPolicy, createValidator, ErrorList } from "dvb-i-validator"

configureFetchPolicy({ retrieveReferencedResources: false })

// a Now/Next response of TV-Anytime 2027 (A177r8) with no schedule, which has findings to show
const CONTENT_GUIDE = `<?xml version="1.0" encoding="UTF-8"?>
<TVAMain xmlns="urn:tva:metadata:2027" xml:lang="en">
	<ProgramDescription/>
</TVAMain>`

// an XML AIT (ETSI TS 102 809) of one HbbTV application, for a service (the role "linked")
const XML_AIT = `<?xml version="1.0" encoding="UTF-8"?>
<mhp:ServiceDiscovery xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xmlns:mhp="urn:dvb:mhp:2026">
	<mhp:ApplicationDiscovery DomainName="example.com">
		<mhp:ApplicationList>
			<mhp:Application>
				<mhp:appName Language="eng">Example application</mhp:appName>
				<mhp:applicationIdentifier><mhp:orgId>123</mhp:orgId><mhp:appId>456</mhp:appId></mhp:applicationIdentifier>
				<mhp:applicationDescriptor>
					<mhp:type><mhp:OtherApp>application/vnd.hbbtv.xhtml+xml</mhp:OtherApp></mhp:type>
					<mhp:controlCode>AUTOSTART</mhp:controlCode>
					<mhp:visibility>VISIBLE_ALL</mhp:visibility>
					<mhp:serviceBound>false</mhp:serviceBound>
					<mhp:priority>1</mhp:priority>
					<mhp:version>01</mhp:version>
					<mhp:mhpVersion><mhp:profile>0</mhp:profile><mhp:versionMajor>1</mhp:versionMajor><mhp:versionMinor>3</mhp:versionMinor><mhp:versionMicro>1</mhp:versionMicro></mhp:mhpVersion>
				</mhp:applicationDescriptor>
				<mhp:applicationTransport xsi:type="mhp:HTTPTransportType"><mhp:URLBase>https://www.example.com/</mhp:URLBase></mhp:applicationTransport>
				<mhp:applicationLocation>app.html</mhp:applicationLocation>
			</mhp:Application>
		</mhp:ApplicationList>
	</mhp:ApplicationDiscovery>
</mhp:ServiceDiscovery>`

// a registry response of A177r8 with one provider and its service list
const REGISTRY = `<?xml version="1.0" encoding="UTF-8"?>
<ServiceListEntryPoints xmlns="urn:dvb:metadata:servicelistdiscovery:2026" xmlns:dvbi-types="urn:dvb:metadata:servicediscovery-types:2026" xml:lang="en">
	<ServiceListRegistryEntity regulatorFlag="false">
		<Name>Example registry</Name>
	</ServiceListRegistryEntity>
	<ProviderOffering>
		<Provider regulatorFlag="false">
			<Name>Example provider</Name>
		</Provider>
		<ServiceListOffering regulatorListFlag="false">
			<dvbi-types:ServiceListName>Example list</dvbi-types:ServiceListName>
			<dvbi-types:ServiceListURI contentType="application/xml" standardVersion="urn:dvb:metadata:dvbi:standardversion:8">
				<dvbi-types:URI>https://example.com/dvb-i/v8/servicelist.xml</dvbi-types:URI>
			</dvbi-types:ServiceListURI>
			<dvbi-types:Delivery>
				<dvbi-types:DASHDelivery required="true"/>
			</dvbi-types:Delivery>
			<dvbi-types:ServiceListId>tag:example.com,2026:list</dvbi-types:ServiceListId>
		</ServiceListOffering>
	</ProviderOffering>
</ServiceListEntryPoints>`

// a PNG of one pixel
const IMAGE = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==", "base64")

const [kind = "all", ...rest] = process.argv.slice(2)
// the checkers needed, created once: a checker validates any number of documents
const { contentGuide, ait, registry, image } = createValidator({ checkers: { contentGuide: true, ait: true, registry: true, image: true } })
// a checker that is not named is not created, so each one is optional in the type that createValidator() returns
if (!contentGuide || !ait || !registry || !image) throw new Error("a checker was not created")
const show = (what: string, errs: ErrorList) => {
	console.log(`${what}: ${errs.countsSummary()}`)
	for (const f of [...errs.fatals, ...errs.errors, ...errs.warnings]) console.log(`  ${f.type} ${f.code}: ${f.message}`)
}
const fileOr = (file: string | undefined, example: string | Buffer): Buffer => (file ? readFileSync(file) : Buffer.from(example))

if (kind == "all" || kind == "cg") {
	// the request that the document answers: Time, NowNext, Window, ProgInfo, MoreEpisodes, bsCategories, bsLists or bsContents
	const [type = "NowNext", file] = kind == "cg" ? rest : []
	if (!CG_REQUEST_TYPES.includes(type)) throw new Error(`the request type is one of ${CG_REQUEST_TYPES.join(", ")}`)
	const errs = new ErrorList()
	await contentGuide.doValidateContentGuide(fileOr(file, CONTENT_GUIDE), type, errs, {})
	show(`content guide (${type})`, errs)
}
if (kind == "all" || kind == "ait") {
	// the role of the XML AIT, as A177 refers to it: linked, deeplink or template
	const [role = "linked", file] = kind == "ait" ? rest : []
	if (!AIT_ROLES.some((r) => r.value == role)) throw new Error(`the role is one of ${AIT_ROLES.map((r) => r.value).join(", ")}`)
	const errs = new ErrorList()
	await ait.doValidateXmlAit(fileOr(file, XML_AIT), role, errs, {})
	show(`XML AIT (${role})`, errs)
}
if (kind == "all" || kind == "registry") {
	const errs = new ErrorList()
	// with traverse: true, the service lists that it offers are retrieved and validated too
	await registry.doValidateServiceListRegistry(fileOr(rest[0], REGISTRY), errs, { traverse: false })
	show("registry response", errs)
}
if (kind == "all" || kind == "image") {
	const errs = new ErrorList()
	// an image file, by its content and its name. doValidateImage() retrieves one from its URL
	await image.doValidateImageFile(rest[0] ? readFileSync(rest[0]) : IMAGE, rest[0] ?? "pixel.png", errs, { imageDetails: true })
	show("image", errs)
	for (const image of errs.images ?? []) console.log(`  ${JSON.stringify(image)}`)
}
