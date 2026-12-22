# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

Validators for DVB-I XML documents defined in DVB Bluebook A177 (revisions r0 to r8): service lists, content guide (TV-Anytime) fragments, playlists and service list registry (SLR / SLEPR) responses, and the XML AIT documents (ETSI TS 102 809) they refer to. It also includes a Service List Registry server that answers `/query` requests. Everything runs inside one Express web server.

- [all-in-one.ts](all-in-one.ts): the main entry point. It gets its options from `commandLineOptions()` ([lib/command_line.mts](lib/command_line.mts)) and calls `validator()` in [lib/validator.mts](lib/validator.mts), which only puts the parts together:
  - the options are the values coded in [lib/config_file.mts](lib/config_file.mts) (`ALL_IN_ONE_SETTINGS`, `CSR_SETTINGS`), then the repository's file in the program's folder (`all-in-one.json` or `csr.json`), then the deployment's local file beside it (`all-in-one.local.json` or `csr.local.json`, not in git), then the command line (#147, #190). There is no `--config` option. Each setting of a file gives one option (its command line name, or a name such as `user_agent` for a setting with no option), so `loadConfig()` takes the same flat options as before. A new command line option needs a setting in the server's `*_SETTINGS`, in its repository `.json` file and in the README table; a new coded limit is added as a setting, not as a constant. The process-wide values (User-Agent, retrieval timeout, shutdown grace, archive and log folders) are set by `applyFetchPolicy()` through `setSystemSettings()` (`globals.mts`).
  - [lib/config.mts](lib/config.mts): `loadConfig(options)` checks and normalises the options into a frozen `ValidatorConfig`, and throws a `ConfigError` for a bad option (only `validator()` exits). `applyFetchPolicy()` sets the server's fetch policy.
  - [lib/services.mts](lib/services.mts): `createServices(config)` loads the reference data, and builds the checkers and the SLEPR once.
  - [lib/app.mts](lib/app.mts): `createApp(config, services)` builds the Express application:
    - the middleware: first the spam blocker (`SpamBlocker` in [lib/spam_disruptions.mts](lib/spam_disruptions.mts), #198) when it is enabled, which closes the connection of a host that probed one of `spamBlocker.endpoints` (bans shared in the logs folder), then CORS, `helmet()` with the `CONTENT_SECURITY_POLICY` (`'self'` only, and no `upgrade-insecure-requests`), the page stylesheet and script (`PAGE_ASSETS`), the favicon and the request logging. The form's body parsers (`express-fileupload` with the 10 MB limit, and `express.urlencoded()`) are only on the `/check` route. There are no sessions: the form is drawn from a `FormState`, the defaults or the values just submitted
    - a router for each feature in [lib/routes/](lib/routes/): `validate.mts` for `/validate_{sl,cg,pl,slr,ait}[_json]`, `image.mts` for `/validate_image[_json]`, `check.mts` for `/check`, `slepr.mts` for `/query` and `/reload`, and `info.mts` for `/stats` and `/langs`
    - `/robots.txt` ([lib/robots.mts](lib/robots.mts), also for `csr.ts`): a new endpoint that crawlers should not request is added to its `DISALLOWED`, and every new path to `NEVER_SPAM_PATHS` in `spam_disruptions.mts`
    - the 404 for any method
    - the error handler

    It does not listen or exit, so it can be tested in-process on an ephemeral port. `routes/request_handling.mts` holds the shared request readers and `report()`.

    The handlers check the request first, then validate, then send the results. The readers return what they found instead of changing `req`: `getDocument()` gives `{document, parseErr}` and `requestFromQuery()` gives `{options}` or `{parseErr}`. The outcome for the request log (`parseErr`, `diags`, `vary`) goes in `res.locals`, typed in `express-extensions.d.ts`, through `recordOutcome()` or `sendRegistryResponse()`. `SLEPR.processServiceListRequest(query, userAgent)` returns a `RegistryResponse` and does not use Express.
  - [lib/server.mts](lib/server.mts): `startWorkers()` for `--workers`, and `startServer()` for the HTTP/HTTPS listeners and the HTTP-to-HTTPS redirect. On `SIGTERM`/`SIGINT` it sets `app.locals.stopping` (so `/healthz` reports `stopping`), closes the servers, calls `stopAllValidations()` (`safe_fetch.mts`) and exits within `SHUTDOWN_GRACE_MS`. With workers, `restartWorkersOnExit()` passes the signal on and stops restarting them.
  - [lib/request_logging.mts](lib/request_logging.mts): the morgan request log.
- [csr.ts](csr.ts): a standalone SLR server with only the `/query` endpoint. Its options come from `commandLineOptions("csr")`, with `csr.json`.
- [README.md](README.md) documents the command-line options and HTTP endpoints. Update it when you change either of them, and [EXAMPLE_USE.md](EXAMPLE_USE.md) too, which has annotated GET and POST examples of each endpoint (#168): a changed endpoint or option is shown there, and an example whose request or response changes is run again.

## Commands

Node ≥ 26.9 runs the `.ts`/`.mts` sources directly through type stripping. There is no build step.

```sh
npm start                 # node all-in-one.ts (HTTP :3030, HTTPS :3031 if selfsigned.crt/.key exist)
npm run lint              # eslint
npm run format            # prettier --write (format:check is the CI check)
npm run typecheck         # tsc --noEmit
npm test                  # testsuite/test-runner.ts runs all the test files
npm run test-documents    # only the XML document tests (also: test-expressions, test-lookups, test-languages, test-app, test-revisions, test-traversal, test-images, test-signatures, test-query, test-limits)
npm run tests-index       # regenerate testsuite/TESTS.md (-- --missing lists the documents without a description)
npm run coverage -- --a177 "<A177r8 draft>.docx"   # regenerate COVERAGE.md (runs the testsuite; --raised <folder> reuses a run)
```

CI ([.github/workflows](.github/workflows)) runs lint, the formatting check, typecheck and test on every push, so all four must pass.

Running a subset of tests (they use `node:test`):

```sh
node --test-name-pattern="Playists" testsuite/test-documents.ts
node --experimental-test-tag-filter=16 testsuite/test-documents.ts   # tags are the test-NNN directory numbers
```

## Test suite

`testsuite/` is a **git submodule** ([paulhiggs/dvb-i-tools.testsuite](https://github.com/paulhiggs/dvb-i-tools.testsuite)). Clone with `--recurse-submodules`, or run `git submodule update --init`. Each test script of `package.json` first runs [check-testsuite.ts](check-testsuite.ts) with its file, which says how to get the testsuite when the file is missing; a new test script does too. New or changed test documents are committed in the submodule repository.

`TEST_GROUPS` in [testsuite/documents.ts](testsuite/documents.ts) maps each `test-NNN/` directory to a validator. For a CG directory it also gives the request type (e.g. `test-008/` → `NowNext`), for an XML AIT its role, and for a market's directory the market. [testsuite/test-documents.ts](testsuite/test-documents.ts) declares a test of each group, and every `.xml` file in its directories becomes a test. The expected result is taken from one of these:
- a sibling `<name>.expect.json` file with `{fatals, errors, warnings, informationals, suppressed, debugs}` arrays of `{code, count?}`, or
- comments inside the XML: `<!-- dvb-i-tools.expect errors:[{"code":"SL005"}], warnings:[{"code":"X","count":2}] -->`.

`<!-- dvb-i-tools.expect "no errors" -->` is only for a document that gives no findings of any type. A test fails when its document also expects a finding, or has an expectation comment that is neither (`checkExpectationComments()`).

The match is exact. Each expected code must occur `count` times (default 1), and any unexpected code fails the test. A file with no expectation is reported as `todo`. `test-003-net/` is skipped when the network is unavailable.

Each document has a description (#277): a `<!-- dvb-i-tools.description: … -->` comment before its root element, in one or two sentences. It says what the document has or lacks and the rule it tests, with the clause (as its findings cite), or, for a document that is valid on purpose, what it shows is permitted. A document that cannot hold a comment gives it as the `description` of its `.expect.json` file. A new document is written with one. The test gives the description in its output and when it fails. A document without one fails its test. The testsuite is for regression testing of the validator, so a description says what the validator does with the document, as its expectations do, even when that is not what its name says.

The tests are kept up to date with the rules (#109). Every new or changed rule or code comes with at least one invalid document, which expects the code, and one legitimate document, which shows the value accepted. A rule with a limit has a document on each side of it, and a rule that depends on the A177 revision has one at the last revision of the old behaviour and one at the first of the new. COVERAGE.md lists the places that the testsuite does not raise, so a missing test shows there. When an issue is fixed, its record names the documents added.

[testsuite/TESTS.md](testsuite/TESTS.md) is the index of the documents: each test, its validator and directories, and each document with its description and expected findings, and the documents that expect each code. It is generated by `npm run tests-index` ([testsuite/tests-index.ts](testsuite/tests-index.ts)): regenerate it and commit it in the testsuite with any change to its documents or their directories. The test "TESTS.md is up to date" fails when it was not.

The URLs of images, XML AITs and other resources in the test documents are made up, and are not what they test, so a document test does not retrieve them (#123): `testIt()` turns the fetch policy's `retrieveReferencedResources` off around each validation. A content digest (`@integrity`) or signature policy is then checked as an attribute, but not compared with the resource (`contentDigestCheck()` given `undefined`). Only `test-003-net/` retrieves, from the testsuite's own files. Images are not checked (`checkImages` is off) and XML AITs are not validated (`aits` is not set) in the document tests either. Retrieval is tested with local servers instead: `test-app.ts` for the endpoints, `test-traversal.ts` for the traversed documents (limits, repeated references, HTTP errors and servers that do not answer), `test-images.ts` for the properties of an image, `test-signatures.ts` for the signature policies (each form of X-JWS-Signature, and the certificate chains of local HTTPS servers) `test-query.ts` for the query parameters of the validator's own registry (`/query`) and `test-limits.ts` for documents close to the 10 MB limits. The testsuite's README lists every test file.

## Architecture

### Checkers

Each document type has one checker class. The class is constructed once and reused for every request, because its constructor loads all classification schemes and XSD schemas:
- `ServiceListCheck` in [lib/sl_check.mts](lib/sl_check.mts)
- `ContentGuideCheck` in [lib/cg_check.mts](lib/cg_check.mts)
- `PlaylistCheck` in [lib/playlist_check.mts](lib/playlist_check.mts)
- `ServiceListRegistryCheck` in [lib/slr_check.mts](lib/slr_check.mts)
- `XmlAitCheck` in [lib/ait_check.mts](lib/ait_check.mts), with names in `MHP_definitions.mts` (#134). `doValidateXmlAit(text, role, errs, options)` takes the role of the AIT (`linked`, `deeplink` or `template`), as the A177 rules differ for each. Its schemas are in `schemas/ts102809/2009/` and `2026/`, each folder with the imports its `mis_xmlait*.xsd` expects (keep them there, unchanged). The service list checker also gets `PlaylistCheck` as `opts.plcheck`, and validates the playlist a DASH service instance refers to as a traversed document with `validatePlaylist()` (#174). The service list and content guide checkers get it as `opts.aitcheck`, and hand the AITs their documents refer to to `validateReferencedAit()` when the request has `aits`, which validates them like a traversed document

The DVB-HB extensions (DVB BlueBook A179r2 clause 9, #247) are defined in `schemas/dvbhb-extensions_v1.3.xsd`, which the r8 service list and registry schemas (`dvbi_v8.0+hls+hbbtv+dvbhb.xsd`, `dvbi_service_list_discovery_v1.8+hls+dvbhb.xsd`) import. The description of a DVB-HB Local Server in a Service List Entry Points document is checked by `checkHBServiceListEntryPoints()` in [lib/DVB-HB_checks.mts](lib/DVB-HB_checks.mts) (`SR090`), with names in `DVB-HB_definitions.mts`.

An image on its own (`/validate_image` and the Image choice of `/check`, #203) is validated by `ImageValidator` in [lib/image_validator.mts](lib/image_validator.mts) (`doValidateImage(url, errs, options)`, and `doValidateImageFile(content, name, errs, options, url)` for a file uploaded on `/check`). It loads nothing, and uses the rules of [lib/image_checks.mts](lib/image_checks.mts), where the element (`MediaUri`) is `undefined`, so a new image rule is made there and applies to both. `imageOptions()` in `routes/image.mts` checks the values of the endpoint and of the form.

The public entry points are `doValidateServiceList(text, errs, options)`, `doValidateContentGuide(text, type, errs, options)` and the matching methods on the other classes. `ServiceListCheck` holds a `ContentGuideCheck` so that it can validate content guide documents it traverses into.

A validation runs in this order:
1. `SchemaLoad` decodes the document from its bytes in the encoding XML 1.0 clause 4.3.3 gives it (`decodeXmlDocument()` in [lib/document_encoding.mts](lib/document_encoding.mts), #294: the byte order mark, the encoding declaration or UTF-8, with `-3` to `-5` fatal for bytes that do not match), and parses it. The routes, the traversal and the testsuite pass the bytes (`Buffer`) of a document, never a string decoded as UTF-8.
2. The root namespace selects the A177 revision.
3. `SchemaCheck` runs XSD validation against the matching `schemas/*.xsd`.
4. Hand-written semantic rules run for everything XSD can't express.

Rules that depend on the revision compare `SL_SchemaVersion(ns)` (or the CG/SLR equivalent) against `slVersions.rN`. The revisions are objects of two distinct classes in [lib/revisions.mts](lib/revisions.mts) (#125), derived from one base class: `A177Revision` (`slVersions`, from `SL_SchemaVersion()` and `SLR_SchemaVersion()`, up to `r8`) and `TVARevision` (`cgVersions`, from `CG_SchemaVersion()`, up to `r3`). `<`, `<=`, `>`, `>=`, `==` and `!=` work within one class; comparing the two classes, or a revision with a number, does not compile. Revisions are only compared: there is no arithmetic on them, and `known` is used instead of `!`. Each `A177Revision` has `tvAnytime`, the TV-Anytime revision its service list schema imports (#128): a rule on TV-Anytime elements that occur in both service lists and content guides (such as `AccessibilityAttributes`) compares that revision with `cgVersions`, never `CG_SchemaVersion()` of a service list's namespace, which is `unknown`. A new revision is added in its class (and `latest` moved to it), and its tests in `testsuite/test-revisions.ts`. The revision tables live in [lib/sl_data_versions.mts](lib/sl_data_versions.mts) and [lib/slr_data_versions.mts](lib/slr_data_versions.mts). Each table maps a namespace to its XSD file and its status (CURRENT/OLD/ETSI…).

### Markets

A market (#119) is the settings of a market deployment, defined in [markets.json](markets.json) and loaded by [lib/markets.mts](lib/markets.mts) (`LoadMarkets()`, once, from `createServices()` and the SL/SLR checker constructors). The loader checks the file itself (there is no JSON schema): an unknown property, parameter or revision, a bad value or a missing XSD is a `MarketsError`, which stops the start-up. Italy is the market `IT` (#143): A177r7 only, from the UHD Book 2.2. Germany is the market `DE`: it permits r6 and later, with its `-(DE)` schemas for r6 and 7 schedule days for every revision it permits. New Zealand is the market `NZ` (#263): every revision, with the channel numbers (1 to 799) and DVB-T `original_network_id` (0x222A, `MKT017` raised to an error) of the Freeview Specification 2022 v1.5, until Freeview's DVB-I addendum is published.
- A validation is for one market or none: `ValidationRequest.market` (an id), set with `market=` / `X-market` (or the deprecated `variants=` / `X-variants`) by `getMarket()`, and the Market choice of `/check`. An undefined market, or one that the deployment does not offer (`config.allowedMarkets`, the file-only setting `markets.allowed`, #213: not set is every market, `""` or `[]` none; `all-in-one.json` lists every market of `markets.json`, so a new market is added there, and a deployment hides one in its local file), is answered with 400. `chooseMarket(value, config)` (`markets.mts`) decides for both (#209), and `allowedMarkets(config)` gives the markets offered on `/check` and `/markets`: `none` (`NO_MARKET`, a reserved id) is no market, and no value is the deployment's default market (`config.defaultMarket`, the file-only setting `markets.default`, checked with `markets.allowed` by `checkMarkets()` once the markets are loaded). The default is applied only by the routes, so a direct `doValidate…()` without a market has none. A link to a validation always names its market, `none` included.
- Rules read the settings for the document's A177 revision with `currentMarket(revision)` (`safe_fetch.mts`), e.g. `currentMarket(rev).parameters.schedule.daysBefore`. Without a market they are `MARKET_DEFAULTS`, the A177 values. `SL_GetSchema()` / `SLR_GetSchema()` take the market's schema for the revision when it gives one.
- Rules read the settings for the document's A177 revision with `currentMarket(revision)` (`schedule.daysBefore`/`daysAfter`, `lcn.min`/`lcn.max`, `postcode.digits`, `icecast.contentTypes`, `dvbt.originalNetworkIds`). The exception is `userAgent`, which is read for the revision in the User-Agent, as the document's is not known yet.
- A market can change the severity of a code (`severity`, by code or prefix `*`), or turn it `off`. This is applied in one place, `ErrorList.addError()`, with `marketSeverityOf(code)`: it uses the market of the request and the revision of the document whose rules are being checked. Each checker sets that revision with `setDocumentRevision()` once it knows its namespace. A traversed content guide document or XML AIT keeps the revision of the document that refers to it. Fatal, debug and application findings, and the XSD and fatal codes (`NOT_OVERRIDABLE`), are never changed. A changed finding says so at the end of its message, and one turned `off` is not added at all. One that is `suppressed` gets the type `SUPPRESSED` and goes in its own list, `ErrorList.suppressed` (a `SeverityList`): it is shown, but not counted with the errors, warnings or information, and does not change `severity()`.
- The checks a market adds are in [lib/market_checks.mts](lib/market_checks.mts):
  - `refusedRevision()`: a market's `permitted` revisions (`MKT001`). Each checker calls it once it knows its revision, before the XSD validation, and stops when it is refused. `newestPermitted()` gives whether the document is of the newest one, which `SchemaVersionCheck()` then does not report as out of date (#143). `contentGuideRevision()` does the same for a content guide validated on its own.
  - `checkMarketImage()`: the market's `images` sizes (`IMG020`), `maxBytes` (`IMG021`) and `aspect` (`IMG024`). It is called from the image checks, which get the kind of image from `checkValidLogos(…, kind)` and the `kind` of `checkReferencedResource()`'s image argument.
  - `marketRule()`, and the rules that a market enables in `rules`: `checkServiceLogoRequired()` (`MKT002`), `checkDirectTuning()` (`MKT004`), `checkInControlReference()` and `checkInControlAit()` (`MKT006`, `MKT007`), `checkServiceRequirements()` (`MKT008`, `MKT009`, `MKT011`, `MKT012`), `checkDisplayNameRequired()` (`MKT010`), `checkLCNRangeRequired()` (`MKT013`) and `checkTerrestrialBroadcastOnly()` (`MKT018`). The image variants a market requires (`imageVariants.required`, `MKT014`-`MKT016`) are checked by `#checkRequiredImageVariants()` in `sl_check.mts`, which needs the URL of the service list: `SL_Validator_Options.documentUrl`, given by the routes and by `validateServiceList()` for a traversed list. A document without its URL records the request-dependent checks it did not make with `reportNoRequest()` ([lib/request_checks.mts](lib/request_checks.mts), #163) in `ErrorList.checksNotMade`, which the results show and the JSON results give as `checksNotMade`: it describes the validation, so it is not a finding (#271, which replaced `REQ001`), and a content guide request type is compared with the URL by `#checkTypeAgainstURL()` (`REQ002`). With the URL, `#checkAgainstRequest()` compares a content guide response with the parameters of its request (`REQ003`-`REQ009`, #173), and `#requestChecksNotMade()` gives the ones that apply, for `checksNotMade`, without it. `checkIcecastContentType()` (`MKT005`) and `checkOriginalNetworkId()` (`MKT017`) read a parameter. A new rule is added to `MARKET_RULES` and gets its own codes.
  - `checkMarketPostcodes()`: the `postcode.digits` parameter (`MKT003`).
  - `marketSummary()`: the market of the outermost validation, kept in `ErrorList.market` and shown in the results.
- A new parameter is added to `MarketParameters`, `MARKET_DEFAULTS` and `PARAMETER_CHECKS` in `markets.mts`, to the README, and to the rule that reads it. A new XSD or fatal code is added to `NOT_OVERRIDABLE`. Say "market", not "variant".
- What a code means for a market is in the market's `findings` (`markets.json`, #139): a description, and the clause and page of one of its `references`. `ErrorList.addError()` adds it, with `marketFindingOf(code)`, to a finding that has no description of its own. A new `MKT` code that `DE` can report gets one, checked against the profile.
- The `/markets` page (#119, decision 31) is made by `describeMarket()` ([lib/market_description.mts](lib/market_description.mts)) from each market's settings, its `description`, `references` and `notes`, and the one-line explanation of each rule in `MARKET_RULE_DESCRIPTIONS` and of each parameter in `PARAMETER_TEXTS`. A new rule or parameter gets its explanation there. The /check form and the results link to `/markets#<id>`. The markets file is only changed in the repository, by a pull request: it cannot be replaced at run time (decision 30).
- The pages show each market by its flag (#265): `flag` in `markets.json` names an SVG of `icon/flags` (flag-icons, MIT), checked by `parseMarkets()`, and served from memory by [lib/market_images.mts](lib/market_images.mts) as part of `PAGE_ASSETS`. A new market adds its flag there. No market is shown by the DVB-I logo only when a deployment supplies `icon/dvb-i-logo.svg`, which is a DVB trademark and is never committed.
- The testsuite's own markets are in `testsuite/res/markets-test.json` (added with `addMarkets()`), and their documents in `test-016/<market id>/`.

### Error reporting

[lib/error_list.mts](lib/error_list.mts) defines `ErrorList`. Every finding goes through `errs.addError({type, code, message, line?, fragment?, key?, clause?, description?})`. The type defaults to error. The other types are `WARNING`, `INFORMATION`, `FATAL`, `DEBUG` and `APPLICATION`. Codes are short prefixed identifiers (`SL005`, `AR032`, `TRAV001`…). The tests assert on these codes, so renumbering a code breaks the expectations in the test suite. Shared error builders are in [lib/common_errors.mts](lib/common_errors.mts).

A finding about a document cites the specification it checks in `clause` ("A177r8 clause 6.10.7, table 51", "ETSI TS 102 822-3-1 clause 6.3.4", "CTA-5004-B table 1"…), and a finding with no reference yet is listed on #242. [COVERAGE.md](COVERAGE.md) maps the clauses of A177r8, and of the specifications it refers to, to the codes that cite them, and lists the codes that cite nothing and those the testsuite does not raise. It is generated by [tools/coverage/coverage.ts](tools/coverage/coverage.ts) from the A177 draft (which is not in the repository), a scan of the `addError()` calls in `lib/`, and a run of the testsuite with the [collect.mts](tools/coverage/collect.mts) preload. Regenerate it with `npm run coverage` and commit it with any change that adds, removes or renumbers a code, or changes the clause a finding cites. The **Notes** columns are written by hand: keep them when regenerating.

A traversed document's results are kept in a summary list (`ErrorList.summaryOnly()`), which only counts each code (`codeCounts`). A large traversal keeps tens of thousands of these, so their arrays and counts are frozen objects shared by all of them until something is added (#99). Add to an `ErrorList` only through `addError()` and `addNested()`, never by writing to its arrays.

### Network access and traversal

[lib/safe_fetch.mts](lib/safe_fetch.mts) is the only module that may retrieve a URL supplied by a client or found in a validated document. It enforces the fetch policy: http(s) only, an optional private-address block, a 10 MB size limit, a timeout (`fetch.timeoutMs`, and the longer `fetch.imageTimeoutMs` for an image, which `retrieveResource(…, image)` asks for, #192) and a concurrency limit. With the colour checks (`images=colour` / `scaled-colour`, `imageColours()`), `retrieveResource(…, pixels)` also decodes an image with `sharp` ([lib/image_pixels.mts](lib/image_pixels.mts), `measurePixels()`) and keeps only its measures (`ResourceOutcome.pixels`); an inline image is measured in a `deferTask()` (#179). It also enforces the traversal limits: depth, document count, and de-duplication by URL.

A validation opens `using scope = ValidationScope.open()`. While the synchronous rules run, any network work is registered with `deferRetrieval(retrieve, complete)` or `deferTask()`. That work only runs at `scope.finish()`. Retrievals then run ahead concurrently, but the completions run in the order they were registered, so the report order stays deterministic. A nested validation of a traversed document opens a child scope that shares its parent's budget. Do not `await` a fetch directly inside rule code; use `deferRetrieval`.

The User-Agent of every retrieval is made by `requestUserAgent()` from [lib/user_agent.mts](lib/user_agent.mts) (#208): the A177 revision of the request (`ValidationRequest.uaRevision`, from `ua_revision=` or the `/check` form), else the market's, the configuration's or the latest, and the names of `fetch.dvbiUserAgent`, each replaced by the market's `userAgent` parameter. On `/check`, a document that the form's market does not apply to (`hasMarket()`) has the User-Agent of the deployment's default market (`ValidationRequest.uaMarket`). A document retrieved before its validation starts (`getDocument()`, `/check`) passes the options of the validation to `safeFetch()`. Reference data is retrieved with the plain User-Agent (`fetch_options`). The routes put what was sent in `ErrorList.userAgent` with `recordUserAgent()`.

The network calls themselves (`fetch()` in `safeFetch()`, and the work given to `withFetchSlots()`) run outside every validation's asynchronous context (`networkWork()`). Node keeps the context a long-lived handle is created in, such as a pooled keep-alive socket or the DNS resolver, and a validation's context reaches all its results. Make any new network call through these two functions. When the outermost scope is disposed, its budget also lets go of the traversed documents' results and the shared retrievals (#99). A shared retrieval (`retrieveResource()`) keeps only what the checks need, not the content: the one exception is an XML AIT that is also validated (`keepContent`), whose content `validateReferencedAit()` removes once it has validated it (#134).

### Validation request and per-document options

Two kinds of input reach a validator, and they travel differently:
- **Choices for the whole validation** are a `ValidationRequest` (`lib/safe_fetch.mts`):
  - the fields are `traverse`, `maxTraversal`, `images`, `imageDetails`, `aits`, `market`, `uaRevision`, `imageVariant`, `report_schema_version` and `log_prefix`
  - `imageDetails` (#203) keeps the details of each image checked, for the results: always for the `_json` endpoints. A place that retrieves or decodes an image records it with `recordImage()` or `recordInlineImage()` ([lib/image_details.mts](lib/image_details.mts)), and each checker sets `errs.images` from `scope.imageDetails()` where it sets `errs.timing`. Only measures are kept, never content
  - `imageVariant` (#153) is the `image_variant` of the URL of the document (`imageVariantOf()`, which refuses a value that is not in table 8 of A177). It is added to every URL the validator builds for a service list, registry response or content guide request with `withImageVariant()` ([lib/image_variants.mts](lib/image_variants.mts)), and to the next pages of paginated responses with `paginationWithImageVariant()`. A new request for a document goes through it too
  - the outermost validation sets them once, from the options it is given: `ValidationScope.open(options)`
  - every document it traverses into uses the same choices, and ignores the options it is given for them
  - rules read them with `currentRequest()`, never from their `options` parameter
  - only the outermost document (`scope.depth == 0`) is archived with `log_prefix`

  `validator.mts` builds the request in one place for each entry point: `requestFromCheckForm()` for `/check`, and `requestFromQuery()` for the `/validate_*` endpoints. A `POST` takes the same query string as a `GET` (#163): `requestParameter()` reads the query for both, and the `X-` headers are deprecated aliases for a `POST`. Its `url=` (`documentUrlOf()`) is the URL the document in the body was requested with, which is never retrieved, and on `/check` the **Requested from** field (`requestedFrom`) is the same for an uploaded file. A new per-request choice is added to `ValidationRequest`, to these builders, and to the rule that reads it. Nothing needs to be passed on at traversal points.
- **Values that belong to one document** are passed explicitly. These are the content guide endpoints (`CG_Endpoints`: `progInfo_ep`, `grpInfo_ep`, `mEpisodes_ep`), which come from the service list that refers to the document, and the `scheduleWindow` of a timestamp filtered schedule requested during traversal (`CG_ScheduleWindow`), whose events are added to the coverage of its service ([lib/schedule_coverage.mts](lib/schedule_coverage.mts), #122). The coverage is evaluated by a `deferTask()` registered after the service's windows, so it runs once they have all been validated. The third is `nextPage` (`CG_Pagination`): the document is the next page of a paginated More Episodes or Box Set response (A177 clause 6.9), followed by `#traverseNextPage()` in `cg_check.mts`. It is validated at the traversal depth of the page that refers to it (`ValidationScope.traversalDepth`, which is what `maxTraversalDepth` limits; `depth` stays the nesting, and 0 is still the outermost document), so every page is followed, within the number of documents. `doValidateContentGuide()` removes it from the options it passes on, so the documents a page refers to are one level deeper. The fourth is `documentUrl` (`CG_Request`, #162): the URL the document was requested with, given by `validateContentGuide()` and by the routes. For a Box Set Contents response, `doValidateContentGuide()` works out the `format` of the request from it (`boxSetFormat()`, [lib/box_set_format.mts](lib/box_set_format.mts)) as `boxSetFormat`, and does not pass either on. The URLs the validator builds for Box Set Contents, and a URL given to `/validate_cg` or `/check`, get `format=paginated` with `withBoxSetFormat()` when they have none. The fifth is `documentResponse` (`DocumentResponse`, #172): the `Content-Type`, `Expires` and `Cache-Control` of the response a service list, registry response or XML AIT came in, from `getDocument()`, `/check` and `validateServiceList()` (`documentResponseOf()`). Its checks are in [lib/request_checks.mts](lib/request_checks.mts): `checkServiceListResponse()` (`RSP001`), `checkRegistryResponse()` (`RSP003`), and `checkContentGuideResponse()` (`RSP002`), which `validateContentGuide()` makes against the endpoint `@contentType` carried in `CG_Endpoints` (`scheduleInfo_type` and the others). An XML AIT given by URL is checked by the same `#checkResponse()` as a referenced one. A POSTed document has no response. The sixth is `offering` (`ServiceListOfferingValues`, #233): the `ServiceListId`, `ServiceListName` and `ServiceListURI@standardVersion` of the registry offering a service list was traversed from, given by `offeringValues()` to `validateServiceList()`, and compared with the list by `checkAgainstOffering()` ([lib/offering_checks.mts](lib/offering_checks.mts), `SLO001`-`SLO003`).

The URL a document was requested with is also checked for the DVB-I standard version in its path (`checkUrlStandardVersion()`, [lib/standard_version.mts](lib/standard_version.mts), `REQ013`-`REQ016`, #232) and for its length ([lib/url_length.mts](lib/url_length.mts), #237): `URL001` for a URL in a document, and `URL002` for a requested URL, which `nestedTraversal()` reports for every traversed document and `checkOutermostUrlLength()` for the document given. A URL of any length is still requested. With traversal, the MPD of a DASH service instance is retrieved for its `Rating` descriptors only (`retrieveManifestRatings()`, [lib/manifest_ratings.mts](lib/manifest_ratings.mts), #238), which are compared with `Service.ParentalRating` (`SI241`-`SI246`).

Other context is also carried by the scope:
- **Signature policies:** `setSignaturePolicies()` / `signaturePoliciesInEffect()`
- **Retrievals shared within a validation:** `sharedRetrieval()`, `firstReference()`
- **Timing:** `ValidationScope.timing()`, or `validationTiming(handle)` while the validation runs
- **Progress:**
  - `observeValidation(observer, work)` attaches a `ValidationObserver` to the validation that the work starts.
  - The observer is told when the outermost document's own rules have been checked, and when each traversed document is requested, started, finished or skipped (the `traversal*()` calls in `traversal.mts`).
  - Its `cancelled` flag stops the validation.
  - `ProgressReport` in [lib/progress.mts](lib/progress.mts) uses this for the live view of `/check` (`Accept: application/x-ndjson`).
  - A new place that traverses into a document must call `traversalStarted()`, `traversalFinished()` and `traversalSkipped()`, as `validateContentGuide()`, `validateServiceList()` and `validatePlaylist()` do.

The public `doValidate…(text, errs, options)` methods keep their option names (`SL_Validator_Options` and the others are `ValidationOptions`), so the testsuite can call them directly.

### libxml2-wasm

XML is handled by `libxml2-wasm`. [libxml2-wasm-extensions.mts](libxml2-wasm-extensions.mts) and its `.d.ts` add helper methods (`attrAnyNs`, `attrAnyNsValueOr`, `getAnyNs`, `hasChild`, …) to `XmlElement` and `XmlDocument`, and the code uses these throughout. Documents live in WASM memory and must be disposed, so load them with `using` (e.g. `using SL = SchemaLoad(...)`). Call `xmlRegisterFsInputProviders()` before loading XSDs that use `xs:include`.

[lib/string_extensions.mts](lib/string_extensions.mts) adds `String.prototype` helpers such as `.quote()` and `.elementize()`. A module must import it for its side effect before using them.

### Reference data

- Element, attribute and namespace names come from constant objects (`dvbi`, `tva`, `mpeg7`, `dvb`…) in the `*_definitions.mts` files. Use these instead of string literals.
- The allowed child elements and attributes for each element are listed in `dvbiEC`/`dvbiEA` and `tvaEC`/`tvaEA`. `checkTopElementsAndCardinality` and `checkAttributes` check against these lists.
- Classification schemes, ISO countries and IANA languages are loaded from `res/` by default, or from the network with `--urls`. The local paths and remote URLs are both listed in [lib/data_locations.mts](lib/data_locations.mts). The loaders are in `classification_scheme_loaders.mts`.
- The CMCD custom keys registered by the SVTA (`res/CMCD/registry.json`, or the SVTA's repository with `--urls`) are loaded by [lib/CMCD_custom_keys.mts](lib/CMCD_custom_keys.mts) (#218). The SVTA publishes a JSON schema for the registry, but only its `version` and each key's `keyName` and `valueDefinition` are read, and checked by `parseCustomKeysRegistry()` when it is loaded: a registry without a `keys` array is not loaded, a key without these two strings is left out, another major version is reported, and other properties are ignored. `res/CMCD/registry.json` is a copy of the SVTA's file, kept as published.
- `registries/slepr-main.xml` is the master SLEPR document. [lib/slepr.mts](lib/slepr.mts) prunes it to answer `/query`, with the query parsing and matching of [lib/slr_query.mts](lib/slr_query.mts), which `slr_check.mts` also uses to check a registry response against its query (`#checkAgainstQuery()`, `REQ010`-`REQ012`, #173). Change the matching there, so that the two agree.

### UI

[lib/ui.mts](lib/ui.mts) renders every page (the `/check` form, the HTML results, `/stats` and `/langs`). The results are streamed with backpressure. Pages are built with the `html` tagged template from [lib/html.mts](lib/html.mts):
- `html` escapes every interpolated value with `escapeHTML`, unless the value is already `HTML`. Arrays are joined, and `undefined`, `null` and `false` give nothing.
- `text(value)` shows text with `HTMLize()`, which also gives non-breaking hyphens. It is used for codes, messages and the marked-up listing.
- `raw(markup)` is only for markup the validator provides itself (fixed markup and the Message Of The Day, the setting `server.motd`). Never use it for a value from a document or a request.

The pages have no inline scripts, styles or event handlers, as the content security policy refuses them. The stylesheet (`STYLESHEET`) and the one page script (`PAGE_SCRIPT`) are served from memory as `PAGE_ASSETS` (`/ui/validator.css` and `/ui/validator.js`, with `?v=` a hash of the content). Add behaviour to `PAGE_SCRIPT`, which finds its elements by id or class (and `data-` attributes for settings), and add styles to `STYLESHEET`, not `style=` attributes.

Build new markup with `html`, not with plain template strings.

## Conventions

- Prettier formats the code and JSON files of the validator and the testsuite (#217): tabs (width 2), LF line endings, double quotes, no semicolons, spaces inside braces and a print width of 180 (`.prettierrc.cjs`, the same in the testsuite, and `.editorconfig`). Run `npm run format` before committing: CI checks it with `npm run format:check`. The `html` templates are not formatted (`embeddedLanguageFormatting: "off"`), as they are the markup the pages send, and `res/` and `package-lock.json` are left as they are (`.prettierignore`). A comment that ESLint reads (`eslint-disable-next-line`) goes where Prettier keeps it on the line before: inside a parameter list for a parameter, and an ignored error is `catch {` with a comment saying why. The commit that reformatted everything is in `.git-blame-ignore-revs`.
- Imports include the `.mts`/`.ts` extension (`allowImportingTsExtensions`, `module: nodenext`).
- Source files start with the standard header comment: file name, copyright Paul Higgs, BSD-2-Clause.
- Commit messages are short and imperative. PRs are merged with `Merge pull request #N: <summary>`. Each PR bumps the patch version (`npm version patch --no-git-tag-version`), and the bump in `package.json` and `package-lock.json` is part of the change's own commit.

## Issues

Always record as much information as possible in the related GitHub issue. The issues are the project's record of why things are the way they are, which helps future maintenance and learning. Include:
- the problem and how it was investigated, including measurements (timings, memory, report sizes, counts) and the commands or method used to get them
- the decisions taken and the alternatives considered, with the reasons
- the specification clauses that apply (A177 revision and clause)
- what was implemented, the files changed, and any new error codes with their meaning
- how it was tested and what the tests covered, including results on real service lists such as the BMT Germany testbed
- any limitations, follow-up work, or other issues it relates to

Add this as a comment when the work is done, and before a branch with experimental work is deleted. A PR description can summarise the change, but the issue keeps the full detail.
