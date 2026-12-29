# dvb-i-validator

Validators for the DVB-I documents of DVB BlueBook A177 (revisions r0 to r8): service lists, content guide (TV-Anytime) fragments, playlists, service list registry responses, the XML AIT documents (ETSI TS 102 809) they refer to, and the images they refer to.

It is part of [dvb-i-tools](https://github.com/paulhiggs/dvb-i-tools), and is published on npm and on GitHub Packages (as `@paulhiggs/dvb-i-validator`) from its folder, [packages/validator](https://github.com/paulhiggs/dvb-i-tools/tree/main/packages/validator) ([#313](https://github.com/paulhiggs/dvb-i-tools/issues/313)). Its changes are in [CHANGELOG.md](https://github.com/paulhiggs/dvb-i-tools/blob/main/packages/validator/CHANGELOG.md). It uses [dvb-i-common](https://www.npmjs.com/package/dvb-i-common), and has the XSD schemas, the classification schemes and the markets (`markets.json`) that the checkers load. It needs Node.js 26.9 or later.

```sh
npm install dvb-i-validator
```

## Use

```ts
import { readFileSync } from "node:fs"
import { configureFetchPolicy, createValidator, ErrorList } from "dvb-i-validator"

configureFetchPolicy({ retrieveReferencedResources: false }) // retrieve nothing that the documents refer to
const validator = createValidator() // loads the reference data, the schemas and the markets, once

const errs = new ErrorList()
await validator.serviceList.doValidateServiceList(readFileSync("servicelist.xml"), errs, { market: "DE", images: "no" })
for (const finding of [...errs.fatals, ...errs.errors, ...errs.warnings]) console.log(finding.type, finding.code, finding.line, finding.message)
console.log(errs.countsSummary()) // F:0 E:2 W:1 I:0 S:0 D:0
```

`createValidator()` loads everything synchronously, so the checkers can be used as soon as it returns. Each checker validates any number of documents, one after another or at the same time. A document is given as its bytes (a `Buffer` or `Uint8Array`), which are decoded in the encoding that XML gives it, not as a string decoded from them.

The example programs of [examples/](https://github.com/paulhiggs/dvb-i-tools/tree/main/examples), which the tests of the repository type check and run against the packed packages, show the whole of the API:
- [validate-service-list.ts](https://github.com/paulhiggs/dvb-i-tools/blob/main/examples/validate-service-list.ts): a service list, for a market or none, with the findings by type and the clause each one checks
- [validate-other-documents.ts](https://github.com/paulhiggs/dvb-i-tools/blob/main/examples/validate-other-documents.ts): a content guide response, an XML AIT, a registry response and an image file
- [reference-data.ts](https://github.com/paulhiggs/dvb-i-tools/blob/main/examples/reference-data.ts): the reference data of dvb-i-common, loaded once and given to `createValidator()` and to a registry

## The checkers

`createValidator(options)` creates the checkers named in `options.checkers` (all of them when it is not given), connected so that a validation traverses into the documents of the others: a service list into its content guides, playlists and XML AITs, and a registry response into its service lists. Each method takes the bytes of the document, an `ErrorList` that it adds its findings to, and the options of the validation:

| Checker | Method | Validates |
| --- | --- | --- |
| `serviceList` | `doValidateServiceList(bytes, errs, options)` | a service list |
| `contentGuide` | `doValidateContentGuide(bytes, requestType, errs, options)` | a content guide response, to one of `CG_REQUEST_TYPES` (`Time`, `NowNext`, `Window`, `ProgInfo`, `MoreEpisodes`, `bsCategories`, `bsLists`, `bsContents`) |
| `playlist` | `doValidatePlaylist(bytes, errs, options)` | a playlist of a DASH service instance |
| `registry` | `doValidateServiceListRegistry(bytes, errs, options)` | a registry response (a Service List Entry Points document) |
| `ait` | `doValidateXmlAit(bytes, role, errs, options)` | an XML AIT, in one of `AIT_ROLES` (`linked`, `deeplink`, `template`) |
| `image` | `doValidateImage(url, errs, options)`, `doValidateImageFile(content, name, errs, options)` | an image on its own |

```ts
const { contentGuide, ait } = createValidator({ checkers: { contentGuide: true, ait: true } })
await contentGuide!.doValidateContentGuide(nowNextBytes, "NowNext", errs, {})
await ait!.doValidateXmlAit(aitBytes, "linked", errs, {})
```

The options of a validation (`ValidationOptions`) are the same for every checker, and apply to the documents it traverses into too:
- `traverse`, `maxTraversal`, `maxTraversalDepth`: validate the documents that it refers to, and how many
- `images`: how referenced images are checked, one of `IMAGE_CHECKING` (`no`, `yes`, `scaled`, `colour`, `scaled-colour`), and `imageDetails` to keep the details of each image in `errs.images`
- `aits`: retrieve and validate the XML AITs that the documents refer to
- `market`: the id of the market the documents are validated for (`definedMarkets()` gives them once `createValidator()` has loaded them: `DE`, `IT`, `NZ`), or none for the A177 baseline
- `uaRevision`, `imageVariant`: the A177 revision in the User-Agent of every retrieval, and the image_variant of each request

## The findings

An `ErrorList` holds the findings of a validation, by type, in `fatals`, `errors`, `warnings`, `informationals`, `suppressed` and `debugs`. Each finding (`ErrorType`) has its `type`, its `code` (such as `SL005`, which identifies the rule: a code is never given another meaning), its `message` and the `line` of the document it is about. The description of a code and the clause of the specification it checks are kept once for each code, in `errorDescriptions`. The other members:
- `numErrors()`, `numWarnings()` and the others, the number of findings of a type, and `severity()`, the most severe
- `countsSummary()` (`F:0 E:2 W:1 I:0 S:0 D:0`) and `compactSummary()` (the codes)
- `market`, `checksNotMade` (the checks of the request that were not made, as the document came without its URL), `images` and `timing`
- `nestedErrors`: the summaries of the documents traversed

The types are the constants `FATAL`, `ERROR`, `WARNING`, `INFORMATION`, `SUPPRESSED`, `DEBUG` and `APPLICATION`.

## Settings of the process

These are set once for the process, not for one validator:
- `configureFetchPolicy(policy)`: what is retrieved (`retrieveReferencedResources`), from where (`allowPrivateAddresses`), its limits (size, time and number) and the User-Agent
- `setProblemReporter(reporter)`: where the problems of loading the reference data are reported (the console by default)
- the markets: those of `markets.json`, loaded by `createValidator()`

## Exports

- `dvb-i-validator`: `createValidator()`, `CHECKERS` and the types of the checkers (`Validator`, `CompleteValidator`, `CreateValidatorOptions`), `ErrorList` and the types of its findings, the constants of the values the checkers are given (`CG_REQUEST_TYPES`, `AIT_ROLES`, `IMAGE_CHECKING`), `definedMarkets()` and `Market`, `configureFetchPolicy()`, `FetchPolicy` and `ValidationOptions`, and `setProblemReporter()`. Each is described in the declarations (`dist/*.d.ts`).
- `dvb-i-validator/internal/*.ts`: the modules of `lib/`, for the server and the testsuite of dvb-i-tools only. They are not an API: a version of this package can change any of them, whatever its semantic version.

In the repository, the packages are run from their TypeScript sources with `node --conditions=source` (the `source` condition of `exports`). What is published is built from them: `dist/` has the JavaScript, the declarations and the source maps (`npm run build`), which a project that installs the package uses without any condition.
