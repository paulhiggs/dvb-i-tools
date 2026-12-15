# Coverage of A177 and related specifications

This document maps the clauses of DVB Bluebook A177r8 (ETSI TS 103 770), and the clauses of other specifications that it refers to, to the findings that the validator reports. It also lists the codes that cite no specification. Use it to find requirements that are not checked yet, and findings that need a reference ([#239](https://github.com/paulhiggs/dvb-i-tools/issues/239), [#242](https://github.com/paulhiggs/dvb-i-tools/issues/242)).

The **Notes** columns are left empty, for the results of a manual investigation.

## How it was made

Generated on 2026-12-15 by `npm run coverage` ([tools/coverage/coverage.ts](tools/coverage/coverage.ts)), from the code of this repository and these specifications:

- **A177r8:** the draft `Draft_TS-103-770-v131_Service-Discovery-and-Programme-Metadata-for-DVB-I_MMMM 2026.docx`. Clause numbers are those of A177r8; a finding that cites an earlier revision is listed under the clause of the same number.
- **ETSI TS 102 822-3-1 (TV-Anytime):** the v1.15.1 draft (TM-I0480r1).
- **ETSI TS 102 796 (HbbTV):** v1.8.1, the HbbTV 2.0.5 draft of 2026-02-25.
- **A179r2 (DVB-HB):** July 2023.
- **CTA-5004:** CMCD version 1.
- **CTA-5004-B:** CMCD version 2.

The findings come from two sources:

- **Run time:** every test file of the testsuite was run with `ErrorList.addError()` wrapped, to record each finding raised: its code, type and clause, and the `addError()` call it came from. This gives the actual codes of the calls that build their code from a prefix, such as `` `${errCode}-21` ``.
- **The code:** every `errs.addError()` call in `lib/`, and the references written in its clause expression (or in the constant that the expression names). A call that the testsuite never reaches is shown with the code as it is written, and listed in [Findings that the testsuite does not raise](#findings-that-the-testsuite-does-not-raise).

The line numbers are those of the code when the document was generated.

Three limits apply:

- A requirement can be checked without being cited. XSD validation and the element tables (`dvbiEC`, `dvbiEA`, `tvaEC`, `tvaEA`) check the structure that the schema and the field tables give, and their findings cite no clause. The **Schema** column marks the clauses that define a schema type or a fields table.
- A finding of a market cites the market's own profile (`markets.json`), not A177. These findings are listed in [Market findings](#market-findings).
- The shall and should counts are of the words in the clause's own text, its tables and notes included, and not of its subclauses.

## Summary

| | Count |
|---|---|
| A177r8 clauses | 473 |
| A177r8 clauses with a shall or should statement | 198 |
| A177r8 clauses that a finding cites | 107 |
| A177r8 clauses with a shall or should statement that no finding cites | 117 |
| Places in the code that report a finding about a document (`addError()` calls) | 549 |
| Of these, places that cite no specification | 128 |
| Of these, places that the testsuite does not reach | 208 |

## A177r8 clauses

**Status** is one of these:

- **Cited:** at least one finding cites the clause.
- **Not cited:** the clause has a shall or should statement, but no finding cites it. It may still be checked by the XSD or the element tables (see **Schema**), or by a finding that cites another clause.
- **No requirement:** the clause has no shall or should statement, or is void.

| Clause | Title | Shall | Should | Tables | Schema | Codes | Status | Notes |
|---|---|---|---|---|---|---|---|---|
| 1 | Scope |  |  |  |  |  | No requirement | |
| 2 | References |  |  |  |  |  | No requirement | |
| 2.1 | Normative references |  |  |  |  |  | No requirement | |
| 2.2 | Informative references |  |  |  |  |  | No requirement | |
| 3 | Definition of terms, symbols and abbreviations |  |  |  |  |  | No requirement | |
| 3.1 | Terms |  |  |  |  |  | No requirement | |
| 3.2 | Symbols |  |  |  |  |  | No requirement | |
| 3.3 | Abbreviations |  |  |  |  |  | No requirement | |
| 4 | Architecture and system considerations |  |  |  |  |  | No requirement | |
| 4.1 | DVB-I components and interfaces |  |  |  |  |  | No requirement | |
| 4.2 | Conceptual model of a DVB-I client |  |  |  |  |  | No requirement | |
| 4.3 | HTTP requests |  |  |  |  |  | No requirement | |
| 4.3.1 | Introduction |  |  |  |  |  | No requirement | |
| 4.3.2 | HTTP request headers |  |  |  |  |  | No requirement | |
| 4.3.2.1 | Cache-Control headers | 7 | 1 |  |  |  | **Not cited** | |
| 4.3.2.2 | If-Modified-Since headers | 5 | 2 |  |  |  | **Not cited** | |
| 4.3.2.3 | If-None-Match headers |  |  |  |  |  | No requirement | |
| 4.3.3 | HTTP response status codes |  |  |  |  |  | No requirement | |
| 4.3.3.1 | Introduction |  |  |  |  |  | No requirement | |
| 4.3.3.2 | 400 (Bad Request), 406 (Not Acceptable) | 1 |  |  |  |  | **Not cited** | |
| 4.3.3.3 | 401 (Authentication Required), 403 (Forbidden) | 3 | 1 |  |  |  | **Not cited** | |
| 4.3.3.4 | 404 (Not Found) | 4 | 2 |  |  |  | **Not cited** | |
| 4.3.3.5 | 500 (System Error), 502 (Bad Gateway), 504 (Gateway Timeout), connection failure | 3 |  |  |  |  | **Not cited** | |
| 4.3.3.6 | 301 (Moved Permanently) or 302 (Moved Temporarily) response followed by 4xx or 5xx response | 2 |  |  |  |  | **Not cited** | |
| 4.3.3.7 | Back-off algorithm | 4 |  |  |  |  | **Not cited** | |
| 4.3.3.8 | HTTP Strict Transport Security header | 1 |  |  |  |  | **Not cited** | |
| 4.3.4 | Customised queries |  |  |  |  |  | No requirement | |
| 4.3.4.1 | Overview | 3 |  |  |  |  | **Not cited** | |
| 4.3.4.2 | Query |  |  |  |  |  | No requirement | |
| 4.3.4.3 | Response and client interpretation |  |  |  |  |  | No requirement | |
| 4.3.4.3.1 | General | 1 |  |  |  |  | **Not cited** | |
| 4.3.4.3.2 | Schema based extensibility |  |  |  |  |  | No requirement | |
| 4.3.4.3.2.1 | Introduction |  |  |  |  |  | No requirement | |
| 4.3.4.3.2.2 | Structure of the xsd document |  |  |  |  |  | No requirement | |
| 4.3.4.3.2.2.1 | Global structure | 1 |  |  |  |  | **Not cited** | |
| 4.3.4.3.2.2.2 | Elements within global, domain or local | 1 |  |  | yes |  | **Not cited** | |
| 4.3.4.3.2.3 | Scoping aspects |  |  |  |  |  | No requirement | |
| 4.3.4.3.2.3.1 | General |  |  |  |  |  | No requirement | |
| 4.3.4.3.2.3.2 | global complexType element |  |  |  |  |  | No requirement | |
| 4.3.4.3.2.3.3 | domain complexType element |  |  |  |  |  | No requirement | |
| 4.3.4.3.2.3.4 | local complexType element |  |  |  |  |  | No requirement | |
| 4.3.4.3.2.4 | Lifetime aspects | 1 |  |  |  |  | **Not cited** | |
| 4.3.4.3.2.5 | Evolution of server capabilities | 3 |  |  | yes |  | **Not cited** | |
| 4.3.4.3.3 | Identifier based extensibility |  | 1 |  |  |  | **Not cited** | |
| 4.3.5 | HTTP response headers |  |  |  |  |  | No requirement | |
| 4.3.5.1 | Signature related headers | 1 | 1 |  |  |  | **Not cited** | |
| 4.4 | Parental access control | 10 | 1 |  |  | `SI241`, `SI242`, `SI243`, `SI244`, `SI246` | Cited | |
| 4.5 | Access Services |  |  |  |  |  | No requirement | |
| 4.5.1 | Introduction | 1 | 4 | 1a, 1b |  |  | **Not cited** | |
| 4.5.2 | Access services provided by the media |  |  |  |  |  | No requirement | |
| 4.5.2.1 | Introduction | 1 | 2 |  |  | `AV051-53a`, `AV051-54a`, `SI112-53a`, `SI112-54a` | Cited | |
| 4.5.2.2 | Sign language | 3 |  |  |  | `${errCode}-${errNum}b` | Cited | |
| 4.5.2.3 | Subtitles | 6 | 3 |  |  | `${errCode}-59`, `AV051-53`, `AV051-54`, `SI112-53`, `SI112-54`, `SI112-56` | Cited | |
| 4.5.2.4 | Audio description | 4 | 1 |  |  |  | **Not cited** | |
| 4.5.2.5 | Dialogue enhancement | 4 | 1 |  |  |  | **Not cited** | |
| 4.5.2.6 | Spoken subtitles | 4 | 1 |  |  |  | **Not cited** | |
| 4.5.3 | Access services implemented by a linked application |  |  |  |  |  | No requirement | |
| 4.5.3.1 | Introduction |  |  |  |  |  | No requirement | |
| 4.5.3.2 | Application information signalling | 1 |  |  |  | `${errCode}-${errNum}a`, `${errCode}-${errNum}b` | Cited | |
| 4.5.3.3 | Magnification UI |  | 1 |  |  |  | **Not cited** | |
| 4.5.3.4 | High contrast UI |  | 1 |  |  |  | **Not cited** | |
| 4.5.3.5 | Screen reader |  | 2 |  |  |  | **Not cited** | |
| 4.5.3.6 | Response to a user action |  | 1 |  |  |  | **Not cited** | |
| 4.5.4 | Examples |  |  |  |  |  | No requirement | |
| 4.5.4.1 | AccessibilityAttributes in a Service List |  |  |  |  |  | No requirement | |
| 4.5.4.2 | AccessibilityAttributes in the Content Guide metadata |  |  |  |  |  | No requirement | |
| 4.6 | Versioning |  |  |  |  |  | No requirement | |
| 4.6.1 | Metadata versioning |  |  |  |  |  | No requirement | |
| 4.6.1.1 | Overview | 4 | 1 | 1c |  | `${errCode}-33`, `REQ013`, `REQ016`, `SL017`, `SLO003` | Cited | |
| 4.6.1.2 | ServiceList URL format and handling | 4 | 3 |  |  | `REQ013`, `REQ014`, `REQ015`, `REQ016` | Cited | |
| 4.6.1.3 | Service List signalling |  |  |  |  | `REQ014` | Cited | |
| 4.6.1.4 | Service List Registry signalling |  | 2 |  |  | `SLO003` | Cited | |
| 4.6.2 | Client versioning | 1 |  |  |  |  | **Not cited** | |
| 4.6.3 | Implementation considerations (informative) |  |  |  |  |  | No requirement | |
| 5 | Service discovery |  |  |  |  |  | No requirement | |
| 5.1 | Concepts |  |  |  |  |  | No requirement | |
| 5.1.1 | Services |  |  |  |  |  | No requirement | |
| 5.1.2 | Service Lists | 3 |  |  |  | `RSP001` | Cited | |
| 5.1.3 | Service List discovery |  |  |  |  |  | No requirement | |
| 5.1.3.1 | Client options for Service List discovery |  |  |  |  |  | No requirement | |
| 5.1.3.2 | Service List Registry | 21 | 1 |  |  | `REQ010`, `REQ011`, `REQ012`, `RSP003` | Cited | |
| 5.1.3.3 | Announcement of a DVB-I Service List in a broadcast channel | 6 | 3 | 1, 2 |  |  | **Not cited** | |
| 5.1.3.4 | Announcement of a Service List by a CICAM | 1 |  |  |  |  | **Not cited** | |
| 5.1.3.5 | Announcement of a Service List hosted by a CICAM | 6 | 2 |  |  |  | **Not cited** | |
| 5.1.3.6 | Announcement of an updated Service List hosted by a CICAM | 2 |  |  |  |  | **Not cited** | |
| 5.1.3.7 | Announcement of an updated Service List HTTP URL by a CICAM | 3 |  |  |  |  | **Not cited** | |
| 5.1.3.8 | Announcement of a Service List hosted by a broadcast carousel | 4 | 3 |  |  |  | **Not cited** | |
| 5.1.3.9 | Announcement of service lists and service list registries via mDNS/DNS-SD |  |  |  |  |  | No requirement | |
| 5.1.3.9.1 | Introduction | 2 |  |  |  |  | **Not cited** | |
| 5.1.3.9.2 | Pointer Record (PTR) | 2 |  |  |  |  | **Not cited** | |
| 5.1.3.9.3 | Text Record (TXT) |  | 2 |  |  |  | **Not cited** | |
| 5.1.3.10 | Removal of an installed service list | 1 | 1 |  |  |  | **Not cited** | |
| 5.1.4 | Relationships | 1 |  |  |  | `SL111` | Cited | |
| 5.1.5 | Subscription packages | 3 |  |  |  | `SI130`, `SI131`, `SL248`, `SL251` | Cited | |
| 5.1.6 | Linked applications | 1 |  |  |  |  | **Not cited** | |
| 5.1.7 | Service List updates | 7 | 2 |  |  |  | **Not cited** | |
| 5.2 | Procedures |  |  |  |  |  | No requirement | |
| 5.2.1 | Service Instance matching | 6 | 5 | 3, 4, 5, 6 |  | `SI184` | Cited | |
| 5.2.2 | Service identifiers | 1 |  |  |  | `SL016`, `SL110`, `SR082-70`, `T001` | Cited | |
| 5.2.3 | Signalling of applications in the Service List |  |  |  |  |  | No requirement | |
| 5.2.3.1 | General | 15 | 6 | 7, 7a |  | `AIT029`, `SA003`, `SA005`, `SA006`, `SA040`, `SA042`, `SA044`, `SA045`, `SI023`, `SI024` | Cited | |
| 5.2.3.2 | Applications and media presentation |  |  |  |  |  | No requirement | |
| 5.2.3.2.1 | Application with media in parallel | 3 |  |  |  |  | **Not cited** | |
| 5.2.3.2.2 | Application controlling media presentation | 2 | 1 |  |  | `SI022` | Cited | |
| 5.2.3.2.3 | Application rendered subtitles |  | 1 |  |  |  | **Not cited** | |
| 5.2.3.2.4 | Application in series with media | 32 | 5 |  |  | `SI027` | Cited | |
| 5.2.3.2.5 | Conversion of data from linked applications | 1 |  |  |  |  | **Not cited** | |
| 5.2.3.3 | Dynamic application signalling in services | 5 | 1 |  |  |  | **Not cited** | |
| 5.2.3.4 | Void |  |  |  |  |  | No requirement | |
| 5.2.3.5 | Example |  |  |  |  |  | No requirement | |
| 5.2.3.6 | Applications associated with the entire Service List |  |  |  |  |  | No requirement | |
| 5.2.3.6.1 | Service List installation applications | 14 | 2 |  |  |  | **Not cited** | |
| 5.2.3.6.2 | Applications for renewal of user agreement | 13 | 1 |  |  |  | **Not cited** | |
| 5.2.3.6.3 | Applications for withdrawal of user agreement or consent | 7 | 2 |  |  |  | **Not cited** | |
| 5.2.3.6.4 | Communication between applications associated with the whole service list | 3 |  |  |  |  | **Not cited** | |
| 5.2.3.7 | Passing information between a web technology based linked application and a DVB-I client | 1 | 1 |  |  |  | **Not cited** | |
| 5.2.3.8 | JSON messages for exchanging information between linked applications and the DVB-I client |  |  |  |  |  | No requirement | |
| 5.2.3.8.1 | Linked Application to DVB-I client messages |  |  |  |  |  | No requirement | |
| 5.2.3.8.1.1 | Introduction | 1 | 1 |  |  |  | **Not cited** | |
| 5.2.3.8.1.2 | PrePlay_Success request |  |  |  |  |  | No requirement | |
| 5.2.3.8.1.3 | PrePlay_Failure request |  |  |  |  |  | No requirement | |
| 5.2.3.8.1.4 | SL_Install_Success request |  |  |  |  |  | No requirement | |
| 5.2.3.8.1.5 | SL_Install_Failure request |  |  |  |  |  | No requirement | |
| 5.2.3.8.1.6 | Renewal_Success request |  |  |  |  |  | No requirement | |
| 5.2.3.8.1.7 | Renewal_Failure request |  |  |  |  |  | No requirement | |
| 5.2.3.8.1.8 | Consent_Withdrawn request |  |  |  |  |  | No requirement | |
| 5.2.3.8.1.9 | Consent_Unchanged request |  |  |  |  |  | No requirement | |
| 5.2.3.8.2 | DVB-I client to linked application messages |  |  |  |  |  | No requirement | |
| 5.2.3.8.2.1 | JSON-RPC response messages | 2 |  | 7b |  |  | **Not cited** | |
| 5.2.3.8.2.2 | JSON-RPC request messages |  |  |  |  |  | No requirement | |
| 5.2.4 | Signalling of applications in the Content Guide |  |  |  |  |  | No requirement | |
| 5.2.4.1 | General | 5 |  |  |  | `${errCode}e`, `AIT010`, `AIT020`, `SL025-10f` | Cited | |
| 5.2.4.2 | Application priority | 11 |  |  |  | `AIT010`, `AIT011`, `AIT012`, `AIT013`, `AIT014`, `AIT024` | Cited | |
| 5.2.4.3 | On Demand deep-linked XML AIT | 9 |  |  |  | `AIT015`, `AIT017`, `AIT019`, `RR005` | Cited | |
| 5.2.4.4 | Template XML AIT |  |  |  |  |  | No requirement | |
| 5.2.4.4.1 | Introduction | 7 |  |  |  | `AIT015` | Cited | |
| 5.2.4.4.2 | On Demand programmes | 2 | 1 |  |  |  | **Not cited** | |
| 5.2.4.4.3 | Restart | 1 |  |  |  |  | **Not cited** | |
| 5.2.4.4.4 | Box sets | 1 |  |  |  |  | **Not cited** | |
| 5.2.4.4.5 | Template XML AIT refreshing | 5 |  |  |  | `AIT021` | Cited | |
| 5.2.4.4.6 | Contextual parameters | 5 |  |  |  | `AIT019` | Cited | |
| 5.2.5 | Signalling of part time services |  |  |  |  |  | No requirement | |
| 5.2.5.1 | General |  |  |  |  |  | No requirement | |
| 5.2.5.2 | Scheduled service hours | 2 |  |  |  |  | **Not cited** | |
| 5.2.5.3 | Service selection outside scheduled service hours |  | 2 |  |  |  | **Not cited** | |
| 5.2.6 | Graphical elements |  |  |  |  | `SL080-3-41-5`, `SL080-3-41-7`, `SL150-22-5`, `SL150-22-7` | Cited | |
| 5.2.6.1 | Service List logos | 2 |  |  |  | `${errCode}-6` | Cited | |
| 5.2.6.2 | Service logos | 4 |  |  |  |  | **Not cited** | |
| 5.2.6.3 | Content Guide source logos | 2 |  |  |  |  | **Not cited** | |
| 5.2.6.4 | Service banners | 2 |  |  |  |  | **Not cited** | |
| 5.2.7 | Description of DVB-I linear services and playlists |  |  |  |  |  | No requirement | |
| 5.2.7.1 | General |  | 1 |  |  |  | **Not cited** | |
| 5.2.7.2 | DVB-I client behaviour |  |  |  |  | `RSP004`, `SI173` | Cited | |
| 5.2.7.3 | Handling at end of playlist or VoD content | 1 | 2 |  |  |  | **Not cited** | |
| 5.2.7.4 | Examples |  |  |  |  |  | No requirement | |
| 5.2.8 | Images |  |  |  |  |  | No requirement | |
| 5.2.8.1 | Introduction |  |  |  |  |  | No requirement | |
| 5.2.8.2 | Image processing requests |  |  |  |  |  | No requirement | |
| 5.2.8.2.1 | Image variants | 6 |  | 8 |  | `IMV001`, `IMV002`, `IMV003`, `IMV004`, `IMV005`, `IMV006`, `IMV007`, `IMV008`, `IMV009`, `IMV010` | Cited | |
| 5.2.8.2.2 | Image resolution | 2 |  |  |  | `IMG010`, `IMG011`, `IMG012`, `IMG013`, `IMG017` | Cited | |
| 5.2.8.3 | Image response | 6 |  |  |  | `IMG004`, `IMG005`, `IMG006` | Cited | |
| 5.2.9 | Extensibility |  |  |  |  |  | No requirement | |
| 5.2.9.1 | Introduction |  |  |  |  |  | No requirement | |
| 5.2.9.2 | Extensibility base |  |  |  |  |  | No requirement | |
| 5.2.10 | Natural language processing | 3 |  |  |  | `${errCode}-3`, `AR041-1`, `AR041-2`, `CG005-1`, `SI010-1`, `SI010-2`, `SL020-1`, `SL020-2`, `SL021-1`, `SL021-2`, `SL070-1-2`, `SL070-2-2` and 5 more | Cited | |
| 5.2.11 | Interpreting service prominence |  | 1 |  |  |  | **Not cited** | |
| 5.2.12 | Instant setup and direct tuning for DVB-S/S2/S2X services |  |  |  |  |  | No requirement | |
| 5.2.12.1 | Introduction |  |  |  |  |  | No requirement | |
| 5.2.12.2 | First time installation: Instant Setup | 1 |  |  |  |  | **Not cited** | |
| 5.2.12.3 | Direct Tuning |  |  |  |  |  | No requirement | |
| 5.2.12.4 | DVBSDeliveryParameters for Instant Setup and Direct Tuning | 2 |  | 8a |  | `SL283-1`, `SL283-2`, `SL283-3` | Cited | |
| 5.2.13 | Service Instance precedence | 22 | 1 |  |  |  | **Not cited** | |
| 5.2.14 | Describing an application in the XML AIT |  |  |  |  |  | No requirement | |
| 5.3 | Service List Entry Points |  |  |  |  |  | No requirement | |
| 5.3.1 | Service List Entry Point schema |  |  |  | yes | `SR003`, `SR005` | Cited | |
| 5.3.2 | ServiceListEntryPoints |  |  | 9 | yes |  | No requirement | |
| 5.3.3 | OrganizationType |  |  | 10 | yes |  | No requirement | |
| 5.3.4 | ProviderOfferingType |  |  | 11 | yes |  | No requirement | |
| 5.3.5 | ServiceListOfferingType | 6 | 6 | 12 | yes | `${errCode}-2`, `${errCode}-6`, `${errCode}-31`, `${errCode}-32`, `${errCode}-34`, `${errCode}-35`, `${errCode}-50`, `SLO001`, `SLO002`, `SLO003`, `SR082-34`, `SR082-70` | Cited | |
| 5.3.6 | DeliveryType |  |  |  |  |  | No requirement | |
| 5.3.6.1 | Overview | 5 |  | 12a, 12b | yes |  | **Not cited** | |
| 5.3.6.2 | AbstractDeliveryType |  | 1 | 12c | yes |  | **Not cited** | |
| 5.3.6.3 | AbstractIPDeliveryType |  |  | 12d | yes |  | No requirement | |
| 5.3.6.4 | NoAdditionalIPParametersType |  |  |  | yes |  | No requirement | |
| 5.3.6.5 | DVBTDeliveryType |  |  | 12e | yes | `SL025-10i`, `SL025-10j`, `SR082-40i`, `SR082-40j` | Cited | |
| 5.3.6.6 | DVBCDeliveryType |  |  | 12f | yes |  | No requirement | |
| 5.3.6.7 | DVBSDeliveryType |  | 1 | 12g | yes |  | **Not cited** | |
| 5.3.6.8 | ApplicationTypeListType | 2 |  | 12h | yes | `SL025-10c`, `SL025-10g` | Cited | |
| 5.3.6.9 | ApplicationType |  |  | 12i | yes | `SL025-10d` | Cited | |
| 5.3.7 | ServiceListURIType |  |  | 12j | yes |  | No requirement | |
| 5.4 | Schema |  |  |  |  |  | No requirement | |
| 5.4.1 | Schema declaration |  |  |  | yes | `PL003`, `SL003` | Cited | |
| 5.4.2 | Entity definitions |  |  | 13 |  |  | No requirement | |
| 5.5 | Service Lists |  |  |  |  |  | No requirement | |
| 5.5.1 | ServiceList | 2 | 4 | 14 | yes | `SI053`, `SL004`, `SL032`, `SL052`, `SL053`, `SL282` | Cited | |
| 5.5.2 | ServiceType | 2 | 5 | 15 | yes | `SL131`, `SL161`, `SL162`, `SL163`, `SL164`, `SL165`, `SL170-21`, `SL170-22`, `SL170-23`, `SL170-24`, `SL170-25`, `SL180` and 3 more | Cited | |
| 5.5.3 | Convenience types |  |  |  |  |  | No requirement | |
| 5.5.3.1 | ServiceIdentifierType |  |  |  | yes |  | No requirement | |
| 5.5.3.2 | SubscriptionPackageType |  |  |  | yes |  | No requirement | |
| 5.5.4 | ServiceInstanceType |  |  | 16, 17 | yes | `${errCode}-33`, `SI011`, `SI012`, `SI020-35`, `SI156`, `SI157a`, `SI157b`, `SI158`, `SI159`, `SI161`, `SI165` | Cited | |
| 5.5.5 | ContentAttributesType |  | 1 | 18 | yes | `SI061`, `SI072`, `SI082`, `SI091`, `SI092`, `SI093` | Cited | |
| 5.5.6 | ContentGuideSourceListType |  |  | 19 | yes |  | No requirement | |
| 5.5.7 | ContentGuideSourceType |  | 5 | 20 | yes | `${errCode}-${suffix}d`, `RSP002`, `SL070-18b`, `SL071`, `SL080-18b` | Cited | |
| 5.5.8 | DVBTripletType |  |  | 21 | yes |  | No requirement | |
| 5.5.9 | ExtendedURIType And ExtendedURIPathType |  |  | 22, 22a | yes |  | No requirement | |
| 5.5.10 | LCNTableEntryType | 1 | 2 | 23 | yes | `SL263`, `SL264`, `SL266`, `SL267` | Cited | |
| 5.5.11 | LCNTableListType |  |  | 24 | yes |  | No requirement | |
| 5.5.12 | LCNTableType | 4 | 2 | 25 | yes | `SL241`, `SL243`, `SL247`, `SL262` | Cited | |
| 5.5.13 | McastType |  |  |  |  |  | No requirement | |
| 5.5.14 | RTSPURLType |  |  |  |  |  | No requirement | |
| 5.5.15 | ServiceAvailabilityType |  |  | 26 | yes | `SI124`, `SI125` | Cited | |
| 5.5.16 | ServiceDaysList |  |  |  | yes |  | No requirement | |
| 5.5.17 | ZuluTimeType |  |  |  | yes |  | No requirement | |
| 5.5.18 | Delivery parameters |  |  |  |  |  | No requirement | |
| 5.5.18.1 | DVBTDeliveryParametersType |  |  | 27 | yes | `SI182` | Cited | |
| 5.5.18.2 | DVBSDeliveryParametersType | 8 |  | 28 | yes | `SI201a`, `SI201b`, `SI202a`, `SI202b`, `SI203a`, `SI203b`, `SI204a`, `SI204b`, `SI204c`, `SI204k`, `SI204l`, `SI204m` and 2 more | Cited | |
| 5.5.18.3 | DVBCDeliveryParametersType |  |  | 29 | yes | `SI191`, `SI193` | Cited | |
| 5.5.18.4 | RTSPDeliveryParametersType |  | 1 | 30 | yes |  | **Not cited** | |
| 5.5.18.5 | MulticastTSDeliveryParametersType |  | 1 | 31 | yes | `${errCode}-1` | Cited | |
| 5.5.18.6 | DASHDeliveryParametersType |  | 1 | 32 | yes | `CD001`, `SI174` | Cited | |
| 5.5.18.7 | SATIPDeliveryParametersType | 1 |  | 33 | yes |  | **Not cited** | |
| 5.5.18.8 | IdentifierBasedDeliveryParametersType |  |  | 33a | yes |  | No requirement | |
| 5.5.19 | FTAContentManagementType |  |  | 34 | yes |  | No requirement | |
| 5.5.20 | ContentProtectionType | 2 |  | 35 | yes | `SI032`, `SI033`, `SI034`, `SI042`, `SI043`, `SI044`, `SI045`, `SI046` | Cited | |
| 5.5.21 | Void |  |  |  |  |  | No requirement | |
| 5.5.22 | Void |  |  | 36 |  |  | No requirement | |
| 5.5.23 | ExtensionBaseType |  | 1 | 37 | yes |  | **Not cited** | |
| 5.5.24 | VideoAttributesType |  | 1 | 37a | yes | `SI084` | Cited | |
| 5.5.25 | SubscriptionPackageListType | 1 |  | 37b | yes | `SL063` | Cited | |
| 5.5.26 | NVODType |  | 1 | 37c | yes | `SL221`, `SL222`, `SL224a`, `SL224b`, `SL225a`, `SL225b`, `SL225c`, `SL227` | Cited | |
| 5.5.27 | Service Prominence |  |  | 37d, 37e | yes | `SL230`, `SL231`, `SL232`, `SL233`, `SL234` | Cited | |
| 5.5.28 | ParentalRatingType | 2 | 1 | 37f | yes | `SI242`, `SL251`, `SL252`, `SL253` | Cited | |
| 5.5.29 | LCNRangeType | 17 | 7 | 37g | yes | `SL265`, `SL268` | Cited | |
| 5.5.30 | CMCDInitialisationType | 7 | 6 | 37h | yes | `${errCode}-12`, `${errCode}b`, `${errCode}c`, `${errCode}d`, `${errCode}f`, `CD002`, `CD011-25a`, `CD011-25c`, `CD011-31`, `CD012-25a`, `CD012-25b-11`, `CD012-27a` and 3 more | Cited | |
| 5.5.31 | InstallationRequirementsType |  |  | 37i, 37j | yes | `SL025-30` | Cited | |
| 5.6 | Service regionalization |  |  |  |  |  | No requirement | |
| 5.6.1 | General |  |  |  |  |  | No requirement | |
| 5.6.2 | RegionList |  |  |  |  |  | No requirement | |
| 5.6.2.1 | General | 35 |  | 38 | yes | `AR011`, `AR012`, `AR013`, `AR020`, `AR021`, `AR031`, `AR032`, `AR033`, `AR034`, `AR051`, `SL132`, `SL242` and 1 more | Cited | |
| 5.6.2.2 | RegionListType XML schema |  |  |  | yes |  | No requirement | |
| 5.6.2.3 | Region List examples |  |  |  |  |  | No requirement | |
| 5.6.3 | Region selection (informative) |  |  |  |  |  | No requirement | |
| 5.6.3.1 | General |  | 1 |  |  |  | **Not cited** | |
| 5.6.3.2 | Server-side region selection |  |  |  |  |  | No requirement | |
| 5.6.3.3 | Client-side region selection |  | 13 |  |  |  | **Not cited** | |
| 5.6.4 | Server-side region selection using client provided information |  |  |  |  |  | No requirement | |
| 5.6.4.1 | General | 3 |  |  |  |  | **Not cited** | |
| 5.6.4.2 | Server-side region selection using postcode information | 1 |  |  |  |  | **Not cited** | |
| 5.6.4.3 | Server-side region selection using reception information |  |  |  |  |  | No requirement | |
| 5.6.4.3.1 | Introduction | 1 |  |  |  |  | **Not cited** | |
| 5.6.4.3.2 | SRS ServiceList multiplex info endpoint | 3 |  |  |  |  | **Not cited** | |
| 5.6.4.4 | Server-side region selection using region identifier | 1 |  |  |  |  | **Not cited** | |
| 5.6.4.5 | SRS response status | 2 | 2 | 38a |  |  | **Not cited** | |
| 5.7 | Play lists |  |  |  |  |  | No requirement | |
| 5.7.1 | Playlist |  |  | 39 | yes | `PL004` | Cited | |
| 6 | Content Guide Metadata |  |  |  |  |  | No requirement | |
| 6.1 | Introduction |  |  |  |  | `SL201`, `SL202` | Cited | |
| 6.2 | Access and query language |  |  |  |  |  | No requirement | |
| 6.2.1 | Introduction |  |  |  |  |  | No requirement | |
| 6.2.2 | URL format | 9 |  |  |  | `URL001`, `URL002` | Cited | |
| 6.2.3 | HTTP request headers |  |  |  |  |  | No requirement | |
| 6.2.4 | HTTP responses |  |  |  |  |  | No requirement | |
| 6.3 | Regionalization |  |  |  |  |  | No requirement | |
| 6.4 | Endpoint queries |  |  |  |  |  | No requirement | |
| 6.4.1 | Introduction |  |  |  |  |  | No requirement | |
| 6.4.2 | ContentGuideSource example |  |  |  |  |  | No requirement | |
| 6.4.3 | Language information |  |  |  |  |  | No requirement | |
| 6.5 | Schedule information requests |  |  |  |  |  | No requirement | |
| 6.5.1 | Introduction | 2 | 1 |  |  |  | **Not cited** | |
| 6.5.2 | Timestamp filtered schedule request |  |  |  |  |  | No requirement | |
| 6.5.2.1 | Introduction | 14 |  |  |  | `REQ003`, `REQ004`, `REQ005`, `REQ006`, `REQ007`, `REQ008`, `REQ009` | Cited | |
| 6.5.2.2 | Request schedule by Service ID | 8 | 1 |  |  | `REQ003`, `REQ004`, `REQ005`, `REQ006`, `REQ007`, `REQ008`, `REQ009` | Cited | |
| 6.5.3 | Now/Next filtered schedule request |  |  |  |  | `REQ003`, `REQ004`, `REQ005`, `REQ006`, `REQ007`, `REQ008`, `REQ009` | Cited | |
| 6.5.3.1 | Introduction | 5 | 1 |  |  |  | **Not cited** | |
| 6.5.3.2 | Polling of Now/Next filtered schedule request end-point |  | 1 |  |  |  | **Not cited** | |
| 6.5.4 | Response |  |  |  |  |  | No requirement | |
| 6.5.4.1 | Introduction | 9 |  |  |  |  | **Not cited** | |
| 6.5.4.2 | Metadata merging for hybrid platforms | 4 | 3 |  |  |  | **Not cited** | |
| 6.5.4.3 | Example schedule responses |  |  |  |  |  | No requirement | |
| 6.5.4.3.1 | Timestamp filtered schedule response |  |  |  |  |  | No requirement | |
| 6.5.4.3.2 | Now/Next filtered schedule response |  |  |  |  |  | No requirement | |
| 6.5.4.3.3 | Now/Next (window) filtered schedule response |  |  |  |  |  | No requirement | |
| 6.5.4.4 | Grouping in a Now/Next filtered schedule response | 8 |  |  |  | `NN001`, `VNN001`, `VNN002`, `VNN101`, `VNN102` | Cited | |
| 6.5.5 | Restart application linking |  |  |  |  |  | No requirement | |
| 6.5.5.1 | Introduction |  |  |  |  |  | No requirement | |
| 6.5.5.2 | Content provider provision of restart functionality (informative) |  |  |  |  |  | No requirement | |
| 6.5.5.3 | Restart signalling | 24 | 5 |  |  | `ID061`, `ID062`, `ID063`, `RR003`, `RR004`, `RR005` | Cited | |
| 6.5.6 | Determining the current on-air event |  | 6 |  |  |  | **Not cited** | |
| 6.6 | Programme information request |  |  |  |  |  | No requirement | |
| 6.6.1 | Introduction |  |  |  |  |  | No requirement | |
| 6.6.2 | Request | 15 |  |  |  | `PLT023`, `PT015`, `REQ003`, `REQ004`, `REQ005`, `REQ006`, `REQ007`, `REQ008`, `REQ009` | Cited | |
| 6.6.3 | Response | 5 |  |  |  |  | **Not cited** | |
| 6.7 | More Episodes request |  |  |  |  |  | No requirement | |
| 6.7.1 | Introduction |  |  |  |  |  | No requirement | |
| 6.7.2 | Request | 11 | 1 |  |  |  | **Not cited** | |
| 6.7.3 | Response | 17 | 1 |  |  | `GI114` | Cited | |
| 6.8 | Group Information (Box Set) request |  |  |  |  |  | No requirement | |
| 6.8.1 | Introduction |  |  |  |  |  | No requirement | |
| 6.8.2 | Box Set Categories |  |  |  |  |  | No requirement | |
| 6.8.2.1 | Introduction |  |  |  |  |  | No requirement | |
| 6.8.2.2 | Request | 5 |  |  |  |  | **Not cited** | |
| 6.8.2.3 | Response | 9 |  |  |  | `GI111`, `GI112`, `GI113` | Cited | |
| 6.8.3 | Box Set Lists |  |  |  |  |  | No requirement | |
| 6.8.3.1 | Introduction |  |  |  |  |  | No requirement | |
| 6.8.3.2 | Request | 11 |  |  |  | `REQ003`, `REQ004`, `REQ005`, `REQ006`, `REQ007`, `REQ008`, `REQ009` | Cited | |
| 6.8.3.3 | Response | 11 |  |  |  | `GI111`, `GI112`, `GI113`, `REQ003`, `REQ004`, `REQ005`, `REQ006`, `REQ007`, `REQ008`, `REQ009` | Cited | |
| 6.8.4 | Box Set Contents |  |  |  |  |  | No requirement | |
| 6.8.4.1 | Introduction |  |  |  |  |  | No requirement | |
| 6.8.4.2 | Request | 12 |  |  |  | `GIC113`, `GIC116`, `GIC117`, `GIC118`, `REQ003`, `REQ004`, `REQ005`, `REQ006`, `REQ007`, `REQ008`, `REQ009` | Cited | |
| 6.8.4.3 | Response | 18 | 1 |  |  | `GIC112`, `GIC113`, `GIC115`, `GIC116`, `GIC117`, `GIC118`, `REQ003`, `REQ004`, `REQ005`, `REQ006`, `REQ007`, `REQ008` and 1 more | Cited | |
| 6.9 | Pagination of results | 17 | 4 | 40 |  | `VP010`, `VP011`, `VP012`, `VP013`, `VP014`, `VP020`, `VP021`, `VP022`, `VP030`, `VP031` | Cited | |
| 6.10 | Metadata profile |  |  |  |  |  | No requirement | |
| 6.10.1 | Schema overview |  |  |  |  |  | No requirement | |
| 6.10.1.1 | Introduction | 3 | 1 |  |  |  | **Not cited** | |
| 6.10.1.2 | Language information |  |  |  |  |  | No requirement | |
| 6.10.2 | Void |  |  |  |  |  | No requirement | |
| 6.10.3 | Table syntax | 1 |  |  |  |  | **Not cited** | |
| 6.10.4 | ProgramInformation element | 5 |  | 41 |  | `PI012`, `PI022`, `PI032`, `PI043`, `PI044`, `PI046` | Cited | |
| 6.10.5 | BasicDescription elements |  |  |  |  | `${errCode}-11`, `${errCode}-12`, `${errCode}-13`, `${errCode}-14`, `${errCode}-16`, `${errCode}-18`, `${errCode}-19`, `${errCode}-21`, `BD011-12`, `BD012-14`, `BD012-16`, `BD012-17` and 10 more | Cited | |
| 6.10.5.1 | Introduction |  |  |  |  |  | No requirement | |
| 6.10.5.2 | ProgramInformation.BasicDescription element [Schedules] | 14 |  | 42 |  | `SL170-12` | Cited | |
| 6.10.5.3 | ProgramInformation.BasicDescription element [Detailed Programme Information] | 19 |  | 43 |  |  | **Not cited** | |
| 6.10.5.4 | ProgramInformation.BasicDescription element [Box Set Contents] | 7 |  | 44 |  |  | **Not cited** | |
| 6.10.5.5 | ProgramInformation.BasicDescription element [More Episodes] | 4 |  | 45 |  |  | **Not cited** | |
| 6.10.5.6 | GroupInformation.BasicDescription element [Box Set List, Box Set Contents] | 21 |  | 46, 46a |  | `MB021`, `MB022`, `MB023`, `MC013`, `MC023`, `TA003`, `TA011` | Cited | |
| 6.10.5.7 | GroupInformation.BasicDescription element [More Episodes] |  |  | 47 |  |  | No requirement | |
| 6.10.5.8 | GroupInformation.BasicDescription element [Box Set Categories] | 11 |  | 48, 49 |  |  | **Not cited** | |
| 6.10.6 | Schedule element | 1 |  | 50 |  | `VS012` | Cited | |
| 6.10.7 | ScheduleEvent element | 5 |  | 51 |  | `${prefix}006`, `${prefix}049`, `${prefix}051`, `BE012`, `BE021`, `SE005`, `SE012`, `SE041`, `SE042`, `SE043`, `T001`, `instanceServiceID == "dflt" ? ${prefix}031 : ${prefix}032` | Cited | |
| 6.10.8 | OnDemandProgram element |  |  |  |  | `${errCode}-1`, `${errCode}-2`, `${errCode}-4`, `OD010`, `OD011`, `OD062` | Cited | |
| 6.10.8.1 | Introduction |  |  |  |  |  | No requirement | |
| 6.10.8.2 | OnDemandProgram element [Schedules, Detailed Programme Information] | 10 |  | 52 |  | `OD070` | Cited | |
| 6.10.8.3 | OnDemandProgram element [More Episodes] | 9 |  | 53 |  |  | **Not cited** | |
| 6.10.8.4 | OnDemandProgram element [Box Set Contents] | 9 |  | 54 |  |  | **Not cited** | |
| 6.10.9 | AVAttributes element | 1 | 1 | 55 |  | `AV042` | Cited | |
| 6.10.10 | AudioAttributes element | 3 | 1 | 56 |  | `AV007`, `AV012`, `AV016`, `AV020`, `SI052`, `SI055` | Cited | |
| 6.10.11 | VideoAttributes element | 6 | 1 | 57 |  |  | **Not cited** | |
| 6.10.12 | Void |  |  | 58 |  |  | No requirement | |
| 6.10.13 | RelatedMaterial element | 5 |  | 59 |  | `${errCode}-2`, `${errCode}-23`, `${errCode}-24`, `RMME001-27`, `RMME001-29`, `RMPSI001-28` | Cited | |
| 6.10.14 | CreditsItem element | 11 |  | 60 |  | `${errCode}-4`, `${errCode}-5`, `${errCode}-6`, `${errCode}-16`, `${errCode}-31`, `${errCode}-51`, `${errCode}-52`, `${errCode}-53`, `${errCode}-54`, `${errCode}-55`, `errCode` | Cited | |
| 6.10.15 | ParentalGuidance element | 9 |  | 61 |  | `${errCode}-3`, `${errCode}-11`, `${errCode}-12`, `${errCode}-21`, `${errCode}-22`, `${errCode}-32`, `BD014-5`, `BD014-23`, `BD014-24`, `BD014-31`, `BD014-50-2`, `BD014-60` and 3 more | Cited | |
| 6.10.16 | InstanceDescription element | 8 | 1 | 62 |  | `${errCode}-2`, `ID009`, `ID012`, `ID014`, `ID015-1`, `ID017`, `ID018`, `ID033`, `ID050`, `ID051` | Cited | |
| 6.10.17 | GroupInformation element |  |  |  |  | `GI011`, `GI014`, `GI022` | Cited | |
| 6.10.17.1 | Introduction |  |  |  |  |  | No requirement | |
| 6.10.17.2 | GroupInformation element [Box Set Categories, Box Set Lists, Box Set Contents] | 14 |  | 63 |  | `GI043`, `GIB013`, `GIB023`, `GIB042`, `GIB045`, `GIB046` | Cited | |
| 6.10.17.3 | GroupInformation element [Now/Next Filtered Schedules] | 5 |  | 64 |  | `GIS011`, `GIS015` | Cited | |
| 6.10.17.4 | GroupInformation element [More Episodes] | 4 |  | 65 |  | `GIM001`, `GIM012`, `GIM013`, `GIM014` | Cited | |
| 6.10.18 | BroadcastEvent element | 8 |  | 65a |  | `${prefix}006`, `${prefix}049`, `${prefix}051`, `BE012`, `BE021`, `SE005`, `SE012`, `SE041`, `SE042`, `SE043`, `T001`, `instanceServiceID == "dflt" ? ${prefix}031 : ${prefix}032` | Cited | |
| 6.11 | Classification terms |  |  |  |  |  | No requirement | |
| 6.11.1 | Introduction |  |  |  |  |  | No requirement | |
| 6.11.2 | Audio mix types |  |  | 66 |  |  | No requirement | |
| 6.11.3 | Audio purpose |  |  | 67 |  | `AV014`, `SI054` | Cited | |
| 6.11.4 | Void |  |  | 68 |  |  | No requirement | |
| 6.11.5 | Content genre |  |  |  |  |  | No requirement | |
| 6.11.6 | Credit role |  |  | 69 |  |  | No requirement | |
| 6.11.7 | Media availability |  |  | 70 |  |  | No requirement | |
| 6.11.8 | Forward EPG availability |  |  | 71 |  |  | No requirement | |
| 6.11.9 | Relationship |  |  | 72 |  |  | No requirement | |
| 6.11.10 | Restart links |  |  | 74 |  |  | No requirement | |
| 6.11.11 | Restart availability |  | 1 | 75 |  |  | **Not cited** | |
| 6.11.12 | Box Sets |  |  | 76 |  |  | No requirement | |
| 6.11.13 | More Episodes available genre |  |  | 77 |  | `SL163` | Cited | |
| 6.11.14 | Audio codecs |  |  | 77b |  |  | No requirement | |
| 6.12 | Media metadata precedence |  | 1 |  |  |  | **Not cited** | |
| 7 | Security |  |  |  |  |  | No requirement | |
| 7.1 | Introduction |  |  |  |  |  | No requirement | |
| 7.2 | Risks and mitigations (informative) |  |  |  |  |  | No requirement | |
| 7.2.1 | Ensuring users get the expected (correct) service |  |  |  |  |  | No requirement | |
| 7.2.1.1 | One Service List Provider impersonating another |  |  |  |  |  | No requirement | |
| 7.2.1.2 | One Service impersonating another - social engineering |  |  |  |  |  | No requirement | |
| 7.2.1.3 | One Service impersonating another - hybrid |  |  |  |  |  | No requirement | |
| 7.2.1.4 | Compromising Service List Registry Servers or Service List Servers |  |  |  |  |  | No requirement | |
| 7.2.1.5 | Man in the middle attack on Service List Provider - broadcast |  |  |  |  |  | No requirement | |
| 7.2.2 | Ensuring content is only Available to users allowed to consume it |  |  |  |  |  | No requirement | |
| 7.2.3 | Leakage of content |  |  |  |  |  | No requirement | |
| 7.2.4 | Protecting user identification information |  |  |  |  |  | No requirement | |
| 7.3 | Use of HTTP over TLS | 3 | 1 |  |  |  | **Not cited** | |
| 7.4 | Use of DNS features |  |  |  |  |  | No requirement | |
| 7.4.1 | DNSSEC |  | 1 |  |  |  | **Not cited** | |
| 7.4.2 | DNS round robin |  | 3 |  |  |  | **Not cited** | |
| 7.5 | Content Digest |  |  |  |  |  | No requirement | |
| 7.5.1 | General |  |  |  |  | `${errCode}${isDataURI(element.content) ? "i" : "u"}`, `RMPSI001-25c`, `SA015d`, `SI025d`, `SL040-10-6c`, `SL040-10-6d` | Cited | |
| 7.5.2 | Digest values |  |  |  |  | `${errCode}e`, `RMPSI001-25a` | Cited | |
| 7.5.3 | Considerations |  | 2 |  |  | `RMPSI001-25h` | Cited | |
| 7.6 | Signature policies |  |  |  |  |  | No requirement | |
| 7.6.1 | Introduction |  |  |  |  |  | No requirement | |
| 7.6.2 | Components of a Signature Policy |  |  |  |  |  | No requirement | |
| 7.6.2.1 | Introduction |  |  |  |  | `JWS001`, `JWS003`, `JWS005`, `JWS007` | Cited | |
| 7.6.2.2 | Signature Policy syntax |  |  |  | yes |  | No requirement | |
| 7.6.2.3 | Signature Policy semantics | 3 |  | 77c, 77d |  | `${errCode}-02`, `JWS001`, `JWS003`, `JWS005`, `JWS007`, `SL060-01`, `TLS001`, `TLS002`, `TLS003`, `TLS004` | Cited | |
| 7.6.2.4 | Constraints |  |  |  |  |  | No requirement | |
| 7.6.2.5 | Reporting | 8 |  |  |  |  | **Not cited** | |
| 7.7 | Authentication of DVB-I documents and data |  |  |  |  |  | No requirement | |
| 7.7.1 | Signature methods |  |  |  |  |  | No requirement | |
| 7.7.1.1 | Introduction |  |  |  |  |  | No requirement | |
| 7.7.1.2 | Detached JWS | 1 |  |  |  | `JWS001`, `JWS003`, `JWS005`, `JWS007` | Cited | |
| 7.7.2 | Signature algorithms |  |  |  |  |  | No requirement | |
| 7.8 | Certificates |  |  |  |  |  | No requirement | |
| 7.8.1 | Introduction |  |  |  |  |  | No requirement | |
| 7.8.2 | Recommendations |  | 1 |  |  |  | **Not cited** | |
| 8 | Interoperability Points |  |  |  |  |  | No requirement | |
| 8.1 | Introduction | 1 |  |  |  |  | **Not cited** | |
| 8.2 | Interoperability Point - IP0 |  | 1 |  |  |  | **Not cited** | |
| 8.3 | Interoperability Point - IP1 |  |  |  |  |  | No requirement | |
| 8.4 | Interoperability Point - IP2 |  |  |  |  |  | No requirement | |
| 8.5 | Service features |  |  |  |  |  | No requirement | |
| 8.5.1 | Introduction |  | 1 |  |  |  | **Not cited** | |
| 8.5.2 | Service Delivery | 3 | 1 | 78 |  |  | **Not cited** | |
| 8.5.3 | Service Discovery |  |  |  |  |  | No requirement | |
| 8.5.3.1 | Service List discovery during installation phase | 1 |  | 79 |  |  | **Not cited** | |
| 8.5.3.2 | Support of service discovery metadata | 3 |  | 80, 81, 82, 83, 83a, 84, 85, 86, 86a, 87, 88, 89, 90, 91, 92, 93, 94, 95, 96, 97, 98, 99, 100, 101, 102, 103, 104, 105, 105a, 105b, 105c, 105d, 105e, 105f, 105g | yes |  | **Not cited** | |
| 8.5.4 | Other Service Characteristics |  |  |  |  |  | No requirement | |
| 8.5.4.1 | Automatic update | 2 | 1 |  |  |  | **Not cited** | |
| 8.5.4.2 | CMCD |  | 1 |  |  |  | **Not cited** | |
| 8.6 | Content Guide Features | 1 |  |  |  |  | **Not cited** | |
| 9 | Carriage |  |  |  |  |  | No requirement | |
| 9.1 | Introduction |  |  |  |  |  | No requirement | |
| 9.2 | Carriage in DVB-SI |  |  |  |  |  | No requirement | |
| 9.3 | Carriage in MBMS system |  |  |  |  |  | No requirement | |
| 9.3.1 | Service class signalling | 2 |  | 106 |  |  | **Not cited** | |
| 9.3.2 | MBMS client behaviour | 1 |  |  |  |  | **Not cited** | |
| 9.3.3 | DVB-I client behaviour | 6 |  |  |  |  | **Not cited** | |
| Annex A | Schemas (normative) |  |  |  |  |  | No requirement | |
| A.1 | DVB-I Service discovery schema |  |  |  | yes |  | No requirement | |
| A.2 | DVB-I Service List discovery schema |  |  |  | yes |  | No requirement | |
| A.3 | DVB-I Data types schema |  |  |  | yes |  | No requirement | |
| A.4 | XML AIT extension schema |  |  |  |  |  | No requirement | |
| Annex B | Electronic attachments (normative) |  |  |  |  |  | No requirement | |
| Annex C | Examples (informative) |  |  |  |  |  | No requirement | |
| C.1 | Regional inserts |  |  |  |  |  | No requirement | |
| C.2 | SAT>IP |  |  |  |  |  | No requirement | |
| C.3 | Content Guide Source |  |  |  |  |  | No requirement | |
| C.4 | Responses to queries to a Service List Registry for Service List Discovery |  |  |  |  |  | No requirement | |
| Annex D | Classification schemes (normative) |  |  |  |  |  | No requirement | |
| D.1 | HowRelatedCS |  |  |  |  |  | No requirement | |
| D.2 | LinkedApplicationCS |  |  |  |  |  | No requirement | |
| D.3 | RecordingInfoCS |  |  |  |  |  | No requirement | |
| D.4 | ServiceTypeCS |  | 3 | D.1 |  |  | **Not cited** | |
| D.5 | ContentSubject |  |  |  |  |  | No requirement | |
| D.6 | ColorimetryCS |  |  |  |  |  | No requirement | |
| D.7 | DeviceTypeCS |  |  |  |  | `SA041` | Cited | |
| Annex E | Implementation considerations (normative) |  |  |  |  |  | No requirement | |
| E.1 | Interface between DVB-I client and DVB-DASH player |  |  |  |  |  | No requirement | |
| E.2 | Handling multiple Service Lists |  |  |  |  |  | No requirement | |
| Annex F | A typical Service installation (informative) |  |  |  |  |  | No requirement | |
| Annex G | Signalling of Services delivered with HLS (informative) |  |  |  |  |  | No requirement | |
| G.1 | Introduction |  |  |  |  |  | No requirement | |
| G.2 | Service Instance |  |  |  |  |  | No requirement | |
| G.2.1 | Use of linked applications |  |  |  |  |  | No requirement | |
| G.2.2 | Use of OtherDeliveryParameters |  |  |  | yes | `SL211-3` | Cited | |
| G.2.3 | Use of IdentifierBasedDeliveryParameters |  |  |  |  |  | No requirement | |
| G.3 | On Demand programmes |  |  |  |  |  | No requirement | |
| G.4 | Common media segments |  |  |  |  |  | No requirement | |
| G.5 | Examples |  |  |  |  |  | No requirement | |
| Annex H | List of Uniform Resource Names (URN) (normative) |  |  | H.1, H.2 |  |  | No requirement | |
| Annex I | Exchange of information between a DVB-I client and linked applications (normative) |  |  |  |  |  | No requirement | |
| I.1 | Introduction |  |  |  |  |  | No requirement | |
| I.2 | WebSocket server and JSON-RPC implementation | 7 |  |  |  |  | **Not cited** | |
| I.3 | Exchange of information about media component selection | 2 |  |  |  |  | **Not cited** | |
| I.4 | Exchange of information about default accessibility preferences | 4 | 1 |  |  |  | **Not cited** | |
| Annex J | Examples of customised queries (informative) |  |  |  |  |  | No requirement | |
| J.1 | Schema based extensibility |  |  |  |  |  | No requirement | |
| J.1.1 | Operator choice and region, service list operator operated by a third party |  |  |  | yes |  | No requirement | |
| J.1.2 | UUID for customised Service List |  |  |  | yes |  | No requirement | |
| J.1.3 | Session token |  |  |  | yes |  | No requirement | |
| J.1.4 | Version of Service List syntax |  |  |  | yes |  | No requirement | |
| J.1.5 | Customized Service List with third party streaming protocols |  |  |  | yes |  | No requirement | |
| J.2 | Identifier based extensibility |  |  |  |  |  | No requirement | |
| Annex K | Signalling of services delivered with Icecast (informative) |  |  |  |  |  | No requirement | |
| K.1 | Introduction |  |  |  |  |  | No requirement | |
| K.2 | Icecast identifier |  |  |  |  |  | No requirement | |
| K.2.1 | Version 1 |  | 2 |  |  | `${errCode}a` | Cited | |
| K.3 | Example |  |  |  |  |  | No requirement | |

## Related specifications

Each row is a clause of another specification that A177r8 refers to, or that a finding cites. **Referred to from** gives the clauses of A177r8 that refer to it. A row without a clause is a reference to the specification as a whole.

**Status** is **Cited** when a finding cites the clause, and **Not cited** when no finding does.

### A177r6

| Clause | Referred to from | Codes | Status | Notes |
|---|---|---|---|---|
| (whole specification) | 2.1, 4.6.1.1, 5.3.5 |  | **Not cited** | |

### A177r7

| Clause | Referred to from | Codes | Status | Notes |
|---|---|---|---|---|
| (whole specification) | 2.1, 4.6.1.1 |  | **Not cited** | |

### A179r2

| Clause | Referred to from | Codes | Status | Notes |
|---|---|---|---|---|
| 7.2 |  | `SR090-1`, `SR090-2`, `SR090-3` | Cited | |
| 9.2.2 |  | `SI237-1`, `SR082-40h-1` | Cited | |
| 9.3.2 |  | `SI237-1`, `SR082-40h-1` | Cited | |
| table 2 |  | `SR090-1`, `SR090-2`, `SR090-3` | Cited | |

### A184

| Clause | Referred to from | Codes | Status | Notes |
|---|---|---|---|---|
| (whole specification) | 2.1, 4.4, 8.5.3.2, Annex F, E.1, E.2 |  | **Not cited** | |
| 4.1 | E.1 |  | **Not cited** | |
| 4.2 | E.2 |  | **Not cited** | |
| 4.3 | Annex F |  | **Not cited** | |
| 4.5 | 8.5.3.2 |  | **Not cited** | |
| 4.14 |  | `AR041-4-100b`, `BD011-2-2-100b`, `BD012-2-2-100b`, `BD014-50-4-100b`, `CG005-2-100b`, `PI010-2-100b`, `PI103-2-100b`, `SI010-4-100b`, `SI013-100b`, `SL012b`, `SL020-4-100b`, `SL021-4-100b` and 12 more | Cited | |

### CI Plus specification

| Clause | Referred to from | Codes | Status | Notes |
|---|---|---|---|---|
| (whole specification) | 2.1, 4.3.4.3.3, 5.5.10, 8.5.3.1 |  | **Not cited** | |
| annex N.1.2.3 | 5.5.10 |  | **Not cited** | |

### CTA-5000

| Clause | Referred to from | Codes | Status | Notes |
|---|---|---|---|---|
| (whole specification) | 2.1, Annex H |  | **Not cited** | |

### CTA-5004

| Clause | Referred to from | Codes | Status | Notes |
|---|---|---|---|---|
| 2 |  | `${errCode}-12`, `${errCode}a`, `CD011-25c`, `CD012-27c` | Cited | |
| 3.2 |  | `${errCode}-04`, `CD011-25b-03`, `CD012-25b-03` | Cited | |
| table 1 |  | `${errCode}-01`, `${errCode}-04`, `CD011-23-18` | Cited | |

### CTA-5004-B

| Clause | Referred to from | Codes | Status | Notes |
|---|---|---|---|---|
| (whole specification) | 2.1, 5.5.30, 8.5.4.2 |  | **Not cited** | |
| 2 | 5.5.30 |  | **Not cited** | |
| 2.1 | 5.5.30 | `${errCode}a`, `CD011-25c`, `CD012-27c` | Cited | |
| 2.2 | 5.5.30 | `${errCode}-21`, `${errCode}-22`, `${errCode}e` | Cited | |
| 3.3 | 5.5.30 |  | **Not cited** | |
| 4.1 |  | `${errCode}-04`, `CD011-25b-03`, `CD012-25b-03`, `CD012-25b-31` | Cited | |
| table 1 | 5.5.30 | `${errCode}-01`, `${errCode}-04`, `T001` | Cited | |

### DASH Industry Forum

| Clause | Referred to from | Codes | Status | Notes |
|---|---|---|---|---|
| (whole specification) | 2.1, 5.5.31 |  | **Not cited** | |

### DVB Bugzilla 3421

| Clause | Referred to from | Codes | Status | Notes |
|---|---|---|---|---|
| (whole specification) |  | `AV051-53a`, `AV051-54a`, `SI112-53a`, `SI112-54a` | Cited | |

### EN 50585

| Clause | Referred to from | Codes | Status | Notes |
|---|---|---|---|---|
| (whole specification) | 2.1, 5.5.18.7 |  | **Not cited** | |

### ETSI EN 300 468

| Clause | Referred to from | Codes | Status | Notes |
|---|---|---|---|---|
| (whole specification) | 2.1, 4.5.2.1, 4.5.2.2, 4.5.2.3, 4.5.2.4, 4.5.2.5, 4.5.2.6, 5.1.3.3, 5.5.2, 5.5.4, 5.5.18.2, 5.5.19, 5.5.28, 5.6.2.1, 5.6.4.1, 5.6.4.3.2, 6.10.15, 6.12, D.4, D.5 |  | **Not cited** | |
| 5.2.1 | 5.6.4.3.2 |  | **Not cited** | |
| 6.2.8 | 4.5.2.2, 4.5.2.3, 4.5.2.5, 4.5.2.6 |  | **Not cited** | |
| 6.2.13.2 | 5.5.18.2 |  | **Not cited** | |
| 6.2.18.0 | 5.5.4, 5.5.19 |  | **Not cited** | |
| 6.2.41 | 4.5.2.3 |  | **Not cited** | |
| 6.4.1 | 4.5.2.5 |  | **Not cited** | |
| 6.4.12 | 5.6.2.1 |  | **Not cited** | |
| 6.5 | 5.1.3.3 |  | **Not cited** | |
| I.2.3 | D.4 |  | **Not cited** | |
| I.2.5 | D.4 |  | **Not cited** | |
| I.2.5.2 | D.4 |  | **Not cited** | |
| I.2.6 | D.4 |  | **Not cited** | |
| annex J | 4.5.2.4 |  | **Not cited** | |

### ETSI EN 301 192

| Clause | Referred to from | Codes | Status | Notes |
|---|---|---|---|---|
| (whole specification) | 2.1, 5.1.3.8 |  | **Not cited** | |

### ETSI EN 302 307-2

| Clause | Referred to from | Codes | Status | Notes |
|---|---|---|---|---|
| (whole specification) | 2.1, 5.5.18.2 |  | **Not cited** | |
| table 1 | 5.5.18.2 |  | **Not cited** | |

### ETSI TS 101 154

| Clause | Referred to from | Codes | Status | Notes |
|---|---|---|---|---|
| (whole specification) | 2.1, 5.5.5, 6.12, D.4 |  | **Not cited** | |

### ETSI TS 101 162

| Clause | Referred to from | Codes | Status | Notes |
|---|---|---|---|---|
| (whole specification) | 2.1, 5.1.3.3, 5.1.3.4, 5.1.3.5, 5.5.20 |  | **Not cited** | |
| 5.2 | 5.5.20 |  | **Not cited** | |
| 5.9.3 | 5.1.3.4, 5.1.3.5 |  | **Not cited** | |

### ETSI TS 102 034

| Clause | Referred to from | Codes | Status | Notes |
|---|---|---|---|---|
| (whole specification) | 2.1, 5.5.8, 5.5.13, 5.5.14 |  | **Not cited** | |
| 5.2.12.8 | 5.5.8 |  | **Not cited** | |
| 5.2.12.14 | 5.5.13 |  | **Not cited** | |
| 5.2.12.30 | 5.5.14 |  | **Not cited** | |

### ETSI TS 102 323

| Clause | Referred to from | Codes | Status | Notes |
|---|---|---|---|---|
| (whole specification) | 2.1, 6.5.4.1, 6.6.3, 6.7.3, 6.8.4.3, 6.10.16 |  | **Not cited** | |

### ETSI TS 102 796

| Clause | Referred to from | Codes | Status | Notes |
|---|---|---|---|---|
| (whole specification) | 2.1, 4.3.2.1, 4.5.3.1, 4.5.3.2, 4.5.3.3, 4.5.3.4, 4.5.3.5, 4.5.3.6, 4.6.2, 5.1.3.8, 5.1.6, 5.2.3.1, 5.2.3.7, 5.2.4.1, 5.2.4.2, 5.2.4.4.6, 5.2.8.3, 7.3, 8.5.3.2, Annex H, I.1, I.2, I.3, I.4 |  | **Not cited** | |
| 6.2.2.6.2 | 5.2.3.1, 5.2.4.4.6 |  | **Not cited** | |
| 7.1.1 | 5.2.8.3 |  | **Not cited** | |
| 7.2.3.1 |  | `AIT025`, `AIT026` | Cited | |
| 7.2.3.2 | 5.2.4.1, 5.2.4.2 |  | **Not cited** | |
| 7.3.2.6 | 4.3.2.1 |  | **Not cited** | |
| 9.9 | I.2 |  | **Not cited** | |
| 9.9.4.1 | I.4 |  | **Not cited** | |
| 10.2.7.6.2 | I.3 |  | **Not cited** | |
| 10.2.7.6.3 | I.3 |  | **Not cited** | |
| 11.2 | 7.3 |  | **Not cited** | |
| 15.2.2.3.1 | I.4 |  | **Not cited** | |
| 15.3 | 4.5.3.1 |  | **Not cited** | |
| 15.3.4 | 4.5.3.3 |  | **Not cited** | |
| 15.3.5 | 4.5.3.4 |  | **Not cited** | |
| 15.3.6 | 4.5.3.5 |  | **Not cited** | |
| 15.3.7 | 4.5.3.6 |  | **Not cited** | |
| annex O.4 |  | `SI179-2` | Cited | |
| annex Q |  | `${errCode}-${errNum}a`, `${errCode}-${errNum}b` | Cited | |
| table 5 | 5.2.4.2 |  | **Not cited** | |
| table Q.1 | Annex H |  | **Not cited** | |

### ETSI TS 102 809

| Clause | Referred to from | Codes | Status | Notes |
|---|---|---|---|---|
| (whole specification) | 2.1, 5.1.3.2, 5.1.3.8, 5.2.3.1, 5.2.3.3, 5.2.14, 6.2.2, 7.2.1.5 |  | **Not cited** | |
| 5.2.2 | 5.2.3.1 |  | **Not cited** | |
| 5.3 | 5.2.3.3 |  | **Not cited** | |
| 5.4 |  | `AIT002`, `AIT003`, `AIT004` | Cited | |
| 5.4.4.4 | 5.2.3.1 |  | **Not cited** | |
| 5.4.4.6 | 5.2.14 |  | **Not cited** | |
| 5.4.4.11 | 5.2.3.1 |  | **Not cited** | |
| 5.4.4.17 |  | `AIT016` | Cited | |
| 9 | 7.2.1.5 |  | **Not cited** | |
| annex C | 5.1.3.2, 6.2.2 |  | **Not cited** | |

### ETSI TS 102 822-3-1

| Clause | Referred to from | Codes | Status | Notes |
|---|---|---|---|---|
| (whole specification) | 2.1, 4.5.2.3, 4.5.3.3, 4.5.3.4, 4.5.3.5, 4.5.3.6, 5.5.4, 6.4.1, 6.4.3, 6.5.4.1, 6.7.2, 6.10.1.1, 6.10.1.2, 6.11.1, 6.11.3, 6.11.5, 6.11.6, 6.11.9 |  | **Not cited** | |
| 6.3.4 |  | `SL170-10`, `SL170-11`, `SL170-13`, `SL170-14` | Cited | |
| 6.3.5 |  | `${errCode}-${errNum}e` | Cited | |
| A.22 |  | `${errCode}-${errNum}a`, `${errCode}-${errNum}b` | Cited | |

### ETSI TS 102 851

| Clause | Referred to from | Codes | Status | Notes |
|---|---|---|---|---|
| (whole specification) | 2.1, 5.1.3.8, 6.5.4.2, 6.10.7, 6.10.18 |  | **Not cited** | |
| 6.2 | 5.1.3.8 |  | **Not cited** | |
| 6.4 | 6.5.4.2 |  | **Not cited** | |
| 6.4.2 | 6.10.7, 6.10.18 |  | **Not cited** | |

### ETSI TS 103 205

| Clause | Referred to from | Codes | Status | Notes |
|---|---|---|---|---|
| (whole specification) | 2.1, 5.1.3.4, 5.1.3.5, 5.1.3.6, 5.1.3.7 |  | **Not cited** | |
| 9 | 5.1.3.5 |  | **Not cited** | |
| 15 | 5.1.3.4, 5.1.3.5, 5.1.3.6, 5.1.3.7 |  | **Not cited** | |

### ETSI TS 103 285

| Clause | Referred to from | Codes | Status | Notes |
|---|---|---|---|---|
| (whole specification) | 2.1, 3.1, 4.1, 4.4, 4.5.2.1, 4.5.2.3, 4.5.2.4, 4.5.2.5, 5.2.3.2.1, 5.2.3.2.2, 5.2.3.3, 5.5.4, 5.5.5, 5.5.20, 6.12, 7.2.2, 7.2.3, 8.5.2, 9.3.1 |  | **Not cited** | |
| 5.2.6 | 8.5.2 |  | **Not cited** | |
| 5.2.7 | 8.5.2 |  | **Not cited** | |
| 6.1.2 | 4.5.2.4, 4.5.2.5 |  | **Not cited** | |
| 6.3 | 8.5.2 |  | **Not cited** | |
| 6.4 | 8.5.2 |  | **Not cited** | |
| 6.7 | 8.5.2 |  | **Not cited** | |
| 6.7.5 | 4.5.2.4, 4.5.2.5 |  | **Not cited** | |
| 6.8 | 8.5.2 |  | **Not cited** | |
| 7 | 4.5.2.3 |  | **Not cited** | |
| 8 | 7.2.3 |  | **Not cited** | |
| 8.2 | 5.5.20 |  | **Not cited** | |
| 8.4 | 5.5.20 |  | **Not cited** | |
| 9.1.2 | 8.5.2 |  | **Not cited** | |
| 9.1.2.3 | 4.4 | `SI245` | Cited | |
| 9.1.3 | 5.2.3.2.1, 5.2.3.2.2 |  | **Not cited** | |
| 9.1.8 | 5.2.3.3, 8.5.2 |  | **Not cited** | |
| 10.9.2 | 8.5.2 |  | **Not cited** | |
| 10.18 | 8.5.2 |  | **Not cited** | |
| 10.20.7.3 | 8.5.2 |  | **Not cited** | |
| 10.20.7.4 | 8.5.2 |  | **Not cited** | |

### ETSI TS 103 770 v1.2.1

| Clause | Referred to from | Codes | Status | Notes |
|---|---|---|---|---|
| (whole specification) | 2.1, 4.6.1.1, 5.3.5 |  | **Not cited** | |

### ETSI TS 126 346

| Clause | Referred to from | Codes | Status | Notes |
|---|---|---|---|---|
| (whole specification) | 2.1, 9.3.1, 9.3.3 |  | **Not cited** | |
| 5.2.2 | 9.3.1 |  | **Not cited** | |
| 5.2.3 | 9.3.3 |  | **Not cited** | |
| 11.2.1.2 | 9.3.1 |  | **Not cited** | |

### ETSI TS 126 347

| Clause | Referred to from | Codes | Status | Notes |
|---|---|---|---|---|
| (whole specification) | 2.1, 9.3.2 |  | **Not cited** | |
| 6.2 | 9.3.2 |  | **Not cited** | |

### IETF BCP 47

| Clause | Referred to from | Codes | Status | Notes |
|---|---|---|---|---|
| 2.1 |  | `CG005-2-100a`, `SL012a`, `SL064-100a`, `SL245-100a` | Cited | |

### IETF RFC 1738

| Clause | Referred to from | Codes | Status | Notes |
|---|---|---|---|---|
| (whole specification) | 2.1, 6.2.2 |  | **Not cited** | |

### IETF RFC 1918

| Clause | Referred to from | Codes | Status | Notes |
|---|---|---|---|---|
| (whole specification) | 2.1, 7.3 |  | **Not cited** | |
| 3 | 7.3 |  | **Not cited** | |

### IETF RFC 2397

| Clause | Referred to from | Codes | Status | Notes |
|---|---|---|---|---|
| (whole specification) | 2.1, 5.1.3.2, 5.2.6.2 |  | **Not cited** | |

### IETF RFC 3986

| Clause | Referred to from | Codes | Status | Notes |
|---|---|---|---|---|
| (whole specification) | 2.1, 5.1.3.2, 5.2.3.1, 5.2.3.2.5, 5.2.4.4.6, 6.2.2, K.2.1 |  | **Not cited** | |
| 2.1 | 5.1.3.2, 6.2.2, K.2.1 |  | **Not cited** | |
| 2.2 | 5.1.3.2, 6.2.2 |  | **Not cited** | |
| 3.1 | 5.1.3.2 |  | **Not cited** | |
| 3.2 | 5.1.3.2 |  | **Not cited** | |
| 3.3 | 5.1.3.2 |  | **Not cited** | |
| 3.4 | 5.2.3.2.5 |  | **Not cited** | |

### IETF RFC 4035

| Clause | Referred to from | Codes | Status | Notes |
|---|---|---|---|---|
| (whole specification) | 2.1, 7.4.1 |  | **Not cited** | |

### IETF RFC 4151

| Clause | Referred to from | Codes | Status | Notes |
|---|---|---|---|---|
| (whole specification) | 2.1, 5.2.2 |  | **Not cited** | |

### IETF RFC 4648

| Clause | Referred to from | Codes | Status | Notes |
|---|---|---|---|---|
| (whole specification) | 2.1, 7.7.1.2 |  | **Not cited** | |
| 5 | 7.7.1.2 |  | **Not cited** | |

### IETF RFC 5246

| Clause | Referred to from | Codes | Status | Notes |
|---|---|---|---|---|
| (whole specification) | 2.1, 7.3 |  | **Not cited** | |

### IETF RFC 5646

| Clause | Referred to from | Codes | Status | Notes |
|---|---|---|---|---|
| (whole specification) | 2.1, 5.2.10 |  | **Not cited** | |

### IETF RFC 6234

| Clause | Referred to from | Codes | Status | Notes |
|---|---|---|---|---|
| (whole specification) | 2.1, 7.5.2 |  | **Not cited** | |

### IETF RFC 6265

| Clause | Referred to from | Codes | Status | Notes |
|---|---|---|---|---|
| (whole specification) | 2.1, 5.1.6 |  | **Not cited** | |

### IETF RFC 6762

| Clause | Referred to from | Codes | Status | Notes |
|---|---|---|---|---|
| (whole specification) | 2.1, 5.1.3.9.1 |  | **Not cited** | |

### IETF RFC 6763

| Clause | Referred to from | Codes | Status | Notes |
|---|---|---|---|---|
| (whole specification) | 2.1, 5.1.3.9.1, 5.1.3.9.2, 5.1.3.9.3 |  | **Not cited** | |

### IETF RFC 6797

| Clause | Referred to from | Codes | Status | Notes |
|---|---|---|---|---|
| (whole specification) | 2.1, 4.3.3.8 |  | **Not cited** | |

### IETF RFC 7159

| Clause | Referred to from | Codes | Status | Notes |
|---|---|---|---|---|
| (whole specification) | 2.1 |  | **Not cited** | |

### IETF RFC 7515

| Clause | Referred to from | Codes | Status | Notes |
|---|---|---|---|---|
| (whole specification) | 2.1, 7.7.1.2 |  | **Not cited** | |

### IETF RFC 7518

| Clause | Referred to from | Codes | Status | Notes |
|---|---|---|---|---|
| (whole specification) | 2.1, 7.7.2 |  | **Not cited** | |

### IETF RFC 7595

| Clause | Referred to from | Codes | Status | Notes |
|---|---|---|---|---|
| (whole specification) | 2.1, 5.5.18.8 |  | **Not cited** | |

### IETF RFC 7797

| Clause | Referred to from | Codes | Status | Notes |
|---|---|---|---|---|
| (whole specification) | 2.1, 7.7.1.2 |  | **Not cited** | |

### IETF RFC 8446

| Clause | Referred to from | Codes | Status | Notes |
|---|---|---|---|---|
| (whole specification) | 2.1, 7.3 |  | **Not cited** | |

### IETF RFC 9110

| Clause | Referred to from | Codes | Status | Notes |
|---|---|---|---|---|
| (whole specification) | 2.1, 4.3.2.2, 4.3.2.3, 4.6.1.2, 4.6.2, 5.1.7, 7.3 |  | **Not cited** | |
| 10.1.5 | 4.6.2 |  | **Not cited** | |
| 12.5.5 | 4.6.1.2 |  | **Not cited** | |
| 13.1.2 | 4.3.2.3 |  | **Not cited** | |
| 13.1.3 | 4.3.2.2 |  | **Not cited** | |

### IETF RFC 9111

| Clause | Referred to from | Codes | Status | Notes |
|---|---|---|---|---|
| (whole specification) | 2.1, 4.3.2.1 |  | **Not cited** | |

### IETF RFC 9364

| Clause | Referred to from | Codes | Status | Notes |
|---|---|---|---|---|
| (whole specification) | 2.1, 7.4.1 |  | **Not cited** | |

### IETF RFC 9530

| Clause | Referred to from | Codes | Status | Notes |
|---|---|---|---|---|
| (whole specification) | 2.1, 7.5.1 |  | **Not cited** | |

### IETF RFC 9864

| Clause | Referred to from | Codes | Status | Notes |
|---|---|---|---|---|
| (whole specification) | 2.1, 7.7.2 |  | **Not cited** | |

### ISO 639

| Clause | Referred to from | Codes | Status | Notes |
|---|---|---|---|---|
| (whole specification) | 2.1, 4.5.2.2 |  | **Not cited** | |

### ISO 8601-1

| Clause | Referred to from | Codes | Status | Notes |
|---|---|---|---|---|
| (whole specification) | 2.1, 5.2.3.2.4, 5.2.3.6.2, 6.10.6, 6.10.7, 6.10.8.2, 6.10.8.3, 6.10.8.4, 6.10.18 |  | **Not cited** | |
| 5.3.3 | 5.2.3.2.4, 6.10.6, 6.10.7, 6.10.8.2, 6.10.8.3, 6.10.8.4, 6.10.18 |  | **Not cited** | |
| 5.3.3.2 | 6.10.7, 6.10.8.2, 6.10.8.3, 6.10.8.4, 6.10.18 |  | **Not cited** | |

### ISO/IEC 646

| Clause | Referred to from | Codes | Status | Notes |
|---|---|---|---|---|
| (whole specification) | 2.1, 5.6.2.1 |  | **Not cited** | |

### ISO/IEC 10118-3

| Clause | Referred to from | Codes | Status | Notes |
|---|---|---|---|---|
| (whole specification) | 2.1, 7.5.2 |  | **Not cited** | |

### ISO/IEC 13818-6

| Clause | Referred to from | Codes | Status | Notes |
|---|---|---|---|---|
| (whole specification) | 2.1, 5.1.3.8 |  | **Not cited** | |

### ISO/IEC 15938-5

| Clause | Referred to from | Codes | Status | Notes |
|---|---|---|---|---|
| (whole specification) | 2.1, 6.10.13, 6.11.1, 6.11.2, 6.11.6, 6.11.14 |  | **Not cited** | |
| 6.5.2 | 6.10.13 |  | **Not cited** | |
| B.2.6 |  | `${errCode}-${errNum}e` | Cited | |

### ISO/IEC 23001-7

| Clause | Referred to from | Codes | Status | Notes |
|---|---|---|---|---|
| (whole specification) | 2.1, 5.5.20 |  | **Not cited** | |
| 10.4.2 | 5.5.20 |  | **Not cited** | |

### JSON-RPC 2.0 Specification

| Clause | Referred to from | Codes | Status | Notes |
|---|---|---|---|---|
| (whole specification) | 2.1, 5.2.3.8.2.1 |  | **Not cited** | |

### National Imagery and Mapping Agency Technical Report 8350.2, Third Edition, 3 January 2000

| Clause | Referred to from | Codes | Status | Notes |
|---|---|---|---|---|
| (whole specification) | 2.1, 5.6.2.1 |  | **Not cited** | |

### SVTA

| Clause | Referred to from | Codes | Status | Notes |
|---|---|---|---|---|
| (whole specification) |  | `CD011-25b-02`, `CD012-25b-02` | Cited | |

### W3C

| Clause | Referred to from | Codes | Status | Notes |
|---|---|---|---|---|
| (whole specification) | 2.1, 4.3.4.3.2.5, 5.1.6, 5.2.3.1, 5.2.4.1, 5.2.4.3, 6.10.5.2, 6.10.5.3, 6.10.5.4, 6.10.5.5, 6.10.5.6, 6.10.5.8, 6.10.14, 6.10.15 |  | **Not cited** | |
| 8.5 | 5.2.3.1, 5.2.4.1, 5.2.4.3, 6.10.5.2, 6.10.5.3, 6.10.5.4, 6.10.5.5, 6.10.5.6, 6.10.5.8, 6.10.14, 6.10.15 |  | **Not cited** | |

## Codes and the clauses they cite

Every place in the code that reports a finding about a document, with the codes it reports and the references it cites. A code written with `${…}` is not raised by the testsuite, so its actual value is not known. Application and debug findings, which report a fault of the validator itself, are not listed.

| Codes | Type | Reference | Where | Raised by the testsuite |
|---|---|---|---|---|
| `AIT001-1`, `MKT015-1`, `SL001-1` | fatal |  | [schema_checks.mts:317](lib/schema_checks.mts#L317) | yes |
| `AIT002` | error | ETSI TS 102 809 clause 5.4 | [ait_check.mts:498](lib/ait_check.mts#L498) | yes |
| `AIT003` | error | ETSI TS 102 809 clause 5.4 | [ait_check.mts:517](lib/ait_check.mts#L517) | yes |
| `AIT004` | error | ETSI TS 102 809 clause 5.4 | [ait_check.mts:529](lib/ait_check.mts#L529) | yes |
| `AIT005:2009`, `AIT005:2026`, `CG003:2`, `CG003:3`, `PL005:7`, `SL005:4`, `SL005:6`, `SL005:7` and 5 more | error |  | [schema_checks.mts:225](lib/schema_checks.mts#L225) | yes |
| `AIT006a` | warning |  | [ait_check.mts:320](lib/ait_check.mts#L320) | yes |
| `AIT006b` | warning |  | [ait_check.mts:328](lib/ait_check.mts#L328) | **no** |
| `AIT010` | information | A177r8 clause 5.2.4.1, 5.2.4.2 | [ait_check.mts:372](lib/ait_check.mts#L372) | yes |
| `AIT011` | information | A177r8 clause 5.2.4.2 | [ait_check.mts:345](lib/ait_check.mts#L345) | yes |
| `AIT012` | warning | A177r8 clause 5.2.4.2 | [ait_check.mts:356](lib/ait_check.mts#L356) | yes |
| `AIT013` | warning | A177r8 clause 5.2.4.2 | [ait_check.mts:385](lib/ait_check.mts#L385) | yes |
| `AIT014` | warning | A177r8 clause 5.2.4.2 | [ait_check.mts:401](lib/ait_check.mts#L401) | yes |
| `AIT015` | error | A177r8 clause 5.2.4.3<br>A177r8 clause 5.2.4.4.1 | [ait_check.mts:420](lib/ait_check.mts#L420) | yes |
| `AIT016` | error | ETSI TS 102 809 clause 5.4.4.17 | [ait_check.mts:181](lib/ait_check.mts#L181) | yes |
| `AIT017` | error | A177r8 clause 5.2.4.3 | [ait_check.mts:194](lib/ait_check.mts#L194) | yes |
| `AIT018` | information |  | [ait_check.mts:217](lib/ait_check.mts#L217) | yes |
| `AIT019` | warning | A177r8 clause 5.2.4.3, 5.2.4.4.6 | [ait_check.mts:206](lib/ait_check.mts#L206) | yes |
| `AIT020` | warning | A177r8 clause 5.2.4.1 | [ait_check.mts:566](lib/ait_check.mts#L566) | yes |
| `AIT021` | information | A177r8 clause 5.2.4.4.5 | [ait_check.mts:576](lib/ait_check.mts#L576) | yes |
| `AIT024` | warning | A177r8 clause 5.2.4.2 | [ait_check.mts:233](lib/ait_check.mts#L233) | yes |
| `AIT025` | warning | ETSI TS 102 796 clause 7.2.3.1 | [ait_check.mts:245](lib/ait_check.mts#L245) | yes |
| `AIT026` | warning | ETSI TS 102 796 clause 7.2.3.1 | [ait_check.mts:255](lib/ait_check.mts#L255) | yes |
| `AIT027-1` | information |  | [ait_check.mts:279](lib/ait_check.mts#L279) | yes |
| `AIT027-2` | warning |  | [ait_check.mts:287](lib/ait_check.mts#L287) | yes |
| `AIT027-3` | warning |  | [ait_check.mts:303](lib/ait_check.mts#L303) | yes |
| `AIT029` | information | A177r8 clause 5.2.3.1 | [ait_check.mts:451](lib/ait_check.mts#L451) | yes |
| `AIT030` | error |  | [ait_check.mts:631](lib/ait_check.mts#L631) | **no** |
| `AIT031` | error |  | [ait_check.mts:633](lib/ait_check.mts#L633) | yes |
| `AR011` | error | A177r8 clause 5.6.2.1 | [sl_check.mts:551](lib/sl_check.mts#L551) | yes |
| `AR012` | error | A177r8 clause 5.6.2.1, table 38 | [sl_check.mts:563](lib/sl_check.mts#L563) | yes |
| `AR013` | error | A177r8 clause 5.6.2.1, table 38 | [sl_check.mts:580](lib/sl_check.mts#L580) | **no** |
| `AR020` | error | A177r8 clause 5.6.2.1, table 38 | [sl_check.mts:608](lib/sl_check.mts#L608) | **no** |
| `AR021` | error | A177r8 clause 5.6.2.1, table 38 | [sl_check.mts:591](lib/sl_check.mts#L591) | **no** |
| `AR031` | error | A177r8 clause 5.6.2.1 | [sl_check.mts:619](lib/sl_check.mts#L619) | yes |
| `AR032` | error | A177r8 clause 5.6.2.1, table 38 | [sl_check.mts:510](lib/sl_check.mts#L510) | yes |
| `AR033` | error | A177r8 clause 5.6.2.1, table 38 | [sl_check.mts:534](lib/sl_check.mts#L534) | yes |
| `AR034` | error | A177r8 clause 5.6.2.1, table 38 | [sl_check.mts:525](lib/sl_check.mts#L525) | yes |
| `AR041-1`, `SI010-1`, `SL020-1`, `SL021-1` | error | A177r8 clause 5.2.10 | [multilingual_element.mts:64](lib/multilingual_element.mts#L64) | yes |
| `AR041-2`, `SI010-2`, `SL020-2`, `SL021-2`, `SL070-1-2`, `SL070-2-2`, `SL080-1-2`, `SL080-2-2` and 2 more | error | A177r8 clause 5.2.10 | [multilingual_element.mts:78](lib/multilingual_element.mts#L78) | yes |
| `AR041-4-100b`, `BD011-2-2-100b`, `BD012-2-2-100b`, `BD014-50-4-100b`, `CG005-2-100b`, `PI010-2-100b`, `PI103-2-100b`, `SI010-4-100b` and 16 more | warning | A184 clause 4.14 | [IANA_languages.mts:363](lib/IANA_languages.mts#L363) | yes |
| `AR051` | error | A177r8 clause 5.6.2.1, table 38 | [sl_check.mts:634](lib/sl_check.mts#L634) | yes |
| `AV007` | error | A177r8 clause 6.10.10, table 56 | [cg_check.mts:3360](lib/cg_check.mts#L3360) | **no** |
| `AV012` | error | A177r8 clause 6.10.10, table 56 | [cg_check.mts:3378](lib/cg_check.mts#L3378) | **no** |
| `AV014` | error | A177r8 clause 6.11.3, table 67 | [cg_check.mts:3396](lib/cg_check.mts#L3396) | **no** |
| `AV016` | error | A177r8 clause 6.10.10, table 56 | [cg_check.mts:3415](lib/cg_check.mts#L3415) | yes |
| `AV020` | error | A177r8 clause 6.10.10, table 56 | [cg_check.mts:3430](lib/cg_check.mts#L3430) | yes |
| `AV042` | error | A177r8 clause 6.10.9, table 55 | [cg_check.mts:3465](lib/cg_check.mts#L3465) | **no** |
| `AV051-51-1`, `BD010-1`, `CG081-1`, `OD003-1`, `RMME001-21-1`, `RR003-1`, `SI112-51-1` | error |  | [schema_checks.mts:151](lib/schema_checks.mts#L151) | yes |
| `AV051-53`, `AV051-54`, `SI112-53`, `SI112-54`, `SI112-56` | error | A177r8 clause 4.5.2.3 | [accessibility_attributes_checks.mts:150](lib/accessibility_attributes_checks.mts#L150) | yes |
| `AV051-53a`, `AV051-54a`, `SI112-53a`, `SI112-54a` | warning | A177r8 clause 4.5.2.1 (DVB Bugzilla 3421) | [accessibility_attributes_checks.mts:160](lib/accessibility_attributes_checks.mts#L160) | yes |
| `AV051-74` | warning |  | [accessibility_attributes_checks.mts:479](lib/accessibility_attributes_checks.mts#L479) | yes |
| `BD001` | error |  | [cg_check.mts:1625](lib/cg_check.mts#L1625) | yes |
| `BD011-12`, `BD091-12` | error | A177r8 clause 6.10.5 | [cg_check.mts:1515](lib/cg_check.mts#L1515) | yes |
| `BD012-14`, `BD092-14` | error | A177r8 clause 6.10.5 | [cg_check.mts:540](lib/cg_check.mts#L540) | yes |
| `BD012-16` | error | A177r8 clause 6.10.5 | [cg_check.mts:554](lib/cg_check.mts#L554) | yes |
| `BD012-17` | error | A177r8 clause 6.10.5 | [cg_check.mts:565](lib/cg_check.mts#L565) | yes |
| `BD012-20` | error | A177r8 clause 6.10.5 | [cg_check.mts:599](lib/cg_check.mts#L599) | yes |
| `BD013-1` | error | A177r8 clause 6.10.5 | [cg_check.mts:699](lib/cg_check.mts#L699) | yes |
| `BD013-2` | error | A177r8 clause 6.10.5 | [cg_check.mts:710](lib/cg_check.mts#L710) | yes |
| `BD014-5` | error | A177r8 clause 6.10.15, table 61 | [cg_check.mts:784](lib/cg_check.mts#L784) | yes |
| `BD014-23`, `BD025-23`, `BD033-23` | warning | A177r8 clause 6.10.15, table 61 | [cg_check.mts:857](lib/cg_check.mts#L857) | yes |
| `BD014-24` | error | A177r8 clause 6.10.15, table 61 | [cg_check.mts:869](lib/cg_check.mts#L869) | yes |
| `BD014-30-1`, `GIB041-1`, `VID052-1`, `VP002-1` | error |  | [schema_checks.mts:63](lib/schema_checks.mts#L63) | yes |
| `BD014-31` | error | A177r8 clause 6.10.15, table 61 | [cg_check.mts:886](lib/cg_check.mts#L886) | yes |
| `BD014-50-2` | error | A177r8 clause 6.10.15, table 61 | [cg_check.mts:747](lib/cg_check.mts#L747) | yes |
| `BD014-60`, `BD025-60` | error | A177r8 clause 6.10.15, table 61 | [cg_check.mts:913](lib/cg_check.mts#L913) | yes |
| `BD021-15` | error | A177r8 clause 6.10.5 | [cg_check.mts:1543](lib/cg_check.mts#L1543) | yes |
| `BD027-11` | warning | A177r8 clause 6.10.5 | [cg_check.mts:1581](lib/cg_check.mts#L1581) | yes |
| `BD027-21` | warning | A177r8 clause 6.10.5 | [cg_check.mts:1594](lib/cg_check.mts#L1594) | yes |
| `BD070-10`, `CG011-10`, `PLT010-10` | information |  | [schema_checks.mts:186](lib/schema_checks.mts#L186) | yes |
| `BD091-11` | error | A177r8 clause 6.10.5 | [cg_check.mts:1505](lib/cg_check.mts#L1505) | yes |
| `BD093-13` | error | A177r8 clause 6.10.5 | [cg_check.mts:662](lib/cg_check.mts#L662) | yes |
| `BE012`, `SE012` | error | A177r8 clause 6.10.18, table 65a<br>A177r8 clause 6.10.7, table 51 | [cg_check.mts:4244](lib/cg_check.mts#L4244) | yes |
| `BE021` | error | A177r8 clause 6.10.18, table 65a<br>A177r8 clause 6.10.7, table 51 | [cg_check.mts:4260](lib/cg_check.mts#L4260) | yes |
| `BE999`, `GIB051` | warning |  | [cg_check.mts:461](lib/cg_check.mts#L461) | yes |
| `CD001` | error | A177r8 clause 5.5.18.6, table 32 | [CMCDv2.mts:571](lib/CMCDv2.mts#L571) | **no** |
| `CD002` | error | A177r8 clause 5.5.30, table 37h | [CMCDv2.mts:582](lib/CMCDv2.mts#L582) | **no** |
| `CD011-23-18` | error | CTA-5004 table 1 | [CMCDv2.mts:330](lib/CMCDv2.mts#L330) | yes |
| `CD011-25a`, `CD012-25a` | error | A177r8 clause 5.5.30, table 37h | [CMCDv2.mts:426](lib/CMCDv2.mts#L426) | yes |
| `CD011-25b-02`, `CD012-25b-02` | warning | SVTA | [CMCDv2.mts:230](lib/CMCDv2.mts#L230) | yes |
| `CD011-25b-03`, `CD012-25b-03` | warning | CTA-5004 clause 3.2 item 4<br>CTA-5004-B clause 4.1 item 5 | [CMCDv2.mts:240](lib/CMCDv2.mts#L240) | yes |
| `CD011-25c`, `CD012-27c` | error | A177r8 clause 5.5.30, table 37h and CTA-5004 clause 2<br>A177r8 clause 5.5.30, table 37h and CTA-5004-B clause 2.1 | [CMCDv2.mts:478](lib/CMCDv2.mts#L478) | yes |
| `CD011-31` | warning | A177r8 clause 5.5.30, table 37h | [CMCDv2.mts:513](lib/CMCDv2.mts#L513) | yes |
| `CD012-25b-11` | warning | A177r8 clause 5.5.30, table 37h | [CMCDv2.mts:260](lib/CMCDv2.mts#L260) | yes |
| `CD012-25b-31` | warning | CTA-5004-B clause 4.1 item 9 | [CMCDv2.mts:295](lib/CMCDv2.mts#L295) | yes |
| `CD012-27a` | error | A177r8 clause 5.5.30, table 37h | [CMCDv2.mts:444](lib/CMCDv2.mts#L444) | yes |
| `CD012-27b` | error | A177r8 clause 5.5.30, table 37h | [CMCDv2.mts:460](lib/CMCDv2.mts#L460) | yes |
| `CD021` | warning | A177r8 clause 5.5.30, table 37h | [CMCDv2.mts:604](lib/CMCDv2.mts#L604) | yes |
| `CG002` | error |  | [cg_check.mts:4669](lib/cg_check.mts#L4669) | yes |
| `CG004` | error |  | [cg_check.mts:4688](lib/cg_check.mts#L4688) | yes |
| `CG005-1` | error | A177r8 clause 5.2.10 | [multilingual_element.mts:114](lib/multilingual_element.mts#L114) | yes |
| `CG005-2-100a`, `SL012a`, `SL064-100a`, `SL245-100a` | error | IETF BCP 47 clause 2.1 | [IANA_languages.mts:354](lib/IANA_languages.mts#L354) | yes |
| `CG006` | error |  | [cg_check.mts:4702](lib/cg_check.mts#L4702) | yes |
| `CG021` | warning |  |  | yes |
| `GI011` | error | A177r8 clause 6.10.17 | [cg_check.mts:2902](lib/cg_check.mts#L2902) | yes |
| `GI014` | error | A177r8 clause 6.10.17 | [cg_check.mts:2919](lib/cg_check.mts#L2919) | **no** |
| `GI022` | error | A177r8 clause 6.10.17 | [cg_check.mts:2911](lib/cg_check.mts#L2911) | yes |
| `GI043` | error | A177r8 clause 6.10.17.2, table 63 | [cg_check.mts:2237](lib/cg_check.mts#L2237) | yes |
| `GI111` | error | A177r8 clause 6.8.2.3, 6.8.3.3 | [cg_check.mts:2973](lib/cg_check.mts#L2973) | **no** |
| `GI112` | error | A177r8 clause 6.8.2.3, 6.8.3.3 | [cg_check.mts:2984](lib/cg_check.mts#L2984) | yes |
| `GI113` | error | A177r8 clause 6.8.2.3, 6.8.3.3 | [cg_check.mts:3003](lib/cg_check.mts#L3003) | yes |
| `GI114` | error | A177r8 clause 6.7.3 | [cg_check.mts:3015](lib/cg_check.mts#L3015) | **no** |
| `GIB011-3`, `GIB031-3`, `SL011-3`, `SL150-22-4-3`, `VID052-3` | information |  | [schema_checks.mts:89](lib/schema_checks.mts#L89) | yes |
| `GIB013` | error | A177r8 clause 6.10.17.2, table 63 | [cg_check.mts:2131](lib/cg_check.mts#L2131) | yes |
| `GIB023` | error | A177r8 clause 6.10.17.2, table 63 | [cg_check.mts:2172](lib/cg_check.mts#L2172) | yes |
| `GIB042` | error | A177r8 clause 6.10.17.2, table 63 | [cg_check.mts:2225](lib/cg_check.mts#L2225) | yes |
| `GIB045` | error | A177r8 clause 6.10.17.2, table 63 | [cg_check.mts:2248](lib/cg_check.mts#L2248) | yes |
| `GIB046` | error | A177r8 clause 6.10.17.2, table 63 | [cg_check.mts:2256](lib/cg_check.mts#L2256) | **no** |
| `GIC112` | error | A177r8 clause 6.8.4.3 | [cg_check.mts:3071](lib/cg_check.mts#L3071) | **no** |
| `GIC113` | error | A177r8 clause 6.8.4.2, 6.8.4.3 | [cg_check.mts:3114](lib/cg_check.mts#L3114) | yes |
| `GIC115` | error | A177r8 clause 6.8.4.3 | [cg_check.mts:3084](lib/cg_check.mts#L3084) | **no** |
| `GIC116` | error | A177r8 clause 6.8.4.2, 6.8.4.3 | [cg_check.mts:3145](lib/cg_check.mts#L3145) | yes |
| `GIC117`, `GIC118` | error | A177r8 clause 6.8.4.2, 6.8.4.3 | [cg_check.mts:3156](lib/cg_check.mts#L3156) | yes |
| `GIM001` | error | A177r8 clause 6.10.17.4, table 65 | [cg_check.mts:2332](lib/cg_check.mts#L2332) | **no** |
| `GIM004-1` | error |  | [cg_check.mts:102](lib/cg_check.mts#L102) | yes |
| `GIM012` | error | A177r8 clause 6.10.17.4, table 65 | [cg_check.mts:2361](lib/cg_check.mts#L2361) | **no** |
| `GIM013` | error | A177r8 clause 6.10.17.4, table 65 | [cg_check.mts:2370](lib/cg_check.mts#L2370) | **no** |
| `GIM014` | error | A177r8 clause 6.10.17.4, table 65 | [cg_check.mts:2378](lib/cg_check.mts#L2378) | **no** |
| `GIS011` | error | A177r8 clause 6.10.17.3, table 64 | [cg_check.mts:2288](lib/cg_check.mts#L2288) | **no** |
| `GIS015` | error | A177r8 clause 6.10.17.3, table 64 | [cg_check.mts:2300](lib/cg_check.mts#L2300) | **no** |
| `I1` | information |  |  | yes |
| `ID009` | error | A177r8 clause 6.10.16, table 62 | [cg_check.mts:3666](lib/cg_check.mts#L3666) | **no** |
| `ID012` | error | A177r8 clause 6.10.16, table 62 | [cg_check.mts:3689](lib/cg_check.mts#L3689) | **no** |
| `ID014` | error | A177r8 clause 6.10.16, table 62 | [cg_check.mts:3701](lib/cg_check.mts#L3701) | **no** |
| `ID015-1` | error | A177r8 clause 6.10.16, table 62 | [cg_check.mts:3712](lib/cg_check.mts#L3712) | **no** |
| `ID017` | error | A177r8 clause 6.10.16, table 62 | [cg_check.mts:3743](lib/cg_check.mts#L3743) | yes |
| `ID018` | error | A177r8 clause 6.10.16, table 62 | [cg_check.mts:3735](lib/cg_check.mts#L3735) | yes |
| `ID033` | error | A177r8 clause 6.10.16, table 62 | [cg_check.mts:3769](lib/cg_check.mts#L3769) | **no** |
| `ID050` | error | A177r8 clause 6.10.16 | [cg_check.mts:3799](lib/cg_check.mts#L3799) | yes |
| `ID051` | error | A177r8 clause 6.10.16, table 62 | [cg_check.mts:3810](lib/cg_check.mts#L3810) | yes |
| `ID061` | warning | A177r8 clause 6.5.5.3 | [cg_check.mts:3844](lib/cg_check.mts#L3844) | yes |
| `ID061` | error |  | [cg_check.mts:3844](lib/cg_check.mts#L3844) | yes |
| `ID062` | warning | A177r8 clause 6.5.5.3 | [cg_check.mts:3845](lib/cg_check.mts#L3845) | yes |
| `ID062` | error |  | [cg_check.mts:3845](lib/cg_check.mts#L3845) | yes |
| `ID063` | error | A177r8 clause 6.5.5.3 | [cg_check.mts:3848](lib/cg_check.mts#L3848) | yes |
| `IMG001` | error |  | [image_checks.mts:221](lib/image_checks.mts#L221) | yes |
| `IMG002` | error |  | [image_checks.mts:222](lib/image_checks.mts#L222) | yes |
| `IMG003` | warning |  | [image_checks.mts:236](lib/image_checks.mts#L236) | yes |
| `IMG004`, `IMG005`, `IMG006` | error | A177r8 clause 5.2.8.3 | [image_checks.mts:81](lib/image_checks.mts#L81) | yes |
| `IMG010`, `IMG012`, `IMG013` | error | A177r8 clause 5.2.8.2.2 | [image_checks.mts:270](lib/image_checks.mts#L270) | yes |
| `IMG010`, `IMG011` | error | A177r8 clause 5.2.8.2.2 | [image_validator.mts:193](lib/image_validator.mts#L193) | yes |
| `IMG014` | warning |  | [image_checks.mts:213](lib/image_checks.mts#L213) | yes |
| `IMG015` | information |  | [image_checks.mts:227](lib/image_checks.mts#L227) | yes |
| `IMG016` | error |  | [image_checks.mts:179](lib/image_checks.mts#L179) | yes |
| `IMG017` | error | A177r8 clause 5.2.8.2.2 | [image_validator.mts:174](lib/image_validator.mts#L174) | yes |
| `IMG020` | error |  | [market_checks.mts:148](lib/market_checks.mts#L148) | yes |
| `IMG021` | warning |  | [market_checks.mts:156](lib/market_checks.mts#L156) | yes |
| `IMG022` | information |  | [image_validator.mts:210](lib/image_validator.mts#L210) | yes |
| `IMG023` | information |  | [image_validator.mts:149](lib/image_validator.mts#L149) | yes |
| `IMG024` | warning |  | [market_checks.mts:165](lib/market_checks.mts#L165) | yes |
| `IMV001` | error | A177r8 clause 5.2.8.2.1 | [cg_check.mts:4922](lib/cg_check.mts#L4922) | yes |
| `IMV002` | information | A177r8 clause 5.2.8.2.1 | [image_variants.mts:81](lib/image_variants.mts#L81) | yes |
| `IMV003` | information | A177r8 clause 5.2.8.2.1 | [image_variants.mts:255](lib/image_variants.mts#L255) | yes |
| `IMV004` | warning | A177r8 clause 5.2.8.2.1 | [image_variants.mts:173](lib/image_variants.mts#L173) | yes |
| `IMV005` | warning | A177r8 clause 5.2.8.2.1 | [image_variants.mts:183](lib/image_variants.mts#L183) | yes |
| `IMV006`, `IMV007`, `IMV008`, `IMV009` | warning | A177r8 clause 5.2.8.2.1 | [image_variants.mts:223](lib/image_variants.mts#L223) | yes |
| `IMV010` | warning | A177r8 clause 5.2.8.2.1 | [sl_check.mts:3227](lib/sl_check.mts#L3227) | yes |
| `JWS001`, `JWS003`, `JWS005`, `JWS007` | error | A177r8 clause 7.6.2.1<br>A177r8 clause 7.7.1.2<br>A177r8 table 77d | [jws_checks.mts:149](lib/jws_checks.mts#L149) | yes |
| `MB021` | error | A177r8 clause 6.10.5.6, table 46 | [cg_check.mts:1387](lib/cg_check.mts#L1387) | **no** |
| `MB022` | error | A177r8 clause 6.10.5.6, table 46 | [cg_check.mts:1395](lib/cg_check.mts#L1395) | **no** |
| `MB023` | error | A177r8 clause 6.10.5.6, table 46 | [cg_check.mts:1403](lib/cg_check.mts#L1403) | **no** |
| `MC013` | error | A177r8 clause 6.10.5.6, table 46a | [cg_check.mts:1436](lib/cg_check.mts#L1436) | yes |
| `MC023` | error | A177r8 clause 6.10.5.6, table 46a | [cg_check.mts:1462](lib/cg_check.mts#L1462) | yes |
| `MKT001` | error |  | [market_checks.mts:66](lib/market_checks.mts#L66) | yes |
| `MKT001` | error |  | [market_checks.mts:89](lib/market_checks.mts#L89) | yes |
| `MKT002` | error |  | [market_checks.mts:305](lib/market_checks.mts#L305) | yes |
| `MKT003` | error |  | [market_checks.mts:198](lib/market_checks.mts#L198) | yes |
| `MKT003` | error |  | [market_checks.mts:209](lib/market_checks.mts#L209) | yes |
| `MKT004` | error |  | [market_checks.mts:232](lib/market_checks.mts#L232) | yes |
| `MKT005` | error |  | [market_checks.mts:327](lib/market_checks.mts#L327) | yes |
| `MKT006` | error |  | [market_checks.mts:350](lib/market_checks.mts#L350) | yes |
| `MKT007` | error |  | [market_checks.mts:370](lib/market_checks.mts#L370) | yes |
| `MKT008`, `MKT009`, `MKT011`, `MKT012` | error |  | [market_checks.mts:380](lib/market_checks.mts#L380) | yes |
| `MKT010` | error |  | [market_checks.mts:434](lib/market_checks.mts#L434) | yes |
| `MKT013` | error |  | [market_checks.mts:453](lib/market_checks.mts#L453) | yes |
| `MKT014` | error |  | [sl_check.mts:3163](lib/sl_check.mts#L3163) | yes |
| `MKT015` | error |  | [sl_check.mts:3148](lib/sl_check.mts#L3148) | yes |
| `MKT015-10`, `SL001-10` | fatal |  | [schema_checks.mts:324](lib/schema_checks.mts#L324) | yes |
| `MKT016` | error |  | [sl_check.mts:3189](lib/sl_check.mts#L3189) | yes |
| `MKT017` | warning |  | [market_checks.mts:257](lib/market_checks.mts#L257) | yes |
| `MKT018` | warning |  | [market_checks.mts:279](lib/market_checks.mts#L279) | yes |
| `NN001` | error | A177r8 clause 6.5.4.4 | [cg_check.mts:3267](lib/cg_check.mts#L3267) | **no** |
| `NN003` | error |  | [cg_check.mts:3287](lib/cg_check.mts#L3287) | **no** |
| `OD004` | error |  | [cg_check.mts:3992](lib/cg_check.mts#L3992) | **no** |
| `OD010` | error | A177r8 clause 6.10.8 | [cg_check.mts:4010](lib/cg_check.mts#L4010) | **no** |
| `OD011` | error | A177r8 clause 6.10.8 | [cg_check.mts:4019](lib/cg_check.mts#L4019) | yes |
| `OD022-1`, `OD032-1`, `PL014-1`, `RMPSI001-26-1` | information |  | [resource_checks.mts:156](lib/resource_checks.mts#L156) | yes |
| `OD062` | error | A177r8 clause 6.10.8 | [cg_check.mts:4072](lib/cg_check.mts#L4072) | yes |
| `OD070` | error | A177r8 clause 6.10.8.2, table 52 | [cg_check.mts:4096](lib/cg_check.mts#L4096) | **no** |
| `PI012` | error | A177r8 clause 6.10.4, table 41 | [cg_check.mts:1901](lib/cg_check.mts#L1901) | **no** |
| `PI021-2` | error |  | [schema_checks.mts:78](lib/schema_checks.mts#L78) | yes |
| `PI022` | error | A177r8 clause 6.10.4, table 41 | [cg_check.mts:1937](lib/cg_check.mts#L1937) | yes |
| `PI032` | error | A177r8 clause 6.10.4, table 41 | [cg_check.mts:1951](lib/cg_check.mts#L1951) | **no** |
| `PI043` | error | A177r8 clause 6.10.4, table 41 | [cg_check.mts:1979](lib/cg_check.mts#L1979) | **no** |
| `PI044` | error | A177r8 clause 6.10.4, table 41 | [cg_check.mts:1990](lib/cg_check.mts#L1990) | yes |
| `PI046` | error | A177r8 clause 6.10.4, table 41 | [cg_check.mts:2013](lib/cg_check.mts#L2013) | **no** |
| `PI101` | error |  | [cg_check.mts:2058](lib/cg_check.mts#L2058) | yes |
| `PI110` | error |  | [cg_check.mts:2078](lib/cg_check.mts#L2078) | **no** |
| `PL003` | error | A177r8 clause 5.4.1 | [playlist_check.mts:101](lib/playlist_check.mts#L101) | **no** |
| `PL004` | error | A177r8 clause 5.7.1 | [playlist_check.mts:89](lib/playlist_check.mts#L89) | yes |
| `PL005:a` | error |  | [schema_checks.mts:291](lib/schema_checks.mts#L291) | yes |
| `PL010` | error |  | [playlist_check.mts:125](lib/playlist_check.mts#L125) | **no** |
| `PL012` | error |  | [playlist_check.mts:139](lib/playlist_check.mts#L139) | yes |
| `PL014-2`, `SA021-2`, `SI020-32-7-2`, `SI026-2`, `SI177-2`, `SL040-10-7-2`, `SL080-14c-2`, `SL080-18c-2` and 3 more | warning |  | [resource_checks.mts:168](lib/resource_checks.mts#L168) | yes |
| `PL014-3`, `SA021-3`, `SL040-10-7-3`, `SR082-37-3` | warning |  | [resource_checks.mts:177](lib/resource_checks.mts#L177) | yes |
| `PLT020` | error |  | [cg_check.mts:4587](lib/cg_check.mts#L4587) | **no** |
| `PLT021` | error |  | [cg_check.mts:4599](lib/cg_check.mts#L4599) | **no** |
| `PLT022` | error |  | [cg_check.mts:4621](lib/cg_check.mts#L4621) | yes |
| `PLT023` | error | A177r8 clause 6.6.2 | [cg_check.mts:4609](lib/cg_check.mts#L4609) | **no** |
| `PT015` | error | A177r8 clause 6.6.2 | [cg_check.mts:4553](lib/cg_check.mts#L4553) | **no** |
| `REQ001` | information |  | [request_checks.mts:37](lib/request_checks.mts#L37) | yes |
| `REQ002` | warning |  | [cg_check.mts:2478](lib/cg_check.mts#L2478) | yes |
| `REQ003`, `REQ004`, `REQ005`, `REQ006`, `REQ007`, `REQ008`, `REQ009` | error | A177r8 clause 6.5.2.1<br>A177r8 clause 6.5.2.2, 6.5.3<br>A177r8 clause 6.6.2<br>A177r8 clause 6.8.3.2<br>A177r8 clause 6.8.3.2, 6.8.3.3<br>A177r8 clause 6.8.4.2<br>A177r8 clause 6.8.4.2, 6.8.4.3 | [cg_check.mts:2519](lib/cg_check.mts#L2519) | yes |
| `REQ010` | error | A177r8bis clause 5.1.3.2 | [slr_check.mts:656](lib/slr_check.mts#L656) | yes |
| `REQ010` | error | A177r8bis clause 5.1.3.2 | [slr_check.mts:669](lib/slr_check.mts#L669) | yes |
| `REQ011` | error | A177r8bis clause 5.1.3.2 | [slr_check.mts:683](lib/slr_check.mts#L683) | yes |
| `REQ012` | warning | A177r8bis clause 5.1.3.2 | [slr_check.mts:643](lib/slr_check.mts#L643) | yes |
| `REQ013` | error | A177r8 clause 4.6.1.1, 4.6.1.2 | [standard_version.mts:97](lib/standard_version.mts#L97) | yes |
| `REQ014` | error | A177r8 clause 4.6.1.2, 4.6.1.3 | [standard_version.mts:110](lib/standard_version.mts#L110) | yes |
| `REQ015` | information | A177r8 clause 4.6.1.2 | [standard_version.mts:69](lib/standard_version.mts#L69) | yes |
| `REQ016` | warning | A177r8 clause 4.6.1.2, table 1c | [standard_version.mts:82](lib/standard_version.mts#L82) | yes |
| `RMME001-10`, `RMPSI001-10` | error |  | [related_material_checks.mts:95](lib/related_material_checks.mts#L95) | yes |
| `RMME001-27` | error | A177r8 clause 6.10.13, table 59 | [related_material_checks.mts:173](lib/related_material_checks.mts#L173) | yes |
| `RMME001-29` | error | A177r8 clause 6.10.13, table 59 | [related_material_checks.mts:194](lib/related_material_checks.mts#L194) | yes |
| `RMPSI001-25a` | error | A177r8 clause 7.5.2 | [digest_validation.mts:50](lib/digest_validation.mts#L50) | yes |
| `RMPSI001-25c`, `SL040-10-6c` | error | A177r8 clause 7.5.1 | [digest_validation.mts:63](lib/digest_validation.mts#L63) | yes |
| `RMPSI001-25h` | warning | A177r8 clause 7.5.3 | [digest_validation.mts:101](lib/digest_validation.mts#L101) | yes |
| `RMPSI001-28` | error | A177r8 clause 6.10.13, table 59 | [related_material_checks.mts:182](lib/related_material_checks.mts#L182) | yes |
| `RR003` | error | A177r8 clause 6.5.5.3 | [cg_check.mts:3529](lib/cg_check.mts#L3529) | yes |
| `RR004` | warning | A177r8 clause 6.5.5.3 | [cg_check.mts:3552](lib/cg_check.mts#L3552) | yes |
| `RR005` | error | A177r8 clause 5.2.4.3, 6.5.5.3 | [cg_check.mts:3562](lib/cg_check.mts#L3562) | yes |
| `RSP001` | error | A177r8 clause 5.1.2 | [request_checks.mts:80](lib/request_checks.mts#L80) | yes |
| `RSP002` | warning | A177r8 clause 5.5.7, table 20 | [request_checks.mts:130](lib/request_checks.mts#L130) | yes |
| `RSP003` | warning | A177r8 clause 5.1.3.2 | [request_checks.mts:105](lib/request_checks.mts#L105) | yes |
| `RSP004` | warning | A177r8 clause 5.2.7.2 | [request_checks.mts:155](lib/request_checks.mts#L155) | yes |
| `SA003` | error | A177r8 clause 5.2.3.1, table 7 | [sl_check.mts:768](lib/sl_check.mts#L768) | **no** |
| `SA004` | error |  | [sl_check.mts:785](lib/sl_check.mts#L785) | **no** |
| `SA005` | error | A177r8 clause 5.2.3.1 | [sl_check.mts:805](lib/sl_check.mts#L805) | **no** |
| `SA006` | error | A177r8 clause 5.2.3.1, table 7 | [sl_check.mts:792](lib/sl_check.mts#L792) | **no** |
| `SA014` | error |  | [sl_check.mts:778](lib/sl_check.mts#L778) | **no** |
| `SA015d`, `SI025d`, `SL040-10-6d` | error | A177r8 clause 7.5.1 | [digest_validation.mts:75](lib/digest_validation.mts#L75) | yes |
| `SA040` | information | A177r8 clause 5.2.3.1 | [sl_check.mts:681](lib/sl_check.mts#L681) | yes |
| `SA041` | error | A177r8 clause D.7 | [sl_check.mts:672](lib/sl_check.mts#L672) | yes |
| `SA042` | error | A177r8 clause 5.2.3.1 | [sl_check.mts:662](lib/sl_check.mts#L662) | yes |
| `SA044` | error | A177r8 clause 5.2.3.1 | [sl_check.mts:722](lib/sl_check.mts#L722) | yes |
| `SA045` | warning | A177r8 clause 5.2.3.1 | [sl_check.mts:737](lib/sl_check.mts#L737) | yes |
| `SE005` | error | A177r8 clause 6.10.18, table 65a<br>A177r8 clause 6.10.7, table 51 | [cg_check.mts:4162](lib/cg_check.mts#L4162) | yes |
| `SE005` | error | A177r8 clause 6.10.18, table 65a<br>A177r8 clause 6.10.7, table 51 | [cg_check.mts:4180](lib/cg_check.mts#L4180) | yes |
| `SE041` | error | A177r8 clause 6.10.18, table 65a<br>A177r8 clause 6.10.7, table 51 | [cg_check.mts:4303](lib/cg_check.mts#L4303) | yes |
| `SE042` | error | A177r8 clause 6.10.18, table 65a<br>A177r8 clause 6.10.7, table 51 | [cg_check.mts:4311](lib/cg_check.mts#L4311) | yes |
| `SE043` | error | A177r8 clause 6.10.18, table 65a<br>A177r8 clause 6.10.7, table 51 | [cg_check.mts:4340](lib/cg_check.mts#L4340) | yes |
| `SI011` | error | A177r8 clause 5.5.4, table 16 | [sl_check.mts:1482](lib/sl_check.mts#L1482) | **no** |
| `SI012` | error | A177r8 clause 5.5.4, table 16 | [sl_check.mts:1496](lib/sl_check.mts#L1496) | **no** |
| `SI020-35` | error | A177r8 clause 5.5.4, table 16 | [sl_check.mts:973](lib/sl_check.mts#L973) | yes |
| `SI021` | error |  | [sl_check.mts:1589](lib/sl_check.mts#L1589) | yes |
| `SI022` | warning | A177r8 clause 5.2.3.2.2 | [sl_check.mts:1521](lib/sl_check.mts#L1521) | yes |
| `SI023` | error | A177r8 clause 5.2.3.1, table 7a | [sl_check.mts:1532](lib/sl_check.mts#L1532) | **no** |
| `SI024` | error | A177r8 clause 5.2.3.1, table 7a, note 3 | [sl_check.mts:1551](lib/sl_check.mts#L1551) | yes |
| `SI027` | error | A177r8 clause 5.2.3.2.4 | [sl_check.mts:1575](lib/sl_check.mts#L1575) | yes |
| `SI032` | error | A177r8 clause 5.5.20, table 35 | [sl_check.mts:1624](lib/sl_check.mts#L1624) | **no** |
| `SI033` | error | A177r8 clause 5.5.20, table 35 | [sl_check.mts:1635](lib/sl_check.mts#L1635) | **no** |
| `SI034` | warning | A177r8 clause 5.5.20, table 35 | [sl_check.mts:1647](lib/sl_check.mts#L1647) | **no** |
| `SI042` | error | A177r8 clause 5.5.20, table 35 | [sl_check.mts:1682](lib/sl_check.mts#L1682) | **no** |
| `SI043` | error | A177r8 clause 5.5.20, table 35 | [sl_check.mts:1672](lib/sl_check.mts#L1672) | **no** |
| `SI044` | error | A177r8 clause 5.5.20, table 35 | [sl_check.mts:1693](lib/sl_check.mts#L1693) | **no** |
| `SI045` | error | A177r8 clause 5.5.20, table 35 | [sl_check.mts:1703](lib/sl_check.mts#L1703) | **no** |
| `SI046` | warning | A177r8 clause 5.5.20, table 35 | [sl_check.mts:1712](lib/sl_check.mts#L1712) | **no** |
| `SI052` | error | A177r8 clause 6.10.10, table 56 | [sl_check.mts:1749](lib/sl_check.mts#L1749) | **no** |
| `SI053` | warning | A177r8 clause 5.5.1, table 14 | [sl_check.mts:1777](lib/sl_check.mts#L1777) | **no** |
| `SI054` | error | A177r8 clause 6.11.3, table 67 | [sl_check.mts:1797](lib/sl_check.mts#L1797) | **no** |
| `SI055` | error | A177r8 clause 6.10.10, table 56 | [sl_check.mts:1762](lib/sl_check.mts#L1762) | **no** |
| `SI061` | error | A177r8 clause 5.5.5, table 18 | [sl_check.mts:1816](lib/sl_check.mts#L1816) | **no** |
| `SI072` | error | A177r8 clause 5.5.5, table 18 | [sl_check.mts:1848](lib/sl_check.mts#L1848) | **no** |
| `SI082` | error | A177r8 clause 5.5.5, table 18 | [sl_check.mts:1859](lib/sl_check.mts#L1859) | **no** |
| `SI084` | error | A177r8 clause 5.5.24, table 37a | [sl_check.mts:1870](lib/sl_check.mts#L1870) | **no** |
| `SI091` | error | A177r8 clause 5.5.5, table 18 | [sl_check.mts:1893](lib/sl_check.mts#L1893) | **no** |
| `SI092` | error | A177r8 clause 5.5.5, table 18 | [sl_check.mts:1905](lib/sl_check.mts#L1905) | **no** |
| `SI093` | error | A177r8 clause 5.5.5, table 18 | [sl_check.mts:1915](lib/sl_check.mts#L1915) | **no** |
| `SI124` | error | A177r8 clause 5.5.15, table 26 | [sl_check.mts:1968](lib/sl_check.mts#L1968) | **no** |
| `SI125` | error | A177r8 clause 5.5.15, table 26 | [sl_check.mts:1991](lib/sl_check.mts#L1991) | **no** |
| `SI130` | error | A177r8 clause 5.1.5 | [sl_check.mts:2019](lib/sl_check.mts#L2019) | **no** |
| `SI131` | warning | A177r8 clause 5.1.5 | [sl_check.mts:2030](lib/sl_check.mts#L2030) | **no** |
| `SI153` | error |  | [sl_check.mts:2059](lib/sl_check.mts#L2059) | yes |
| `SI156` | error | A177r8 clause 5.5.4, table 17 | [sl_check.mts:2076](lib/sl_check.mts#L2076) | **no** |
| `SI157a` | error | A177r8 clause 5.5.4, table 17 | [sl_check.mts:2091](lib/sl_check.mts#L2091) | yes |
| `SI157b` | error | A177r8 clause 5.5.4, table 17 | [sl_check.mts:2099](lib/sl_check.mts#L2099) | yes |
| `SI158` | error | A177r8 clause 5.5.4, table 16 | [sl_check.mts:2113](lib/sl_check.mts#L2113) | **no** |
| `SI159` | error | A177r8 clause 5.5.4, table 17 | [sl_check.mts:2129](lib/sl_check.mts#L2129) | **no** |
| `SI160` | warning |  | [sl_check.mts:2141](lib/sl_check.mts#L2141) | yes |
| `SI161` | error | A177r8 clause 5.5.4, table 16 | [sl_check.mts:2144](lib/sl_check.mts#L2144) | **no** |
| `SI165` | warning | A177r8 clause 5.5.4, table 16 | [sl_check.mts:2157](lib/sl_check.mts#L2157) | yes |
| `SI173` | error | A177r8 clause 5.2.7.2 | [sl_check.mts:2176](lib/sl_check.mts#L2176) | yes |
| `SI174` | error | A177r8 clause 5.5.18.6, table 32 | [sl_check.mts:2188](lib/sl_check.mts#L2188) | yes |
| `SI179-2` | error | ETSI TS 102 796 annex O.4 | [extension_check.mts:49](lib/extension_check.mts#L49) | yes |
| `SI179-100`, `SI237-100`, `SL211-100`, `SR082-40h-100`, `SR089-100` | warning |  | [extension_check.mts:70](lib/extension_check.mts#L70) | yes |
| `SI182` | error | A177r8 clause 5.5.18.1, table 27 | [sl_check.mts:2258](lib/sl_check.mts#L2258) | **no** |
| `SI183` | warning |  | [sl_check.mts:2267](lib/sl_check.mts#L2267) | yes |
| `SI184` | warning | A177r8 clause 5.2.1 | [sl_check.mts:2240](lib/sl_check.mts#L2240) | yes |
| `SI191` | error | A177r8 clause 5.5.18.3, table 29 | [sl_check.mts:2278](lib/sl_check.mts#L2278) | **no** |
| `SI192` | warning |  | [sl_check.mts:2287](lib/sl_check.mts#L2287) | yes |
| `SI193` | warning | A177r8 clause 5.5.18.3, table 29 | [sl_check.mts:2295](lib/sl_check.mts#L2295) | **no** |
| `SI201a`, `SI201b`, `SI202a`, `SI202b`, `SI203a`, `SI203b` | error | A177r8 clause 5.5.18.2, table 28 | [sl_check.mts:201](lib/sl_check.mts#L201) | yes |
| `SI204a`, `SI204b`, `SI204c`, `SI204k`, `SI204l`, `SI204m` | error | A177r8 clause 5.5.18.2, table 28 | [sl_check.mts:213](lib/sl_check.mts#L213) | yes |
| `SI205` | error | A177r8 clause 5.5.18.2, table 28 | [sl_check.mts:2349](lib/sl_check.mts#L2349) | yes |
| `SI206` | error | A177r8 clause 5.5.18.2, table 28 | [sl_check.mts:2360](lib/sl_check.mts#L2360) | yes |
| `SI237-1`, `SR082-40h-1` | error | A179r2 clause 9.2.2, 9.3.2 | [extension_check.mts:37](lib/extension_check.mts#L37) | yes |
| `SI241` | error | A177r8 clause 4.4 | [manifest_ratings.mts:148](lib/manifest_ratings.mts#L148) | yes |
| `SI242` | warning | A177r8 clause 4.4, 5.5.28 | [manifest_ratings.mts:175](lib/manifest_ratings.mts#L175) | yes |
| `SI243` | error | A177r8 clause 4.4 | [manifest_ratings.mts:208](lib/manifest_ratings.mts#L208) | yes |
| `SI244` | warning | A177r8 clause 4.4 | [manifest_ratings.mts:163](lib/manifest_ratings.mts#L163) | yes |
| `SI245` | warning | ETSI TS 103 285 clause 9.1.2.3 | [manifest_ratings.mts:192](lib/manifest_ratings.mts#L192) | yes |
| `SI246` | information | A177r8 clause 4.4 | [manifest_ratings.mts:132](lib/manifest_ratings.mts#L132) | yes |
| `SL003` | error | A177r8 clause 5.4.1 | [sl_check.mts:3275](lib/sl_check.mts#L3275) | yes |
| `SL004` | error | A177r8 clause 5.5.1 | [sl_check.mts:3263](lib/sl_check.mts#L3263) | yes |
| `SL005:a` | error |  | [schema_checks.mts:291](lib/schema_checks.mts#L291) | yes |
| `SL010` | error |  | [sl_check.mts:3304](lib/sl_check.mts#L3304) | yes |
| `SL016` | error | A177r8 clause 5.2.2 | [sl_check.mts:3331](lib/sl_check.mts#L3331) | yes |
| `SL017` | error | A177r8 clause 4.6.1.1 | [sl_check.mts:3343](lib/sl_check.mts#L3343) | yes |
| `SL025-10a` | warning |  | [slr_check.mts:55](lib/slr_check.mts#L55) | yes |
| `SL025-10b` | warning |  | [slr_check.mts:89](lib/slr_check.mts#L89) | yes |
| `SL025-10c` | error | A177r8 clause 5.3.6.8, table 12h | [slr_check.mts:98](lib/slr_check.mts#L98) | yes |
| `SL025-10d` | error | A177r8 clause 5.3.6.9, table 12i | [slr_check.mts:111](lib/slr_check.mts#L111) | yes |
| `SL025-10f` | warning | A177r8 clause 5.2.4.1 | [slr_check.mts:133](lib/slr_check.mts#L133) | yes |
| `SL025-10g` | error | A177r8 clause 5.3.6.8, table 12h | [slr_check.mts:143](lib/slr_check.mts#L143) | yes |
| `SL025-10i`, `SR082-40i` | warning | A177r8 clause 5.3.6.5 | [slr_check.mts:63](lib/slr_check.mts#L63) | yes |
| `SL025-10j`, `SR082-40j` | warning | A177r8 clause 5.3.6.5 | [slr_check.mts:76](lib/slr_check.mts#L76) | yes |
| `SL025-30` | warning | A177r8 clause 5.5.31, table 37j | [sl_check.mts:3049](lib/sl_check.mts#L3049) | yes |
| `SL032` | error | A177r8 clause 5.5.1, table 14 | [sl_check.mts:3378](lib/sl_check.mts#L3378) | yes |
| `SL040-11` | error |  | [sl_check.mts:936](lib/sl_check.mts#L936) | yes |
| `SL051` | error |  | [sl_check.mts:3409](lib/sl_check.mts#L3409) | yes |
| `SL052` | error | A177r8 clause 5.5.1, table 14 | [sl_check.mts:3411](lib/sl_check.mts#L3411) | yes |
| `SL053` | warning | A177r8 clause 5.5.1, table 14 | [sl_check.mts:3422](lib/sl_check.mts#L3422) | yes |
| `SL060-01` | error | A177r8 clause 7.6.2.3, table 77d | [signature_policies.mts:62](lib/signature_policies.mts#L62) | yes |
| `SL063` | error | A177r8 clause 5.5.25, table 37b | [sl_check.mts:3441](lib/sl_check.mts#L3441) | yes |
| `SL070-14a` | error |  | [sl_check.mts:1114](lib/sl_check.mts#L1114) | yes |
| `SL070-16a` | error |  | [sl_check.mts:1114](lib/sl_check.mts#L1114) | yes |
| `SL070-18b`, `SL080-18b` | warning | A177r8 clause 5.5.7, table 20 | [sl_check.mts:1117](lib/sl_check.mts#L1117) | yes |
| `SL070-20a` | error |  | [sl_check.mts:1114](lib/sl_check.mts#L1114) | yes |
| `SL071` | error | A177r8 clause 5.5.7, table 20 | [sl_check.mts:3468](lib/sl_check.mts#L3468) | yes |
| `SL080-3-41-5`, `SL150-22-5` | warning | A177r8 clause 5.2.6 | [related_material_checks.mts:249](lib/related_material_checks.mts#L249) | yes |
| `SL080-3-41-7`, `SL150-22-7` | error | A177r8 clause 5.2.6 | [related_material_checks.mts:269](lib/related_material_checks.mts#L269) | yes |
| `SL080-3-42` | error |  | [sl_check.mts:1004](lib/sl_check.mts#L1004) | yes |
| `SL080-14a` | error |  | [sl_check.mts:1114](lib/sl_check.mts#L1114) | yes |
| `SL080-16a` | error |  | [sl_check.mts:1114](lib/sl_check.mts#L1114) | yes |
| `SL080-20a` | error |  | [sl_check.mts:1114](lib/sl_check.mts#L1114) | yes |
| `SL110` | error | A177r8 clause 5.2.2 | [sl_check.mts:2485](lib/sl_check.mts#L2485) | yes |
| `SL111` | error | A177r8 clause 5.1.4 | [sl_check.mts:2494](lib/sl_check.mts#L2494) | yes |
| `SL130` | error |  | [sl_check.mts:2511](lib/sl_check.mts#L2511) | yes |
| `SL131` | warning | A177r8 clause 5.5.2, table 15 | [sl_check.mts:2526](lib/sl_check.mts#L2526) | yes |
| `SL132` | error | A177r8 clause 5.6.2.1 | [sl_check.mts:2514](lib/sl_check.mts#L2514) | yes |
| `SL161` | error | A177r8 clause 5.5.2, table 15 | [sl_check.mts:2559](lib/sl_check.mts#L2559) | yes |
| `SL162` | error | A177r8 clause 5.5.2, table 15 | [sl_check.mts:2590](lib/sl_check.mts#L2590) | yes |
| `SL163` | error | A177r8 clause 5.5.2, table 15 and clause 6.11.13, table 77 | [sl_check.mts:2575](lib/sl_check.mts#L2575) | yes |
| `SL164` | error | A177r8 clause 5.5.2, table 15 | [sl_check.mts:2605](lib/sl_check.mts#L2605) | yes |
| `SL165` | warning | A177r8 clause 5.5.2, table 15 | [sl_check.mts:2623](lib/sl_check.mts#L2623) | yes |
| `SL170-10` | error | ETSI TS 102 822-3-1 clause 6.3.4 | [sl_check.mts:1241](lib/sl_check.mts#L1241) | yes |
| `SL170-11` | error | ETSI TS 102 822-3-1 clause 6.3.4 | [sl_check.mts:1253](lib/sl_check.mts#L1253) | yes |
| `SL170-12` | error | A177r8 clause 6.10.5.2, table 42 | [sl_check.mts:1265](lib/sl_check.mts#L1265) | yes |
| `SL170-13` | error | ETSI TS 102 822-3-1 clause 6.3.4 | [sl_check.mts:1278](lib/sl_check.mts#L1278) | yes |
| `SL170-14` | error | ETSI TS 102 822-3-1 clause 6.3.4 | [sl_check.mts:1290](lib/sl_check.mts#L1290) | yes |
| `SL170-15` | error |  | [sl_check.mts:1302](lib/sl_check.mts#L1302) | yes |
| `SL170-21` | error | A177r8 clause 5.5.2, table 15 | [sl_check.mts:1314](lib/sl_check.mts#L1314) | yes |
| `SL170-22` | error | A177r8 clause 5.5.2, table 15 | [sl_check.mts:1325](lib/sl_check.mts#L1325) | yes |
| `SL170-23` | error | A177r8 clause 5.5.2, table 15 | [sl_check.mts:1336](lib/sl_check.mts#L1336) | yes |
| `SL170-24` | error | A177r8 clause 5.5.2, table 15 | [sl_check.mts:1347](lib/sl_check.mts#L1347) | yes |
| `SL170-25` | error | A177r8 clause 5.5.2, table 15 | [sl_check.mts:1358](lib/sl_check.mts#L1358) | yes |
| `SL180` | error | A177r8 clause 5.5.2, table 15 | [sl_check.mts:2650](lib/sl_check.mts#L2650) | yes |
| `SL190-3-42` | error |  | [sl_check.mts:1004](lib/sl_check.mts#L1004) | yes |
| `SL200` | error | A177r8 clause 5.5.2, table 15 | [sl_check.mts:2667](lib/sl_check.mts#L2667) | yes |
| `SL201`, `SL202` | warning | A177r8 clause 6.1 | [sl_check.mts:1070](lib/sl_check.mts#L1070) | yes |
| `SL211-3` | error | A177r8 annex G.2.2 | [extension_check.mts:59](lib/extension_check.mts#L59) | yes |
| `SL221` | error | A177r8 clause 5.5.26, table 37c | [sl_check.mts:2793](lib/sl_check.mts#L2793) | **no** |
| `SL222` | error | A177r8 clause 5.5.26, table 37c | [sl_check.mts:2802](lib/sl_check.mts#L2802) | **no** |
| `SL224a` | error | A177r8 clause 5.5.26, table 37c | [sl_check.mts:2820](lib/sl_check.mts#L2820) | **no** |
| `SL224b` | error | A177r8 clause 5.5.26, table 37c | [sl_check.mts:2830](lib/sl_check.mts#L2830) | **no** |
| `SL225a` | error | A177r8 clause 5.5.26, table 37c | [sl_check.mts:2853](lib/sl_check.mts#L2853) | yes |
| `SL225b` | error | A177r8 clause 5.5.26, table 37c | [sl_check.mts:2864](lib/sl_check.mts#L2864) | yes |
| `SL225c` | error | A177r8 clause 5.5.26, table 37c | [sl_check.mts:2876](lib/sl_check.mts#L2876) | yes |
| `SL227` | error | A177r8 clause 5.5.26, table 37c | [sl_check.mts:2893](lib/sl_check.mts#L2893) | yes |
| `SL230` | error | A177r8 clause 5.5.27, table 37e | [sl_check.mts:2912](lib/sl_check.mts#L2912) | yes |
| `SL231` | error | A177r8 clause 5.5.27, table 37e | [sl_check.mts:2930](lib/sl_check.mts#L2930) | yes |
| `SL232` | error | A177r8 clause 5.5.27, table 37e | [sl_check.mts:2944](lib/sl_check.mts#L2944) | yes |
| `SL233` | error | A177r8 clause 5.5.27, table 37e | [sl_check.mts:2961](lib/sl_check.mts#L2961) | **no** |
| `SL234` | error | A177r8 clause 5.5.27, table 37e | [sl_check.mts:2977](lib/sl_check.mts#L2977) | yes |
| `SL241` | error | A177r8 clause 5.5.12, table 25 | [sl_check.mts:3573](lib/sl_check.mts#L3573) | yes |
| `SL242` | error | A177r8 clause 5.6.2.1 | [sl_check.mts:3583](lib/sl_check.mts#L3583) | yes |
| `SL243` | error | A177r8 clause 5.5.12, table 25 | [sl_check.mts:3595](lib/sl_check.mts#L3595) | yes |
| `SL244` | warning |  | [sl_check.mts:3611](lib/sl_check.mts#L3611) | yes |
| `SL247` | error | A177r8 clause 5.5.12, table 25 | [sl_check.mts:3623](lib/sl_check.mts#L3623) | **no** |
| `SL248` | error | A177r8 clause 5.1.5 | [sl_check.mts:3635](lib/sl_check.mts#L3635) | yes |
| `SL251` | error | A177r8 clause 5.5.28, table 37f | [sl_check.mts:3003](lib/sl_check.mts#L3003) | yes |
| `SL251` | error | A177r8 clause 5.1.5 | [sl_check.mts:3656](lib/sl_check.mts#L3656) | **no** |
| `SL252` | error | A177r8 clause 5.5.28, table 37f | [sl_check.mts:3013](lib/sl_check.mts#L3013) | yes |
| `SL253` | error | A177r8 clause 5.5.28, table 37f | [sl_check.mts:3024](lib/sl_check.mts#L3024) | yes |
| `SL262` | error | A177r8 clause 5.5.12, table 25 | [sl_check.mts:3686](lib/sl_check.mts#L3686) | yes |
| `SL263` | error | A177r8 clause 5.5.10, table 23 | [sl_check.mts:3704](lib/sl_check.mts#L3704) | yes |
| `SL264` | error | A177r8 clause 5.5.10, table 23 | [sl_check.mts:3697](lib/sl_check.mts#L3697) | yes |
| `SL265` | error | A177r8 clause 5.5.29, table 37g | [sl_check.mts:3736](lib/sl_check.mts#L3736) | **no** |
| `SL266` | error | A177r8 clause 5.5.10, table 23 | [sl_check.mts:3726](lib/sl_check.mts#L3726) | yes |
| `SL267` | error | A177r8 clause 5.5.10, table 23 | [sl_check.mts:3730](lib/sl_check.mts#L3730) | yes |
| `SL268` | error | A177r8 clause 5.5.29, table 37g | [sl_check.mts:3749](lib/sl_check.mts#L3749) | **no** |
| `SL270` | warning | A177r8 clause 5.5.2, table 15 | [sl_check.mts:3526](lib/sl_check.mts#L3526) | **no** |
| `SL271` | warning | A177r8 clause 5.5.2, table 15 | [sl_check.mts:3547](lib/sl_check.mts#L3547) | **no** |
| `SL281` | warning | A177r8 clause 5.6.2.1 | [sl_check.mts:3765](lib/sl_check.mts#L3765) | yes |
| `SL282` | warning | A177r8 clause 5.5.1, table 14 | [sl_check.mts:3780](lib/sl_check.mts#L3780) | yes |
| `SL283-1` | warning | A177r8 clause 5.2.12.4 | [sl_check.mts:3793](lib/sl_check.mts#L3793) | **no** |
| `SL283-2` | information | A177r8 clause 5.2.12.4 | [sl_check.mts:3803](lib/sl_check.mts#L3803) | **no** |
| `SL283-3` | information | A177r8 clause 5.2.12.4 | [sl_check.mts:3815](lib/sl_check.mts#L3815) | **no** |
| `SLO001` | error | A177r8 clause 5.3.5, table 12 | [offering_checks.mts:61](lib/offering_checks.mts#L61) | yes |
| `SLO002` | error | A177r8 clause 5.3.5, table 12 | [offering_checks.mts:78](lib/offering_checks.mts#L78) | yes |
| `SLO003` | error | A177r8 clause 4.6.1.1, 4.6.1.4, 5.3.5 | [offering_checks.mts:91](lib/offering_checks.mts#L91) | yes |
| `SR003` | error | A177r8 clause 5.3.1 | [slr_check.mts:513](lib/slr_check.mts#L513) | **no** |
| `SR005` | error | A177r8 clause 5.3.1 | [slr_check.mts:524](lib/slr_check.mts#L524) | **no** |
| `SR005:a` | error |  | [schema_checks.mts:291](lib/schema_checks.mts#L291) | yes |
| `SR010` | error |  | [slr_check.mts:546](lib/slr_check.mts#L546) | **no** |
| `SR051-20-11` | error |  | [schema_checks.mts:194](lib/schema_checks.mts#L194) | yes |
| `SR082-34` | warning | A177r8 clause 5.3.5, table 12 | [slr_check.mts:381](lib/slr_check.mts#L381) | yes |
| `SR082-40a` | warning |  | [slr_check.mts:55](lib/slr_check.mts#L55) | yes |
| `SR082-70` | error | A177r8 clause 5.3.5, table 12 and clause 5.2.2 | [slr_check.mts:471](lib/slr_check.mts#L471) | yes |
| `SR090-1` | error | A179r2 clause 7.2, table 2 | [dvbhb_checks.mts:46](lib/dvbhb_checks.mts#L46) | yes |
| `SR090-2` | error | A179r2 clause 7.2, table 2 | [dvbhb_checks.mts:60](lib/dvbhb_checks.mts#L60) | yes |
| `SR090-3` | warning | A179r2 clause 7.2, table 2 | [dvbhb_checks.mts:74](lib/dvbhb_checks.mts#L74) | yes |
| `T001` | error | A177r8 clause 5.2.2<br>A177r8 clause 6.10.18, table 65a<br>A177r8 clause 6.10.7, table 51<br>CTA-5004-B table 1 |  | yes |
| `TA003` | error | A177r8 clause 6.10.5.6, table 46 | [cg_check.mts:1299](lib/cg_check.mts#L1299) | **no** |
| `TA011` | error | A177r8 clause 6.10.5.6, table 46 | [cg_check.mts:1323](lib/cg_check.mts#L1323) | **no** |
| `TLS001`, `TLS002`, `TLS003`, `TLS004` | error | A177r8 table 77d | [tls_checks.mts:112](lib/tls_checks.mts#L112) | yes |
| `TRAV002` | warning |  | [cg_check.mts:4876](lib/cg_check.mts#L4876) | yes |
| `TRAV003` | warning |  | [cg_check.mts:4896](lib/cg_check.mts#L4896) | yes |
| `TRAV003` | warning |  | [sl_check.mts:3875](lib/sl_check.mts#L3875) | yes |
| `TRAV004` | information |  | [request_handling.mts:233](lib/routes/request_handling.mts#L233) | yes |
| `URL001` | warning | A177r8 clause 6.2.2 | [url_length.mts:39](lib/url_length.mts#L39) | yes |
| `URL002` | warning | A177r8 clause 6.2.2 | [url_length.mts:61](lib/url_length.mts#L61) | yes |
| `VCG001` | error |  | [cg_check.mts:4908](lib/cg_check.mts#L4908) | yes |
| `VCG002` | error |  | [cg_check.mts:4922](lib/cg_check.mts#L4922) | yes |
| `VNN001` | error | A177r8 clause 6.5.4.4 | [cg_check.mts:3236](lib/cg_check.mts#L3236) | **no** |
| `VNN002` | error | A177r8 clause 6.5.4.4 | [cg_check.mts:3244](lib/cg_check.mts#L3244) | **no** |
| `VNN101` | error | A177r8 clause 6.5.4.4 | [cg_check.mts:3194](lib/cg_check.mts#L3194) | **no** |
| `VNN102` | error | A177r8 clause 6.5.4.4 | [cg_check.mts:3203](lib/cg_check.mts#L3203) | **no** |
| `VP001` | error |  | [cg_check.mts:1165](lib/cg_check.mts#L1165) | yes |
| `VP010` | error | A177r8 clause 6.9, table 40 | [cg_check.mts:1196](lib/cg_check.mts#L1196) | yes |
| `VP011`, `VP012`, `VP013`, `VP014` | error | A177r8 clause 6.9, table 40 | [cg_check.mts:1147](lib/cg_check.mts#L1147) | yes |
| `VP011` | error | A177r8 clause 6.9, table 40 | [cg_check.mts:1187](lib/cg_check.mts#L1187) | yes |
| `VP020` | error | A177r8 clause 6.9, table 40 | [cg_check.mts:1216](lib/cg_check.mts#L1216) | yes |
| `VP021` | error | A177r8 clause 6.9, table 40 | [cg_check.mts:1226](lib/cg_check.mts#L1226) | yes |
| `VP022` | error | A177r8 clause 6.9, table 40 | [cg_check.mts:1235](lib/cg_check.mts#L1235) | yes |
| `VP030` | error | A177r8 clause 6.9 | [cg_check.mts:2818](lib/cg_check.mts#L2818) | yes |
| `VP031` | error | A177r8 clause 6.9 | [cg_check.mts:2791](lib/cg_check.mts#L2791) | yes |
| `VPL001` | error |  | [playlist_check.mts:178](lib/playlist_check.mts#L178) | **no** |
| `VPL002` | error |  | [playlist_check.mts:181](lib/playlist_check.mts#L181) | yes |
| `VS012` | error | A177r8 clause 6.10.6, table 50 | [cg_check.mts:4477](lib/cg_check.mts#L4477) | yes |
| `VSL001` | error |  | [sl_check.mts:3887](lib/sl_check.mts#L3887) | **no** |
| `errCode` | error | A177r8 clause 6.10.14, table 60 | [cg_check.mts:948](lib/cg_check.mts#L948) | **no** |
| `errCode` | error | A177r8 clause 5.2.10 | [sl_check.mts:1179](lib/sl_check.mts#L1179) | **no** |
| `instanceServiceID == "dflt" ? ${prefix}031 : ${prefix}032` | error | A177r8 clause 6.10.18, table 65a<br>A177r8 clause 6.10.7, table 51 | [cg_check.mts:4276](lib/cg_check.mts#L4276) | **no** |
| `limited.code` | warning |  | [ait_check.mts:605](lib/ait_check.mts#L605) | **no** |
| `limited.code` | warning |  | [playlist_check.mts:165](lib/playlist_check.mts#L165) | **no** |
| `limited.code` | warning |  | [sl_check.mts:3856](lib/sl_check.mts#L3856) | **no** |
| `refused.code` | warning |  | [ait_check.mts:625](lib/ait_check.mts#L625) | **no** |
| `refused.code` | warning |  | [playlist_check.mts:173](lib/playlist_check.mts#L173) | **no** |
| `${errCode}${isDataURI(element.content) ? "i" : "u"}` | information | A177r8 clause 7.5.1 | [digest_validation.mts:112](lib/digest_validation.mts#L112) | **no** |
| `${errCode}-${errNum}a` | error | … and ETSI TS 102 822-3-1 clause A.22 | [accessibility_attributes_checks.mts:65](lib/accessibility_attributes_checks.mts#L65) | **no** |
| `${errCode}-${errNum}a` | warning | A177r8 clause 4.5.3.2 and ETSI TS 102 796 annex Q | [accessibility_attributes_checks.mts:98](lib/accessibility_attributes_checks.mts#L98) | **no** |
| `${errCode}-${errNum}b` | error | … and ETSI TS 102 822-3-1 clause A.22 | [accessibility_attributes_checks.mts:77](lib/accessibility_attributes_checks.mts#L77) | **no** |
| `${errCode}-${errNum}b` | warning | A177r8 clause 4.5.3.2 and ETSI TS 102 796 annex Q | [accessibility_attributes_checks.mts:111](lib/accessibility_attributes_checks.mts#L111) | **no** |
| `${errCode}-${errNum}b` | error | A177r8 clause 4.5.2.2 | [accessibility_attributes_checks.mts:180](lib/accessibility_attributes_checks.mts#L180) | **no** |
| `${errCode}-${errNum}d` | error | set at run time: `accessibilityClause(elem)` | [accessibility_attributes_checks.mts:242](lib/accessibility_attributes_checks.mts#L242) | **no** |
| `${errCode}-${errNum}e` | error | ETSI TS 102 822-3-1 clause 6.3.5 and ISO/IEC 15938-5 clause B.2.6 | [accessibility_attributes_checks.mts:253](lib/accessibility_attributes_checks.mts#L253) | **no** |
| `${errCode}-${errNum}f` | error | set at run time: `accessibilityClause(elem)` | [accessibility_attributes_checks.mts:265](lib/accessibility_attributes_checks.mts#L265) | **no** |
| `${errCode}-${suffix}d` | warning | A177r8 clause 5.5.7, table 20 | [sl_check.mts:1134](lib/sl_check.mts#L1134) | **no** |
| `${errCode}-01` | error | CTA-5004 table 1<br>CTA-5004-B table 1 | [CMCDv2.mts:216](lib/CMCDv2.mts#L216) | **no** |
| `${errCode}-1` | error | A177r8 clause 6.10.8 | [cg_check.mts:3871](lib/cg_check.mts#L3871) | **no** |
| `${errCode}-1` | error | A177r8 clause 5.5.18.5, table 31 | [sl_check.mts:267](lib/sl_check.mts#L267) | **no** |
| `${errCode}-2` | error |  | [cg_check.mts:108](lib/cg_check.mts#L108) | **no** |
| `${errCode}-2` | error | A177r8 clause 6.10.16, table 62 | [cg_check.mts:3601](lib/cg_check.mts#L3601) | **no** |
| `${errCode}-2` | error | A177r8 clause 6.10.8 | [cg_check.mts:3888](lib/cg_check.mts#L3888) | **no** |
| `${errCode}-2` | error |  | [schema_checks.mts:161](lib/schema_checks.mts#L161) | **no** |
| `${errCode}-2` | fatal |  | [schema_checks.mts:319](lib/schema_checks.mts#L319) | **no** |
| `${errCode}-02` | error | A177r8 clause 7.6.2.3, table 77d | [signature_policies.mts:45](lib/signature_policies.mts#L45) | **no** |
| `${errCode}-2` | error | A177r8 clause 6.10.13, table 59 | [sl_check.mts:911](lib/sl_check.mts#L911) | **no** |
| `${errCode}-2` | error | A177r8 clause 5.3.5, table 12 | [slr_check.mts:236](lib/slr_check.mts#L236) | **no** |
| `${errCode}-2` | error | A177r8 clause 6.10.13, table 59 | [slr_check.mts:259](lib/slr_check.mts#L259) | **no** |
| `${errCode}-3` | error | A177r8 clause 6.10.15, table 61 | [cg_check.mts:757](lib/cg_check.mts#L757) | **no** |
| `${errCode}-3` | error |  | [cg_check.mts:3901](lib/cg_check.mts#L3901) | **no** |
| `${errCode}-3` | error | A177r8 clause 5.2.10 | [multilingual_element.mts:88](lib/multilingual_element.mts#L88) | **no** |
| `${errCode}-04` | error | CTA-5004 table 1 and clause 3.2 item 4<br>CTA-5004-B table 1 and clause 4.1 item 5 | [CMCDv2.mts:250](lib/CMCDv2.mts#L250) | **no** |
| `${errCode}-4` | error | A177r8 clause 6.10.14, table 60 | [cg_check.mts:975](lib/cg_check.mts#L975) | **no** |
| `${errCode}-4` | error | A177r8 clause 6.10.8 | [cg_check.mts:3906](lib/cg_check.mts#L3906) | **no** |
| `${errCode}-5` | error | A177r8 clause 6.10.14, table 60 | [cg_check.mts:984](lib/cg_check.mts#L984) | **no** |
| `${errCode}-6` | error | A177r8 clause 6.10.14, table 60 | [cg_check.mts:1003](lib/cg_check.mts#L1003) | **no** |
| `${errCode}-6` | error | A177r8 clause 5.3.5, table 12 and clause 5.2.6.1 | [slr_check.mts:272](lib/slr_check.mts#L272) | **no** |
| `${errCode}-11` | error | A177r8 clause 6.10.5 | [cg_check.mts:504](lib/cg_check.mts#L504) | **no** |
| `${errCode}-11` | error | A177r8 clause 6.10.5 | [cg_check.mts:641](lib/cg_check.mts#L641) | **no** |
| `${errCode}-11` | error | A177r8 clause 6.10.15, table 61 | [cg_check.mts:801](lib/cg_check.mts#L801) | **no** |
| `${errCode}-11` | fatal |  | [schema_checks.mts:330](lib/schema_checks.mts#L330) | **no** |
| `${errCode}-12` | error | A177r8 clause 5.5.30, table 37h and CTA-5004 clause 2 | [CMCDv2.mts:494](lib/CMCDv2.mts#L494) | **no** |
| `${errCode}-12` | error | A177r8 clause 6.10.5 | [cg_check.mts:516](lib/cg_check.mts#L516) | **no** |
| `${errCode}-12` | error | A177r8 clause 6.10.5 | [cg_check.mts:650](lib/cg_check.mts#L650) | **no** |
| `${errCode}-12` | error | A177r8 clause 6.10.15, table 61 | [cg_check.mts:817](lib/cg_check.mts#L817) | **no** |
| `${errCode}-12` | fatal |  | [schema_checks.mts:336](lib/schema_checks.mts#L336) | **no** |
| `${errCode}-13` | error | A177r8 clause 6.10.5 | [cg_check.mts:528](lib/cg_check.mts#L528) | **no** |
| `${errCode}-13` | error | A177r8 clause 6.10.5 | [cg_check.mts:1526](lib/cg_check.mts#L1526) | **no** |
| `${errCode}-14` | error | A177r8 clause 6.10.5 | [cg_check.mts:673](lib/cg_check.mts#L673) | **no** |
| `${errCode}-14` | error | A177r8 clause 6.10.5 | [cg_check.mts:1534](lib/cg_check.mts#L1534) | **no** |
| `${errCode}-16` | error | A177r8 clause 6.10.14, table 60 | [cg_check.mts:1109](lib/cg_check.mts#L1109) | **no** |
| `${errCode}-16` | error | A177r8 clause 6.10.5 | [cg_check.mts:1556](lib/cg_check.mts#L1556) | **no** |
| `${errCode}-18` | error | A177r8 clause 6.10.5 | [cg_check.mts:576](lib/cg_check.mts#L576) | **no** |
| `${errCode}-19` | error | A177r8 clause 6.10.5 | [cg_check.mts:590](lib/cg_check.mts#L590) | **no** |
| `${errCode}-21` | error | CTA-5004-B clause 2.2 | [CMCDv2.mts:274](lib/CMCDv2.mts#L274) | **no** |
| `${errCode}-21` | error | A177r8 clause 6.10.5 | [cg_check.mts:608](lib/cg_check.mts#L608) | **no** |
| `${errCode}-21` | error | A177r8 clause 6.10.15, table 61 | [cg_check.mts:831](lib/cg_check.mts#L831) | **no** |
| `${errCode}-21` | error |  | [sl_check.mts:943](lib/sl_check.mts#L943) | **no** |
| `${errCode}-22` | error | CTA-5004-B clause 2.2 | [CMCDv2.mts:283](lib/CMCDv2.mts#L283) | **no** |
| `${errCode}-22` | error | A177r8 clause 6.10.15, table 61 | [cg_check.mts:848](lib/cg_check.mts#L848) | **no** |
| `${errCode}-23` | error | A177r8 clause 6.10.13, table 59 | [related_material_checks.mts:144](lib/related_material_checks.mts#L144) | **no** |
| `${errCode}-24` | error | A177r8 clause 6.10.13, table 59 | [related_material_checks.mts:153](lib/related_material_checks.mts#L153) | **no** |
| `${errCode}-31` | error | A177r8 clause 6.10.14, table 60 | [cg_check.mts:1049](lib/cg_check.mts#L1049) | **no** |
| `${errCode}-31` | error |  | [sl_check.mts:963](lib/sl_check.mts#L963) | **no** |
| `${errCode}-31` | error |  | [sl_check.mts:1371](lib/sl_check.mts#L1371) | **no** |
| `${errCode}-31` | error | A177r8 clause 5.3.5, table 12 | [slr_check.mts:336](lib/slr_check.mts#L336) | **no** |
| `${errCode}-32` | error | A177r8 clause 6.10.15, table 61 | [cg_check.mts:895](lib/cg_check.mts#L895) | **no** |
| `${errCode}-32` | error |  | [sl_check.mts:1378](lib/sl_check.mts#L1378) | **no** |
| `${errCode}-32` | error | A177r8 clause 5.3.5, table 12 | [slr_check.mts:352](lib/slr_check.mts#L352) | **no** |
| `${errCode}-33` | error | A177r8 clause 5.5.4, table 16 | [sl_check.mts:982](lib/sl_check.mts#L982) | **no** |
| `${errCode}-33` | error |  | [sl_check.mts:1385](lib/sl_check.mts#L1385) | **no** |
| `${errCode}-33` | error | A177r8 clause 4.6.1.1, table 1c | [slr_check.mts:364](lib/slr_check.mts#L364) | **no** |
| `${errCode}-34` | error |  | [sl_check.mts:1392](lib/sl_check.mts#L1392) | **no** |
| `${errCode}-34` | warning | A177r8 clause 5.3.5, table 12 | [slr_check.mts:392](lib/slr_check.mts#L392) | **no** |
| `${errCode}-35` | error |  | [sl_check.mts:1399](lib/sl_check.mts#L1399) | **no** |
| `${errCode}-35` | error | A177r8 clause 5.3.5, table 12 | [slr_check.mts:405](lib/slr_check.mts#L405) | **no** |
| `${errCode}-50` | error | A177r8 clause 5.3.5, table 12 | [slr_check.mts:451](lib/slr_check.mts#L451) | **no** |
| `${errCode}-51` | error | A177r8 clause 6.10.14, table 60 | [cg_check.mts:1063](lib/cg_check.mts#L1063) | **no** |
| `${errCode}-52` | error | A177r8 clause 6.10.14, table 60 | [cg_check.mts:1072](lib/cg_check.mts#L1072) | **no** |
| `${errCode}-53` | error | A177r8 clause 6.10.14, table 60 | [cg_check.mts:1081](lib/cg_check.mts#L1081) | **no** |
| `${errCode}-54` | error | A177r8 clause 6.10.14, table 60 | [cg_check.mts:1090](lib/cg_check.mts#L1090) | **no** |
| `${errCode}-55` | error | A177r8 clause 6.10.14, table 60 | [cg_check.mts:1099](lib/cg_check.mts#L1099) | **no** |
| `${errCode}-59` | error | A177r8 clause 4.5.2.3 | [accessibility_attributes_checks.mts:428](lib/accessibility_attributes_checks.mts#L428) | **no** |
| `${errCode}a` | error | CTA-5004 clause 2<br>CTA-5004-B clause 2.1 | [CMCDv2.mts:345](lib/CMCDv2.mts#L345) | **no** |
| `${errCode}a` | error | A177r8 annex K.2.1 | [sl_check.mts:289](lib/sl_check.mts#L289) | **no** |
| `${errCode}b` | warning | A177r8 clause 5.5.30, table 37h | [CMCDv2.mts:357](lib/CMCDv2.mts#L357) | **no** |
| `${errCode}c` | warning | A177r8 clause 5.5.30, table 37h | [CMCDv2.mts:368](lib/CMCDv2.mts#L368) | **no** |
| `${errCode}d` | warning | A177r8 clause 5.5.30, table 37h | [CMCDv2.mts:379](lib/CMCDv2.mts#L379) | **no** |
| `${errCode}e` | error | CTA-5004-B clause 2.2 | [CMCDv2.mts:393](lib/CMCDv2.mts#L393) | **no** |
| `${errCode}e` | warning | A177r8 clause 7.5.2 | [digest_validation.mts:86](lib/digest_validation.mts#L86) | **no** |
| `${errCode}e` | error | A177r8 clause 5.2.4.1 | [slr_check.mts:124](lib/slr_check.mts#L124) | **no** |
| `${errCode}f` | error | A177r8 clause 5.5.30, table 37h | [CMCDv2.mts:406](lib/CMCDv2.mts#L406) | **no** |
| `${prefix}006` | error | A177r8 clause 6.10.18, table 65a<br>A177r8 clause 6.10.7, table 51 | [cg_check.mts:4171](lib/cg_check.mts#L4171) | **no** |
| `${prefix}006` | error | A177r8 clause 6.10.18, table 65a<br>A177r8 clause 6.10.7, table 51 | [cg_check.mts:4188](lib/cg_check.mts#L4188) | **no** |
| `${prefix}049` | error | A177r8 clause 6.10.18, table 65a<br>A177r8 clause 6.10.7, table 51 | [cg_check.mts:4358](lib/cg_check.mts#L4358) | **no** |
| `${prefix}051` | error | A177r8 clause 6.10.18, table 65a<br>A177r8 clause 6.10.7, table 51 | [cg_check.mts:4371](lib/cg_check.mts#L4371) | **no** |

## Codes not attributed to a specification clause

These errors, warnings, information and fatal findings cite no specification. Each is for one of these reasons:

- **A reference is still to be found.** These are listed by group in [#242](https://github.com/paulhiggs/dvb-i-tools/issues/242).
- **The finding is not about the content of the document.** Examples are retrieval and traversal findings, server options, and what was not checked.
- **The finding is generic,** such as XSD validation, XML parsing, and the element and attribute tables. Its caller knows the table, but does not pass it on.

| Codes | Type | Message | Where | Raised by the testsuite | Notes |
|---|---|---|---|---|---|
| `AIT001-1`, `MKT015-1`, `SL001-1` | fatal | `Raw XML parsing failed: ${e.message} at char ${e.col}`, line: e.line, key: keys.k_MalformedXML | [schema_checks.mts:317](lib/schema_checks.mts#L317) | yes | |
| `AIT005:2009`, `AIT005:2026`, `CG003:2`, `CG003:3`, `PL005:7`, `SL005:4`, `SL005:6`, `SL005:7` and 5 more | error | ve.message, fragment: lines[ve.line - 1], line: ve.line, key: keys.k_XSDValidation | [schema_checks.mts:225](lib/schema_checks.mts#L225) | yes | |
| `AIT006a` | warning | `the XML AIT uses the old schema ${version.namespace.quote()}${current ? `, which is replaced by ${current.nam | [ait_check.mts:320](lib/ait_check.mts#L320) | yes | |
| `AIT006b` | warning | `the XML AIT schema ${version.namespace.quote()} is in draft state` | [ait_check.mts:328](lib/ait_check.mts#L328) | **no** | |
| `AIT018` | information | `application ${app.orgId}/${app.appId} has no HTTP transport, so it cannot be launched from broadband` | [ait_check.mts:217](lib/ait_check.mts#L217) | yes | |
| `AIT027-1` | information | `the XML AIT was not reached from a service list that defines signature policies, so ${policyId.quote()} is no | [ait_check.mts:279](lib/ait_check.mts#L279) | yes | |
| `AIT027-2` | warning | `${policyId.quote()} is not defined in the service list that refers to this XML AIT` | [ait_check.mts:287](lib/ait_check.mts#L287) | yes | |
| `AIT027-3` | warning | `signature validation is only applicable to secure (https) connections, but the launch location is ${launch.hr | [ait_check.mts:303](lib/ait_check.mts#L303) | yes | |
| `AIT030` | error | `cannot retrieve the XML AIT ${url.quote()}, error=${outcome.error}`, fragment: Location, key: keys.k_Traversa | [ait_check.mts:631](lib/ait_check.mts#L631) | **no** | |
| `AIT031` | error | `error retrieving the XML AIT ${url.quote()} - ${outcome.status} ${outcome.statusText}` | [ait_check.mts:633](lib/ait_check.mts#L633) | yes | |
| `AV051-51-1`, `BD010-1`, `CG081-1`, `OD003-1`, `RMME001-21-1`, `RR003-1`, `SI112-51-1` | error | `Mandatory element ${child.name.elementize()} not specified in ${thisElem}` | [schema_checks.mts:151](lib/schema_checks.mts#L151) | yes | |
| `AV051-74` | warning | `For open signing, same video format shoud be used for ${tva.e_VideoAttributes.elementize()} and ${tva.e_Signi | [accessibility_attributes_checks.mts:479](lib/accessibility_attributes_checks.mts#L479) | yes | |
| `BD001` | error | <BasicDescription> element not specified for <GroupInformation> | [cg_check.mts:1625](lib/cg_check.mts#L1625) | yes | |
| `BD014-30-1`, `GIB041-1`, `VID052-1`, `VP002-1` | error | `${attributeName.attribute(`${qualifiedName}`)} is a required attribute` | [schema_checks.mts:63](lib/schema_checks.mts#L63) | yes | |
| `BD070-10`, `CG011-10`, `PLT010-10` | information | `Element ${childName.elementize()} in ${thisElem} is not included in DVB-I` | [schema_checks.mts:186](lib/schema_checks.mts#L186) | yes | |
| `BE999`, `GIB051` | warning | `${tva.a_serviceIDRef.attribute(elem.name)} ${svcID.quote()} is not a TAG URI` | [cg_check.mts:461](lib/cg_check.mts#L461) | yes | |
| `CG002` | error | `Root element is not ${tva.e_TVAMain.elementize()}` | [cg_check.mts:4669](lib/cg_check.mts#L4669) | yes | |
| `CG004` | error | `unrecognised namespace ${(CG.root as XmlElement).documentNamespace()} for ${tva.e_TVAMain.elementize()}` | [cg_check.mts:4688](lib/cg_check.mts#L4688) | yes | |
| `CG006` | error | `No ${tva.e_ProgramDescription.elementize()} element specified.` | [cg_check.mts:4702](lib/cg_check.mts#L4702) | yes | |
| `CG021` | warning | w |  | yes | |
| `GIB011-3`, `GIB031-3`, `SL011-3`, `SL150-22-4-3`, `VID052-3` | information | `${attribute.attribute()} is profiled out of ${checkElement.name.elementize()}` | [schema_checks.mts:89](lib/schema_checks.mts#L89) | yes | |
| `GIM004-1` | error | `${attrName.attribute(`${elem.parent?.name}.${elem.name}`)} must be ${allowed.join(" or ")}` | [cg_check.mts:102](lib/cg_check.mts#L102) | yes | |
| `I1` | information | i |  | yes | |
| `ID061` | error | restart <Genre> is only permitted for the current ("now") program | [cg_check.mts:3844](lib/cg_check.mts#L3844) | yes | |
| `ID062` | error | restart <RelatedMaterial> is only permitted for the current ("now") program | [cg_check.mts:3845](lib/cg_check.mts#L3845) | yes | |
| `IMG001` | error | `${where} could not be retrieved: ${original.error}`, fragment: MediaUri, key: IMAGE_KEY | [image_checks.mts:221](lib/image_checks.mts#L221) | yes | |
| `IMG002` | error | `${where} could not be retrieved: ${original.status} ${original.statusText}`, fragment: MediaUri, key: IMAGE_K | [image_checks.mts:222](lib/image_checks.mts#L222) | yes | |
| `IMG003` | warning | `${where} is served with Content-Type ${original.contentType.quote()}, but ${tva.a_contentType.attribute(tva.e | [image_checks.mts:236](lib/image_checks.mts#L236) | yes | |
| `IMG014` | warning | `${where} did not arrive within ${currentFetchPolicy().imageTimeout} ms` | [image_checks.mts:213](lib/image_checks.mts#L213) | yes | |
| `IMG015` | information | `${where} took ${Math.round(original.elapsedMs)} ms to arrive, longer than the ${currentFetchPolicy().timeout} | [image_checks.mts:227](lib/image_checks.mts#L227) | yes | |
| `IMG016` | error | `the pixels of ${where} cannot be decoded: ${pixels.problem}` | [image_checks.mts:179](lib/image_checks.mts#L179) | yes | |
| `IMG020` | error | `${where} (a ${name}) is ${image.width}x${image.height}, but the market ${market} requires ${required.height = | [market_checks.mts:148](lib/market_checks.mts#L148) | yes | |
| `IMG021` | warning | `${where} (a ${name}) is ${image.size} bytes, but the market ${market} recommends at most ${required.maxBytes} | [market_checks.mts:156](lib/market_checks.mts#L156) | yes | |
| `IMG022` | information | `the dimensions and file size of the image are not checked against the market ${market}, as ${why}` | [image_validator.mts:210](lib/image_validator.mts#L210) | yes | |
| `IMG023` | information | "the scaling of the image is not checked, as it is a file: it is checked for the URL of an image" | [image_validator.mts:149](lib/image_validator.mts#L149) | yes | |
| `IMG024` | warning | `${where} (a ${name}) is ${image.width}x${image.height}, but the market ${market} recommends the aspect ratio  | [market_checks.mts:165](lib/market_checks.mts#L165) | yes | |
| `MKT001` | error | `${revision.label} is not permitted for the market ${market.id} (permitted: ${permittedList(market)}), so the  | [market_checks.mts:66](lib/market_checks.mts#L66) | yes | |
| `MKT001` | error | `the TV-Anytime revision of this document is not used by an A177 revision permitted for the market ${market.id | [market_checks.mts:89](lib/market_checks.mts#L89) | yes | |
| `MKT002` | error | `service ${thisServiceId.quote()} has no service logo in its ${dvbi.e_Service.elementize()}, which the market  | [market_checks.mts:305](lib/market_checks.mts#L305) | yes | |
| `MKT003` | error | `${message}, the market ${market} requires ${digits} digits`, fragment, key: MARKET_KEY | [market_checks.mts:198](lib/market_checks.mts#L198) | yes | |
| `MKT003` | error | `the postcode range starts at ${from.quote()}, after its end ${to.quote()}`, fragment: PostcodeRange, key: MAR | [market_checks.mts:209](lib/market_checks.mts#L209) | yes | |
| `MKT004` | error | `${dvbi.e_DVBSDeliveryParameters.elementize()} has no ${missing.map((m) => m.elementize()).join(", ")}, which  | [market_checks.mts:232](lib/market_checks.mts#L232) | yes | |
| `MKT005` | error | contentType == null | [market_checks.mts:327](lib/market_checks.mts#L327) | yes | |
| `MKT006` | error | `the linked application ${AppType.quote()} is ${contentType ? `of type ${contentType.quote()}` : `given withou | [market_checks.mts:350](lib/market_checks.mts#L350) | yes | |
| `MKT007` | error | `the XML AIT of the linked application ${linkedApplicationType.quote()} has no HbbTV application (${mhp.e_Othe | [market_checks.mts:370](lib/market_checks.mts#L370) | yes | |
| `MKT008`, `MKT009`, `MKT011`, `MKT012` | error | `service ${thisServiceId.quote()} has no ${missing}, which the market ${currentRequest().market} requires` | [market_checks.mts:380](lib/market_checks.mts#L380) | yes | |
| `MKT010` | error | `a ${dvbi.e_ServiceInstance.elementize()}${priority ? ` (priority ${priority})` : ""} of service ${thisService | [market_checks.mts:434](lib/market_checks.mts#L434) | yes | |
| `MKT013` | error | `the ${dvbi.e_LCNTable.elementize()}${regions.length > 0 ? ` for ${regions.join(", ")}` : ""} has no ${dvbi.e_ | [market_checks.mts:453](lib/market_checks.mts#L453) | yes | |
| `MKT014` | error | `service ${id.quote()} has a service logo, but none in the image variant ${variant.quote()}${inVariant.has(id) | [sl_check.mts:3163](lib/sl_check.mts#L3163) | yes | |
| `MKT015` | error | `the service list requested with the image variant ${variant.quote()} (${url}) ${reason}, but the market ${mar | [sl_check.mts:3148](lib/sl_check.mts#L3148) | yes | |
| `MKT015-10`, `SL001-10` | fatal | `XML format failed: ${formatterReason(err)}`, key: keys.k_MalformedXML | [schema_checks.mts:324](lib/schema_checks.mts#L324) | yes | |
| `MKT016` | error | `the service logo ${logo} of service ${id.quote()} in the image variant ${variant.quote()} could not be retrie | [sl_check.mts:3189](lib/sl_check.mts#L3189) | yes | |
| `MKT017` | warning | `the DVB-T ${dvbi.a_origNetId.attribute(dvbi.e_DVBTriplet)} is ${id} (${hexId(id)}), but the market ${currentR | [market_checks.mts:257](lib/market_checks.mts#L257) | yes | |
| `MKT018` | warning | `a ${dvbi.e_ServiceInstance.elementize()} of service ${thisServiceId.quote()} has ${name.elementize()}, but th | [market_checks.mts:279](lib/market_checks.mts#L279) | yes | |
| `NN003` | error | `${tva.e_GroupInformation.elementize()} not processed for this request type` | [cg_check.mts:3287](lib/cg_check.mts#L3287) | **no** | |
| `OD004` | error | `requestType=${requestType} is not valid for ${OnDemandProgram.name}` | [cg_check.mts:3992](lib/cg_check.mts#L3992) | **no** | |
| `OD022-1`, `OD032-1`, `PL014-1`, `RMPSI001-26-1` | information | "document type does not define signature policies, and was not reached from a service list that does. ID check | [resource_checks.mts:156](lib/resource_checks.mts#L156) | yes | |
| `PI021-2` | error | `${attribute.name.attribute()} is not permitted in ${qualifiedName}` | [schema_checks.mts:78](lib/schema_checks.mts#L78) | yes | |
| `PI101` | error | `${tva.e_ProgramInformationTable.elementize()} not specified in ${ProgramDescription.name.elementize()}, line: | [cg_check.mts:2058](lib/cg_check.mts#L2058) | yes | |
| `PI110` | error | `number of items (${cnt}) in the ${tva.e_ProgramInformationTable.elementize()} does not match ${tva.a_numOfIte | [cg_check.mts:2078](lib/cg_check.mts#L2078) | **no** | |
| `PL005:a` | error | schema version is out of date | [schema_checks.mts:291](lib/schema_checks.mts#L291) | yes | |
| `PL010` | error | `Unsupported namespace ${ns.quote()}` | [playlist_check.mts:125](lib/playlist_check.mts#L125) | **no** | |
| `PL012` | error | invalid URL "not a URL" value specified for <PlaylistEntry> | [playlist_check.mts:139](lib/playlist_check.mts#L139) | yes | |
| `PL014-2`, `SA021-2`, `SI020-32-7-2`, `SI026-2`, `SI177-2`, `SL040-10-7-2`, `SL080-14c-2`, `SL080-18c-2` and 3 more | warning | `${policyId.quote()} is not defined in ${inherited ? "the service list that refers to this document" : "this d | [resource_checks.mts:168](lib/resource_checks.mts#L168) | yes | |
| `PL014-3`, `SA021-3`, `SL040-10-7-3`, `SR082-37-3` | warning | "Signature validation is only applicable to secure (https) connections" | [resource_checks.mts:177](lib/resource_checks.mts#L177) | yes | |
| `PLT020` | error | `A ${tva.e_Schedule.elementize()} element with ${tva.a_serviceIDRef.attribute()}=${thisServiceIdRef.quote()} i | [cg_check.mts:4587](lib/cg_check.mts#L4587) | **no** | |
| `PLT021` | error | `number of items (${cntODP + cntBE + cntSE}) in the ${tva.e_ProgramLocationTable.elementize()} does not match  | [cg_check.mts:4599](lib/cg_check.mts#L4599) | **no** | |
| `PLT022` | error | `CRID ${programCRID.quote()} specified in ${tva.e_ProgramInformationTable.elementize()} is not specified in ${ | [cg_check.mts:4621](lib/cg_check.mts#L4621) | yes | |
| `REQ001` | information | `the URL that this document was requested with is not known (it was sent without url=, or uploaded without Req | [request_checks.mts:37](lib/request_checks.mts#L37) | yes | |
| `REQ002` | warning | `the request type ${requestType.quote()} does not match the URL that the document was requested with (${docume | [cg_check.mts:2478](lib/cg_check.mts#L2478) | yes | |
| `RMME001-10`, `RMPSI001-10` | error | `${tva.a_href.attribute(tva.e_HowRelated)}=${hrHref.quote()} is not valid for this use` | [related_material_checks.mts:95](lib/related_material_checks.mts#L95) | yes | |
| `SA004` | error | `invalid URL ${MediaUri.content.quote()} specified for ${MediaUri.name.elementize()}` | [sl_check.mts:785](lib/sl_check.mts#L785) | **no** | |
| `SA014` | error | `URL ${MediaUri.content.quote()} contains non-ASCII characters in ${MediaUri.name.elementize()}` | [sl_check.mts:778](lib/sl_check.mts#L778) | **no** | |
| `SI021` | error | "only a single service control application can be signalled in a service instance" | [sl_check.mts:1589](lib/sl_check.mts#L1589) | yes | |
| `SI153` | error | DVB-C delivery parameters not specified for service instance in service "tag:dvb.org,2026:dvb-t:1" | [sl_check.mts:2059](lib/sl_check.mts#L2059) | yes | |
| `SI160` | warning | Element <SourceType> in <ServiceInstance> is deprecated since A177r1 | [sl_check.mts:2141](lib/sl_check.mts#L2141) | yes | |
| `SI179-100`, `SI237-100`, `SL211-100`, `SR082-40h-100`, `SR089-100` | warning | `extension ${extn_extensionName.quote()} is not known to this tool` | [extension_check.mts:70](lib/extension_check.mts#L70) | yes | |
| `SI183` | warning | Element <TargetCountry> in <DVBTDeliveryParameters> is deprecated since A177r6 | [sl_check.mts:2267](lib/sl_check.mts#L2267) | yes | |
| `SI192` | warning | Element <TargetCountry> in <DVBCDeliveryParameters> is deprecated since A177r6 | [sl_check.mts:2287](lib/sl_check.mts#L2287) | yes | |
| `SL005:a` | error | schema version is out of date | [schema_checks.mts:291](lib/schema_checks.mts#L291) | yes | |
| `SL010` | error | `Unsupported namespace ${ns.quote()}.` | [sl_check.mts:3304](lib/sl_check.mts#L3304) | yes | |
| `SL025-10a` | warning | Attribute DVBTDelivery@originalNetworkID is deprecated since A177r6 | [slr_check.mts:55](lib/slr_check.mts#L55) | yes | |
| `SL025-10b` | warning | Attribute DVBSDelivery@originalNetworkID is deprecated since A177r6 | [slr_check.mts:89](lib/slr_check.mts#L89) | yes | |
| `SL040-11` | error | invalid @href="urn:dvb:metadata:cs:LinkedApplicationCS:2019:1.1" specified for <RelatedMaterial> in service li | [sl_check.mts:936](lib/sl_check.mts#L936) | yes | |
| `SL051` | error | service list has an unspecified <TargetRegion> "London" | [sl_check.mts:3409](lib/sl_check.mts#L3409) | yes | |
| `SL070-14a` | error | invalid URL "https:somewhere" value specified for <ScheduleInfoEndpoint> | [sl_check.mts:1114](lib/sl_check.mts#L1114) | yes | |
| `SL070-16a` | error | invalid URL "Not Here" value specified for <ProgramInfoEndpoint> | [sl_check.mts:1114](lib/sl_check.mts#L1114) | yes | |
| `SL070-20a` | error | invalid URL "urn:somewhere" value specified for <MoreEpisodesEndpoint> | [sl_check.mts:1114](lib/sl_check.mts#L1114) | yes | |
| `SL080-3-42` | error | invalid @href="urn:dvb:metadata:cs:HowRelatedCS:2021:1001.2" specified for <RelatedMaterial> in ServiceList.Co | [sl_check.mts:1004](lib/sl_check.mts#L1004) | yes | |
| `SL080-14a` | error | invalid URL "~~SERVER~~/backend/schedule.php" value specified for <ScheduleInfoEndpoint> | [sl_check.mts:1114](lib/sl_check.mts#L1114) | yes | |
| `SL080-16a` | error | invalid URL "~~SERVER~~/backend/program_information.php" value specified for <ProgramInfoEndpoint> | [sl_check.mts:1114](lib/sl_check.mts#L1114) | yes | |
| `SL080-20a` | error | invalid URL "~~SERVER~~/backend/more_episodes.php" value specified for <MoreEpisodesEndpoint> | [sl_check.mts:1114](lib/sl_check.mts#L1114) | yes | |
| `SL130` | error | service "tag:dvb.org,2025-05:svc1" has an unspecified <TargetRegion> "London" | [sl_check.mts:2511](lib/sl_check.mts#L2511) | yes | |
| `SL170-15` | error | `${tva.a_length.attribute()}=${synopsisLength.quote()} is not permitted in ${ElementName.elementize()}` | [sl_check.mts:1302](lib/sl_check.mts#L1302) | yes | |
| `SL190-3-42` | error | invalid @href="urn:dvb:metadata:cs:HowRelatedCS:2021:1001.2" specified for <RelatedMaterial> in <ContentGuideS | [sl_check.mts:1004](lib/sl_check.mts#L1004) | yes | |
| `SL244` | warning | Element <SubscriptionPackage> in <LCNTable> is deprecated since A177r5 | [sl_check.mts:3611](lib/sl_check.mts#L3611) | yes | |
| `SR005:a` | error | schema version is out of date | [schema_checks.mts:291](lib/schema_checks.mts#L291) | yes | |
| `SR010` | error | `Unsupported namespace ${(SLR.root as XmlElement).documentNamespace().quote()}` | [slr_check.mts:546](lib/slr_check.mts#L546) | **no** | |
| `SR051-20-11` | error | `Element ${childName.elementize()} is not permitted in ${thisElem}`, key: "element not allowed" | [schema_checks.mts:194](lib/schema_checks.mts#L194) | yes | |
| `SR082-40a` | warning | Attribute DVBTDelivery@originalNetworkID is deprecated since A177r6 | [slr_check.mts:55](lib/slr_check.mts#L55) | yes | |
| `TRAV002` | warning | limited.message | [cg_check.mts:4876](lib/cg_check.mts#L4876) | yes | |
| `TRAV003` | warning | refused.message | [cg_check.mts:4896](lib/cg_check.mts#L4896) | yes | |
| `TRAV003` | warning | refused.message | [sl_check.mts:3875](lib/sl_check.mts#L3875) | yes | |
| `TRAV004` | information | "traversal was requested, but is not allowed on this server (it is started without --allow_traversal), so refe | [request_handling.mts:233](lib/routes/request_handling.mts#L233) | yes | |
| `VCG001` | error | `cannot traverse into ${Location.content}, error=${error}` | [cg_check.mts:4908](lib/cg_check.mts#L4908) | yes | |
| `VCG002` | error | error with "http://127.0.0.1:57248/schedule" - 404 Not Found | [cg_check.mts:4922](lib/cg_check.mts#L4922) | yes | |
| `VP001` | error | <HowRelated> element not specified for <RelatedMaterial> in More Episodes | [cg_check.mts:1165](lib/cg_check.mts#L1165) | yes | |
| `VPL001` | error | `cannot traverse into ${Location.content}, error=${error}`, fragment: Location, key: keys.k_Traversal | [playlist_check.mts:178](lib/playlist_check.mts#L178) | **no** | |
| `VPL002` | error | `error with ${Location.content.quote()} - ${resp.status} ${resp.statusText}`, fragment: Location, key: keys.k_ | [playlist_check.mts:181](lib/playlist_check.mts#L181) | yes | |
| `VSL001` | error | `cannot traverse into ${Location.content}, error=${error}` | [sl_check.mts:3887](lib/sl_check.mts#L3887) | **no** | |
| `limited.code` | warning | limited.message, fragment: Location, key: keys.k_Traversal | [ait_check.mts:605](lib/ait_check.mts#L605) | **no** | |
| `limited.code` | warning | limited.message, fragment: Location, key: keys.k_Traversal | [playlist_check.mts:165](lib/playlist_check.mts#L165) | **no** | |
| `limited.code` | warning | limited.message | [sl_check.mts:3856](lib/sl_check.mts#L3856) | **no** | |
| `refused.code` | warning | refused.message, fragment: Location, key: keys.k_Traversal | [ait_check.mts:625](lib/ait_check.mts#L625) | **no** | |
| `refused.code` | warning | refused.message, fragment: Location, key: keys.k_Traversal | [playlist_check.mts:173](lib/playlist_check.mts#L173) | **no** | |
| `${errCode}-2` | error | `${attrName.attribute()} must be specified for ${elem.parent?.name}.${elem.name}` | [cg_check.mts:108](lib/cg_check.mts#L108) | **no** | |
| `${errCode}-2` | error | `Cardinality of ${child.name.elementize()} in ${thisElem} is not in the range ${min}..${max == Infinity ? "unb | [schema_checks.mts:161](lib/schema_checks.mts#L161) | **no** | |
| `${errCode}-2` | fatal | `Raw XML parsing failed: ${errorMessage(err)}`, key: keys.k_MalformedXML | [schema_checks.mts:319](lib/schema_checks.mts#L319) | **no** | |
| `${errCode}-3` | error | `${node.name.elementize()}=${node.content.quote()} is not a valid URL`, key:"invalid URL", fragment:node | [cg_check.mts:3901](lib/cg_check.mts#L3901) | **no** | |
| `${errCode}-11` | fatal | `XML parsing failed: ${errorMessage(err)}`, key: keys.k_MalformedXML | [schema_checks.mts:330](lib/schema_checks.mts#L330) | **no** | |
| `${errCode}-12` | fatal | "XML document is empty", key: keys.k_MalformedXML | [schema_checks.mts:336](lib/schema_checks.mts#L336) | **no** | |
| `${errCode}-21` | error | `${HowRelated_href.quote()} not permitted for ${documentNamespace.quote()} in ${Location}` | [sl_check.mts:943](lib/sl_check.mts#L943) | **no** | |
| `${errCode}-31` | error | `${HowRelated_href.quote()} not permitted for ${documentNamespace.quote()} in ${Location}` | [sl_check.mts:963](lib/sl_check.mts#L963) | **no** | |
| `${errCode}-31` | error | requiredSynopsisError(ElementName, tva.SYNOPSIS_BRIEF_LABEL) | [sl_check.mts:1371](lib/sl_check.mts#L1371) | **no** | |
| `${errCode}-32` | error | requiredSynopsisError(ElementName, tva.SYNOPSIS_SHORT_LABEL) | [sl_check.mts:1378](lib/sl_check.mts#L1378) | **no** | |
| `${errCode}-33` | error | requiredSynopsisError(ElementName, tva.SYNOPSIS_MEDIUM_LABEL) | [sl_check.mts:1385](lib/sl_check.mts#L1385) | **no** | |
| `${errCode}-34` | error | requiredSynopsisError(ElementName, tva.SYNOPSIS_LONG_LABEL) | [sl_check.mts:1392](lib/sl_check.mts#L1392) | **no** | |
| `${errCode}-35` | error | requiredSynopsisError(ElementName, tva.SYNOPSIS_EXTENDED_LABEL) | [sl_check.mts:1399](lib/sl_check.mts#L1399) | **no** | |

## Findings that the testsuite does not raise

These places in the code report a finding that no test document causes, so the finding is not tested. A place may also be unreachable.

| Code | Type | Reference | Message | Where | Notes |
|---|---|---|---|---|---|
| `AIT006b` | warning |  | `the XML AIT schema ${version.namespace.quote()} is in draft state` | [ait_check.mts:328](lib/ait_check.mts#L328) | |
| `AIT030` | error |  | `cannot retrieve the XML AIT ${url.quote()}, error=${outcome.error}`, fragment: Location, key: keys.k_Traversa | [ait_check.mts:631](lib/ait_check.mts#L631) | |
| `AR013` | error | A177r8 clause 5.6.2.1, table 38 | `${dvbi.a_regionID.attribute()} is required` | [sl_check.mts:580](lib/sl_check.mts#L580) | |
| `AR020` | error | A177r8 clause 5.6.2.1, table 38 | `${dvbi.a_regionID.attribute()} is required` | [sl_check.mts:608](lib/sl_check.mts#L608) | |
| `AR021` | error | A177r8 clause 5.6.2.1, table 38 | `Duplicate ${dvbi.a_regionID.attribute()} ${displayRegionID}` | [sl_check.mts:591](lib/sl_check.mts#L591) | |
| `AV007` | error | A177r8 clause 6.10.10, table 56 | CStermUsage(Coding_val, `${tva.e_AudioAttributes}.${tva.e_Coding}`, true) | [cg_check.mts:3360](lib/cg_check.mts#L3360) | |
| `AV012` | error | A177r8 clause 6.10.10, table 56 | `${tva.e_AudioAttributes}.${tva.e_MixType} is not valid` | [cg_check.mts:3378](lib/cg_check.mts#L3378) | |
| `AV014` | error | A177r8 clause 6.11.3, table 67 | `${tva.a_purpose.attribute(tva.e_AudioLanguage)} is not valid` | [cg_check.mts:3396](lib/cg_check.mts#L3396) | |
| `AV042` | error | A177r8 clause 6.10.9, table 55 | `${tva.a_href.attribute(`${tva.e_CaptioningAttributes}.${tva.e_Coding}`)} is not valid - should be DVB (bitmap | [cg_check.mts:3465](lib/cg_check.mts#L3465) | |
| `CD001` | error | A177r8 clause 5.5.18.6, table 32 | `Only a single ${dvbi.e_CMCD} element with ${dvbi.a_CMCDversion.attribute()}=${CMCDversion} is permitted` | [CMCDv2.mts:571](lib/CMCDv2.mts#L571) | |
| `CD002` | error | A177r8 clause 5.5.30, table 37h | `Only CMCD version${list_versions(supported_CMCD_versions)} supported, got (${CMCDversion})` | [CMCDv2.mts:582](lib/CMCDv2.mts#L582) | |
| `GI014` | error | A177r8 clause 6.10.17 | `${tva.e_GroupType.elementize()} is required in ${GroupInformation.name.elementize()}` | [cg_check.mts:2919](lib/cg_check.mts#L2919) | |
| `GI111` | error | A177r8 clause 6.8.2.3, 6.8.3.3 | `only a single ${CATEGORY_GROUP_NAME} can be present in ${tva.e_GroupInformationTable.elementize()}` | [cg_check.mts:2973](lib/cg_check.mts#L2973) | |
| `GI114` | error | A177r8 clause 6.7.3 | `only one ${tva.e_GroupInformation.elementize()} element is premitted for this request type` | [cg_check.mts:3015](lib/cg_check.mts#L3015) | |
| `GIB046` | error | A177r8 clause 6.10.17.2, table 63 | `${GroupInformation.name} requires a ${tva.e_MemberOf.elementize()} element referring to the ${CATEGORY_GROUP_ | [cg_check.mts:2256](lib/cg_check.mts#L2256) | |
| `GIC112` | error | A177r8 clause 6.8.4.3 | `only a single Contents group (a ${tva.e_GroupInformation} without a ${tva.e_MemberOf} child element) can be p | [cg_check.mts:3071](lib/cg_check.mts#L3071) | |
| `GIC115` | error | A177r8 clause 6.8.4.3 | `a Contents group (a ${tva.e_GroupInformation} element without a ${tva.e_MemberOf} child element) must be spec | [cg_check.mts:3084](lib/cg_check.mts#L3084) | |
| `GIM001` | error | A177r8 clause 6.10.17.4, table 65 | `${CATEGORY_GROUP_NAME} should not be specified for this request type` | [cg_check.mts:2332](lib/cg_check.mts#L2332) | |
| `GIM012` | error | A177r8 clause 6.10.17.4, table 65 | `${tva.e_GroupType}@xsi:${tva.a_type} must be ${tva.t_ProgramGroupTypeType.quote()}` | [cg_check.mts:2361](lib/cg_check.mts#L2361) | |
| `GIM013` | error | A177r8 clause 6.10.17.4, table 65 | `${tva.a_value.attribute(tva.e_GroupType)} must be ${tva.v_otherCollection.quote()}` | [cg_check.mts:2370](lib/cg_check.mts#L2370) | |
| `GIM014` | error | A177r8 clause 6.10.17.4, table 65 | `${tva.e_GroupType.elementize()} is required in ${GroupInformation.name.elementize()}` | [cg_check.mts:2378](lib/cg_check.mts#L2378) | |
| `GIS011` | error | A177r8 clause 6.10.17.3, table 64 | `${tva.a_groupId.attribute(GroupInformation.name)} value ${groupId.quote()} is not valid for this request type | [cg_check.mts:2288](lib/cg_check.mts#L2288) | |
| `GIS015` | error | A177r8 clause 6.10.17.3, table 64 | `${tva.a_numOfItems.attribute(GroupInformation.name)} is required for this request type` | [cg_check.mts:2300](lib/cg_check.mts#L2300) | |
| `ID009` | error | A177r8 clause 6.10.16, table 62 | `${tva.a_serviceInstanceID.attribute()} should not be empty is specified` | [cg_check.mts:3666](lib/cg_check.mts#L3666) | |
| `ID012` | error | A177r8 clause 6.10.16, table 62 | `first ${elementize(`${InstanceDescription.name}.${tva.e_Genre}`)} must contain a media or fepg availability i | [cg_check.mts:3689](lib/cg_check.mts#L3689) | |
| `ID014` | error | A177r8 clause 6.10.16, table 62 | `second ${elementize(`${InstanceDescription.name}.${tva.e_Genre}`)} must contain a media or fepg availability  | [cg_check.mts:3701](lib/cg_check.mts#L3701) | |
| `ID015-1` | error | A177r8 clause 6.10.16, table 62 | `${elementize(`${InstanceDescription.name}.${tva.e_Genre}`)} elements must indicate different availabilities` | [cg_check.mts:3712](lib/cg_check.mts#L3712) | |
| `ID033` | error | A177r8 clause 6.10.16, table 62 | `invalid ${tva.e_SignLanguage.elementize()} ${SignLanguage.content.quote()} in ${InstanceDescription.name.elem | [cg_check.mts:3769](lib/cg_check.mts#L3769) | |
| `MB021` | error | A177r8 clause 6.10.5.6, table 46 | `a ${tva.e_RelatedMaterial.elementize()} element signalling the Template XML AIT must be specified for a Box S | [cg_check.mts:1387](lib/cg_check.mts#L1387) | |
| `MB022` | error | A177r8 clause 6.10.5.6, table 46 | `only one ${tva.e_RelatedMaterial.elementize()} element signalling the Template XML AIT can be specified for a | [cg_check.mts:1395](lib/cg_check.mts#L1395) | |
| `MB023` | error | A177r8 clause 6.10.5.6, table 46 | `only one ${tva.e_RelatedMaterial.elementize()} element signalling the promotional still image can be specifie | [cg_check.mts:1403](lib/cg_check.mts#L1403) | |
| `NN001` | error | A177r8 clause 6.5.4.4 | `${tva.e_GroupInformationTable.elementize()} not specified in ${ProgramDescription.name.elementize()}` | [cg_check.mts:3267](lib/cg_check.mts#L3267) | |
| `NN003` | error |  | `${tva.e_GroupInformation.elementize()} not processed for this request type` | [cg_check.mts:3287](lib/cg_check.mts#L3287) | |
| `OD004` | error |  | `requestType=${requestType} is not valid for ${OnDemandProgram.name}` | [cg_check.mts:3992](lib/cg_check.mts#L3992) | |
| `OD010` | error | A177r8 clause 6.10.8 | `${tva.a_crid.attribute(`${OnDemandProgram.name}.${tva.e_Program}`)} is not a CRID URI` | [cg_check.mts:4010](lib/cg_check.mts#L4010) | |
| `OD070` | error | A177r8 clause 6.10.8.2, table 52 | `${OnDemandProgram.name}.${tva.e_DeliveryMode} must be ${tva.DELIVERY_MODE_STREAMING.quote()}` | [cg_check.mts:4096](lib/cg_check.mts#L4096) | |
| `PI012` | error | A177r8 clause 6.10.4, table 41 | `${tva.a_programId.attribute(ProgramInformation.name)}=${programCRID.quote()} is already used` | [cg_check.mts:1901](lib/cg_check.mts#L1901) | |
| `PI032` | error | A177r8 clause 6.10.4, table 41 | `${tva.a_crid.attribute( | [cg_check.mts:1951](lib/cg_check.mts#L1951) | |
| `PI043` | error | A177r8 clause 6.10.4, table 41 | `${attribute(`xsi:${tva.a_type}`)} must be ${tva.t_MemberOfType.quote()} for ${ProgramInformation.name}.${tva. | [cg_check.mts:1979](lib/cg_check.mts#L1979) | |
| `PI046` | error | A177r8 clause 6.10.4, table 41 | `${tva.a_index.attribute(tva.e_MemberOf)}=${index} is in use by another ${ProgramInformation.name} element` | [cg_check.mts:2013](lib/cg_check.mts#L2013) | |
| `PI110` | error |  | `number of items (${cnt}) in the ${tva.e_ProgramInformationTable.elementize()} does not match ${tva.a_numOfIte | [cg_check.mts:2078](lib/cg_check.mts#L2078) | |
| `PL003` | error | A177r8 clause 5.4.1 | `namespace is not provided for ${dvbi.e_Playlist.elementize()}` | [playlist_check.mts:101](lib/playlist_check.mts#L101) | |
| `PL010` | error |  | `Unsupported namespace ${ns.quote()}` | [playlist_check.mts:125](lib/playlist_check.mts#L125) | |
| `PLT020` | error |  | `A ${tva.e_Schedule.elementize()} element with ${tva.a_serviceIDRef.attribute()}=${thisServiceIdRef.quote()} i | [cg_check.mts:4587](lib/cg_check.mts#L4587) | |
| `PLT021` | error |  | `number of items (${cntODP + cntBE + cntSE}) in the ${tva.e_ProgramLocationTable.elementize()} does not match  | [cg_check.mts:4599](lib/cg_check.mts#L4599) | |
| `PLT023` | error | A177r8 clause 6.6.2 | `The ${tva.e_ProgramLocationTable.elementize()} may only contain a single OnDemandProgram element representing | [cg_check.mts:4609](lib/cg_check.mts#L4609) | |
| `PT015` | error | A177r8 clause 6.6.2 | `The ${tva.e_ProgramLocationTable.elementize()} may not contain both ${tva.e_Schedule.elementize()} and ${tva. | [cg_check.mts:4553](lib/cg_check.mts#L4553) | |
| `SA003` | error | A177r8 clause 5.2.3.1, table 7 | `${tva.a_contentType.attribute()} ${MediaUri_contentType.quote()} is not supported application type for ${tva. | [sl_check.mts:768](lib/sl_check.mts#L768) | |
| `SA004` | error |  | `invalid URL ${MediaUri.content.quote()} specified for ${MediaUri.name.elementize()}` | [sl_check.mts:785](lib/sl_check.mts#L785) | |
| `SA005` | error | A177r8 clause 5.2.3.1 | `${tva.e_MediaUri.elementize()} not specified for application ${tva.e_MediaLocator.elementize()} in ${Location | [sl_check.mts:805](lib/sl_check.mts#L805) | |
| `SA006` | error | A177r8 clause 5.2.3.1, table 7 | `invalid application type ${MediaUri_contentType.quote()} for Serivce Provider Application (only XMLAIT allowe | [sl_check.mts:792](lib/sl_check.mts#L792) | |
| `SA014` | error |  | `URL ${MediaUri.content.quote()} contains non-ASCII characters in ${MediaUri.name.elementize()}` | [sl_check.mts:778](lib/sl_check.mts#L778) | |
| `SI011` | error | A177r8 clause 5.5.4, table 16 | `${dvbi.a_priority.attribute(dvbi.e_ServiceInstance)} should not be negative` | [sl_check.mts:1482](lib/sl_check.mts#L1482) | |
| `SI012` | error | A177r8 clause 5.5.4, table 16 | `${dvbi.a_id.attribute()} should not be empty if specified` | [sl_check.mts:1496](lib/sl_check.mts#L1496) | |
| `SI023` | error | A177r8 clause 5.2.3.1, table 7a | "Service Provider app not permitted for Service Instance" | [sl_check.mts:1532](lib/sl_check.mts#L1532) | |
| `SI032` | error | A177r8 clause 5.5.20, table 35 | `${dvbi.e_CASystemId.elementize()} value (${CASystemID_value}) must me expressed in decimal or hexadecimal` | [sl_check.mts:1624](lib/sl_check.mts#L1624) | |
| `SI033` | error | A177r8 clause 5.5.20, table 35 | `${dvbi.e_CASystemId.elementize()} value "${CASystemID_value}" is not found in ${CA_SYSTEM_ID_REGISTRY}` | [sl_check.mts:1635](lib/sl_check.mts#L1635) | |
| `SI034` | warning | A177r8 clause 5.5.20, table 35 | `format of ${dvbi.e_CASystemId.elementize()} should be "0xHHHH"` | [sl_check.mts:1647](lib/sl_check.mts#L1647) | |
| `SI042` | error | A177r8 clause 5.5.20, table 35 | `${dvbi.e_DRMSystemId.elementize()} value (${DRMSystemID_value}) is not found in ${DASH_IF_Content_Protection_ | [sl_check.mts:1682](lib/sl_check.mts#L1682) | |
| `SI043` | error | A177r8 clause 5.5.20, table 35 | "specified UUID is not in the correct format" | [sl_check.mts:1672](lib/sl_check.mts#L1672) | |
| `SI044` | error | A177r8 clause 5.5.20, table 35 | `${dvbi.a_LAURL.attribute(dvbi.e_DRMSystemId)} value (${DRMSystemID_LAurl}) is not a valid URL` | [sl_check.mts:1693](lib/sl_check.mts#L1693) | |
| `SI045` | error | A177r8 clause 5.5.20, table 35 | `${dvbi.a_certificateURL.attribute(dvbi.e_DRMSystemId)} value (${DRMSystemID_Certificateurl}) is not a valid U | [sl_check.mts:1703](lib/sl_check.mts#L1703) | |
| `SI046` | warning | A177r8 clause 5.5.20, table 35 | `${dvbi.a_certificateURL.attribute(dvbi.e_DRMSystemId)} is specified without a corresponding ${dvbi.a_LAURL.at | [sl_check.mts:1712](lib/sl_check.mts#L1712) | |
| `SI052` | error | A177r8 clause 6.10.10, table 56 | `invalid ${dvbi.a_href.attribute(child.name)} value (${child_href}) -only leaf nodes are used from the CS` | [sl_check.mts:1749](lib/sl_check.mts#L1749) | |
| `SI053` | warning | A177r8 clause 5.5.1, table 14 | `audio language ${child.content.quote()} is not defined in ${dvbi.e_LanguageList.elementize()}` | [sl_check.mts:1777](lib/sl_check.mts#L1777) | |
| `SI054` | error | A177r8 clause 6.11.3, table 67 | `the value ${AudioLanguage_purpose.quote()} is not permitted for ${tva.a_purpose.attribute(tva.e_AudioLanguage | [sl_check.mts:1797](lib/sl_check.mts#L1797) | |
| `SI055` | error | A177r8 clause 6.10.10, table 56 | `invalid ${dvbi.a_href.attribute(child.name)} value (${child_href}) all nodes in the CS are used` | [sl_check.mts:1762](lib/sl_check.mts#L1762) | |
| `SI061` | error | A177r8 clause 5.5.5, table 18 | CStermUsage(conf_href, dvbi.a_href.attribute(dvbi.e_AudioConformancePoint), true) | [sl_check.mts:1816](lib/sl_check.mts#L1816) | |
| `SI072` | error | A177r8 clause 5.5.5, table 18 | `invalid ${dvbi.a_href.attribute(tva.e_Coding)} (${child_href}). All nodes in the CS are used` | [sl_check.mts:1848](lib/sl_check.mts#L1848) | |
| `SI082` | error | A177r8 clause 5.5.5, table 18 | `invalid ${dvbi.a_href.attribute(tva.e_PictureFormat)} value (${child_href}). All nodes in the CS are used` | [sl_check.mts:1859](lib/sl_check.mts#L1859) | |
| `SI084` | error | A177r8 clause 5.5.24, table 37a | CStermUsage(child_href, dvbi.a_href.attribute(dvbi.e_Colorimetry), true) | [sl_check.mts:1870](lib/sl_check.mts#L1870) | |
| `SI091` | error | A177r8 clause 5.5.5, table 18 | CStermUsage(conformanceVal, dvbi.a_href.attribute(dvbi.e_VideoConformancePoint), true) | [sl_check.mts:1893](lib/sl_check.mts#L1893) | |
| `SI092` | error | A177r8 clause 5.5.5, table 18 | "only a single conformance point for the codec can be specified" | [sl_check.mts:1905](lib/sl_check.mts#L1905) | |
| `SI093` | error | A177r8 clause 5.5.5, table 18 | `duplicated value for ${dvbi.e_VideoConformancePoint.elementize()}` | [sl_check.mts:1915](lib/sl_check.mts#L1915) | |
| `SI124` | error | A177r8 clause 5.5.15, table 26 | `invalid availability period for service ${thisServiceId.quote()}. ${fr} > ${to}` | [sl_check.mts:1968](lib/sl_check.mts#L1968) | |
| `SI125` | error | A177r8 clause 5.5.15, table 26 | `invalid availability interval for service ${thisServiceId.quote()}. ${startTime} > ${endTime}` | [sl_check.mts:1991](lib/sl_check.mts#L1991) | |
| `SI130` | error | A177r8 clause 5.1.5 | `${dvbi.e_SubscriptionPackage.elementize()} ${SubscriptionPackage.content.quote()} with language ${pkg_lang.qu | [sl_check.mts:2019](lib/sl_check.mts#L2019) | |
| `SI131` | warning | A177r8 clause 5.1.5 | `${dvbi.e_SubscriptionPackage.elementize()} ${SubscriptionPackage.content.quote()}" with language ${pkg_lang.q | [sl_check.mts:2030](lib/sl_check.mts#L2030) | |
| `SI156` | error | A177r8 clause 5.5.4, table 17 | `Delivery parameters are not permitted for Application service instance in Service ${thisServiceId.quote()}` | [sl_check.mts:2076](lib/sl_check.mts#L2076) | |
| `SI158` | error | A177r8 clause 5.5.4, table 16 | `${dvbi.e_SourceType.elementize()} ${SourceType.content.quote()} is not valid in Service ${thisServiceId.quote | [sl_check.mts:2113](lib/sl_check.mts#L2113) | |
| `SI159` | error | A177r8 clause 5.5.4, table 17 | `${dvbi.e_OtherDeliveryParameters.elementize()} must be specified with user-defined ${dvbi.e_SourceType} ${Sou | [sl_check.mts:2129](lib/sl_check.mts#L2129) | |
| `SI161` | error | A177r8 clause 5.5.4, table 16 | `${dvbi.e_SourceType.elementize()} not specified in ${dvbi.e_ServiceInstance.elementize()} of service ${thisSe | [sl_check.mts:2144](lib/sl_check.mts#L2144) | |
| `SI182` | error | A177r8 clause 5.5.18.1, table 27 | InvalidCountryCode(DVBTtargetCountry.content, "DVB-T", `service ${thisServiceId.quote()}`) | [sl_check.mts:2258](lib/sl_check.mts#L2258) | |
| `SI191` | error | A177r8 clause 5.5.18.3, table 29 | InvalidCountryCode(DVBCtargetCountry.content, "DVB-C", `service ${thisServiceId.quote()}`) | [sl_check.mts:2278](lib/sl_check.mts#L2278) | |
| `SI193` | warning | A177r8 clause 5.5.18.3, table 29 | `duplicated Network ID value "${NetworkID.content}"` | [sl_check.mts:2295](lib/sl_check.mts#L2295) | |
| `SL221` | error | A177r8 clause 5.5.26, table 37c | `${dvbi.a_reference.attribute()} is not permitted for ${dvbi.a_mode.attribute(dvbi.e_NVOD)}=${dvbi.NVOD_MODE_R | [sl_check.mts:2793](lib/sl_check.mts#L2793) | |
| `SL222` | error | A177r8 clause 5.5.26, table 37c | `${dvbi.a_offset.attribute()} is not permitted for ${dvbi.a_mode.attribute(dvbi.e_NVOD)}=${dvbi.NVOD_MODE_REFE | [sl_check.mts:2802](lib/sl_check.mts#L2802) | |
| `SL224a` | error | A177r8 clause 5.5.26, table 37c | `${NVOD_reference.quote()} is not a TAG URI` | [sl_check.mts:2820](lib/sl_check.mts#L2820) | |
| `SL224b` | error | A177r8 clause 5.5.26, table 37c | `${dvbi.a_reference.attribute(NVOD.name)} contains non-ASCII characters` | [sl_check.mts:2830](lib/sl_check.mts#L2830) | |
| `SL233` | error | A177r8 clause 5.5.27, table 37e | `duplicate ${dvbi.e_Prominence.elementize()} ${country.length \|\| region.length \|\| ranking.length ? "for" : ""} | [sl_check.mts:2961](lib/sl_check.mts#L2961) | |
| `SL247` | error | A177r8 clause 5.5.12, table 25 | `duplicated ${dvbi.e_SubscriptionPackage.elementize()}` | [sl_check.mts:3623](lib/sl_check.mts#L3623) | |
| `SL251` | error | A177r8 clause 5.1.5 | `combination of ${displayRegion} and ${displayPackage} already used` | [sl_check.mts:3656](lib/sl_check.mts#L3656) | |
| `SL265` | error | A177r8 clause 5.5.29, table 37g | `Invalid value for ${dvbi.a_serviceType.attribute(dvbi.e_LCNRange)} (${serviceType})` | [sl_check.mts:3736](lib/sl_check.mts#L3736) | |
| `SL268` | error | A177r8 clause 5.5.29, table 37g | `Invalid value for ${dvbi.a_serviceGenre.attribute(dvbi.e_LCNRange)} (${serviceGenre})` | [sl_check.mts:3749](lib/sl_check.mts#L3749) | |
| `SL270` | warning | A177r8 clause 5.5.2, table 15 | `${dvbi.e_ContentGuideServiceRef.elementize()} is self` | [sl_check.mts:3526](lib/sl_check.mts#L3526) | |
| `SL271` | warning | A177r8 clause 5.5.2, table 15 | `${dvbi.e_ContentGuideServiceRef.elementize()} is self` | [sl_check.mts:3547](lib/sl_check.mts#L3547) | |
| `SL283-1` | warning | A177r8 clause 5.2.12.4 | "direct satelite tuning not provided for some service instances" | [sl_check.mts:3793](lib/sl_check.mts#L3793) | |
| `SL283-2` | information | A177r8 clause 5.2.12.4 | "service instances with direct satelite tuning provided" | [sl_check.mts:3803](lib/sl_check.mts#L3803) | |
| `SL283-3` | information | A177r8 clause 5.2.12.4 | "service instances with direct satelite tuning not provided" | [sl_check.mts:3815](lib/sl_check.mts#L3815) | |
| `SR003` | error | A177r8 clause 5.3.1 | `Root element is not ${dvbisld.e_ServiceListEntryPoints.elementize()}` | [slr_check.mts:513](lib/slr_check.mts#L513) | |
| `SR005` | error | A177r8 clause 5.3.1 | `namespace is not provided for ${dvbisld.e_ServiceListEntryPoints.elementize()}` | [slr_check.mts:524](lib/slr_check.mts#L524) | |
| `SR010` | error |  | `Unsupported namespace ${(SLR.root as XmlElement).documentNamespace().quote()}` | [slr_check.mts:546](lib/slr_check.mts#L546) | |
| `TA003` | error | A177r8 clause 6.10.5.6, table 46 | `${tva.a_href.attribute(tva.e_HowRelated)}=${HowRelated_href.quote()} does not designate a Template AIT` | [cg_check.mts:1299](lib/cg_check.mts#L1299) | |
| `TA011` | error | A177r8 clause 6.10.5.6, table 46 | `invalid ${tva.a_contentType.attribute()}=${contentType.quote()} specified for ${RelatedMaterial.name.elementi | [cg_check.mts:1323](lib/cg_check.mts#L1323) | |
| `VNN001` | error | A177r8 clause 6.5.4.4 | `only a single ${GroupInformation_groupId.quote()} structural CRID is premitted in this request` | [cg_check.mts:3236](lib/cg_check.mts#L3236) | |
| `VNN002` | error | A177r8 clause 6.5.4.4 | `${tva.e_GroupInformation.elementize()} for ${GroupInformation_groupId.quote()} is not permitted for this requ | [cg_check.mts:3244](lib/cg_check.mts#L3244) | |
| `VNN101` | error | A177r8 clause 6.5.4.4 | `${tva.a_numOfItems.attribute(tva.e_GroupInformation)} must be > 0 for ${grp.quote()}` | [cg_check.mts:3194](lib/cg_check.mts#L3194) | |
| `VNN102` | error | A177r8 clause 6.5.4.4 | `${tva.a_numOfItems.attribute(tva.e_GroupInformation)} must be <= ${numAllowed} for ${grp.quote()}` | [cg_check.mts:3203](lib/cg_check.mts#L3203) | |
| `VPL001` | error |  | `cannot traverse into ${Location.content}, error=${error}`, fragment: Location, key: keys.k_Traversal | [playlist_check.mts:178](lib/playlist_check.mts#L178) | |
| `VSL001` | error |  | `cannot traverse into ${Location.content}, error=${error}` | [sl_check.mts:3887](lib/sl_check.mts#L3887) | |
| `errCode` | error | A177r8 clause 6.10.14, table 60 | `${elem.name.elementize()} in ${elem.parent?.name.elementize()} is longer than ${dvbi.MAX_NAME_PART_LENGTH} ch | [cg_check.mts:948](lib/cg_check.mts#L948) | |
| `errCode` | error | A177r8 clause 5.2.10 | `${tva.a_lang.attribute()} is required for ${node.name.quote()}` | [sl_check.mts:1179](lib/sl_check.mts#L1179) | |
| `instanceServiceID == "dflt" ? ${prefix}031 : ${prefix}032` | error | A177r8 clause 6.10.18, table 65a<br>A177r8 clause 6.10.7, table 51 | instanceServiceID == "dflt" ? "Default instance description is already specified" : `Instance description for  | [cg_check.mts:4276](lib/cg_check.mts#L4276) | |
| `limited.code` | warning |  | limited.message, fragment: Location, key: keys.k_Traversal | [ait_check.mts:605](lib/ait_check.mts#L605) | |
| `limited.code` | warning |  | limited.message, fragment: Location, key: keys.k_Traversal | [playlist_check.mts:165](lib/playlist_check.mts#L165) | |
| `limited.code` | warning |  | limited.message | [sl_check.mts:3856](lib/sl_check.mts#L3856) | |
| `refused.code` | warning |  | refused.message, fragment: Location, key: keys.k_Traversal | [ait_check.mts:625](lib/ait_check.mts#L625) | |
| `refused.code` | warning |  | refused.message, fragment: Location, key: keys.k_Traversal | [playlist_check.mts:173](lib/playlist_check.mts#L173) | |
| `${errCode}${isDataURI(element.content) ? "i" : "u"}` | information | A177r8 clause 7.5.1 | `${isDataURI(element.content) ? "inline " : ""}resource${isDataURI(element.content) ? "" : ` at "${element.con | [digest_validation.mts:112](lib/digest_validation.mts#L112) | |
| `${errCode}-${errNum}a` | error | … and ETSI TS 102 822-3-1 clause A.22 | `${purposeTerm.quote()} is not a valid accessibility purpose. Only leaf nodes are permitted from the classific | [accessibility_attributes_checks.mts:65](lib/accessibility_attributes_checks.mts#L65) | |
| `${errCode}-${errNum}a` | warning | A177r8 clause 4.5.3.2 and ETSI TS 102 796 annex Q | `${child.content.quote()} is not a known Standard Version` | [accessibility_attributes_checks.mts:98](lib/accessibility_attributes_checks.mts#L98) | |
| `${errCode}-${errNum}b` | error | … and ETSI TS 102 822-3-1 clause A.22 | `${purposeTerm.quote()} is not valid for ${elem.name.elementize()}` | [accessibility_attributes_checks.mts:77](lib/accessibility_attributes_checks.mts#L77) | |
| `${errCode}-${errNum}b` | warning | A177r8 clause 4.5.3.2 and ETSI TS 102 796 annex Q | `${child.content.quote()} is not a known Optional Feature` | [accessibility_attributes_checks.mts:111](lib/accessibility_attributes_checks.mts#L111) | |
| `${errCode}-${errNum}b` | error | A177r8 clause 4.5.2.2 | `${languageCode.quote()} is not a valid sign language for ${child.name.elementize()} in ${elem.name.elementize | [accessibility_attributes_checks.mts:180](lib/accessibility_attributes_checks.mts#L180) | |
| `${errCode}-${errNum}d` | error | set at run time: `accessibilityClause(elem)` | CStermUsage(href, `${elem.name.elementize()}${child.name.elementize()}${child2.name.elementize()}`, true) | [accessibility_attributes_checks.mts:242](lib/accessibility_attributes_checks.mts#L242) | |
| `${errCode}-${errNum}e` | error | ETSI TS 102 822-3-1 clause 6.3.5 and ISO/IEC 15938-5 clause B.2.6 | `${href.quote()} is not valid for ${elem.name.elementize()}${child.name.elementize()}${child2.name.elementize( | [accessibility_attributes_checks.mts:253](lib/accessibility_attributes_checks.mts#L253) | |
| `${errCode}-${errNum}f` | error | set at run time: `accessibilityClause(elem)` | `${tva.a_purpose.attribute(child2.name).quote()} is not permitted for ${elem.name.elementize()}${child.name.el | [accessibility_attributes_checks.mts:265](lib/accessibility_attributes_checks.mts#L265) | |
| `${errCode}-${suffix}d` | warning | A177r8 clause 5.5.7, table 20 | `${dvbi.a_contentType.attribute(elementName).elementize()} should contain ${XMLdocumentType}` | [sl_check.mts:1134](lib/sl_check.mts#L1134) | |
| `${errCode}-01` | error | CTA-5004 table 1<br>CTA-5004-B table 1 | `${key.quote()} is not allowed for the specified reporting mode (${reportingMode(reporting_mode)})` | [CMCDv2.mts:216](lib/CMCDv2.mts#L216) | |
| `${errCode}-1` | error | A177r8 clause 6.10.8 | `${tva.a_contentType.attribute()} attribute is required when signalling a player in ${node.name.elementize()}` | [cg_check.mts:3871](lib/cg_check.mts#L3871) | |
| `${errCode}-1` | error | A177r8 clause 5.5.18.5, table 31 | `${dvbi.e_IPMulticastAddress.elementize()}${dvbi.e_CNAME.elementize()} is not a valid domain name for use as a | [sl_check.mts:267](lib/sl_check.mts#L267) | |
| `${errCode}-2` | error |  | `${attrName.attribute()} must be specified for ${elem.parent?.name}.${elem.name}` | [cg_check.mts:108](lib/cg_check.mts#L108) | |
| `${errCode}-2` | error | A177r8 clause 6.10.16, table 62 | `${tva.a_type.attribute(`${genre.parent!.name}.${genre.name}`)} must contain ${tva.GENRE_TYPE_OTHER.quote()}` | [cg_check.mts:3601](lib/cg_check.mts#L3601) | |
| `${errCode}-2` | error | A177r8 clause 6.10.8 | `${node.name.elementize()}=${node.content.quote()} is not a valid HTTP or HTTP URL` | [cg_check.mts:3888](lib/cg_check.mts#L3888) | |
| `${errCode}-2` | error |  | `Cardinality of ${child.name.elementize()} in ${thisElem} is not in the range ${min}..${max == Infinity ? "unb | [schema_checks.mts:161](lib/schema_checks.mts#L161) | |
| `${errCode}-2` | fatal |  | `Raw XML parsing failed: ${errorMessage(err)}`, key: keys.k_MalformedXML | [schema_checks.mts:319](lib/schema_checks.mts#L319) | |
| `${errCode}-02` | error | A177r8 clause 7.6.2.3, table 77d | `${Fingerprint_algorithm} is not a valid algorithm for ${dvbi.e_CAFingerprint.elementize()}` | [signature_policies.mts:45](lib/signature_policies.mts#L45) | |
| `${errCode}-2` | error | A177r8 clause 6.10.13, table 59 | `${tva.e_HowRelated.elementize()} not specified for ${tva.e_RelatedMaterial.elementize()} in ${Location}` | [sl_check.mts:911](lib/sl_check.mts#L911) | |
| `${errCode}-2` | error | A177r8 clause 5.3.5, table 12 | `invalid ${tva.a_href.attribute()} value ${genreValue.quote()} for ${tva.e_Genre.elementize()}` | [slr_check.mts:236](lib/slr_check.mts#L236) | |
| `${errCode}-2` | error | A177r8 clause 6.10.13, table 59 | `${tva.e_HowRelated.elementize()} not specified for ${tva.e_RelatedMaterial.elementize()}` | [slr_check.mts:259](lib/slr_check.mts#L259) | |
| `${errCode}-3` | error | A177r8 clause 6.10.15, table 61 | `value must be specified for ${child.parent?.name.elementize()}${child.name.elementize()}` | [cg_check.mts:757](lib/cg_check.mts#L757) | |
| `${errCode}-3` | error |  | `${node.name.elementize()}=${node.content.quote()} is not a valid URL`, key:"invalid URL", fragment:node | [cg_check.mts:3901](lib/cg_check.mts#L3901) | |
| `${errCode}-3` | error | A177r8 clause 5.2.10 | `value must be specified for ${child.parent?.name.elementize()}${child.name.elementize()}` | [multilingual_element.mts:88](lib/multilingual_element.mts#L88) | |
| `${errCode}-04` | error | CTA-5004 table 1 and clause 3.2 item 4<br>CTA-5004-B table 1 and clause 4.1 item 5 | `${key.quote()} is not a reserved CMCDv${version} key or the correct format for a custom key` | [CMCDv2.mts:250](lib/CMCDv2.mts#L250) | |
| `${errCode}-4` | error | A177r8 clause 6.10.14, table 60 | `${tva.e_GivenName.elementize()} is mandatory in ${elem.name.elementize()}` | [cg_check.mts:975](lib/cg_check.mts#L975) | |
| `${errCode}-4` | error | A177r8 clause 6.10.8 | `${tva.a_contentType.attribute(node.name)}=${node_contentType.quote()} is not valid for a player` | [cg_check.mts:3906](lib/cg_check.mts#L3906) | |
| `${errCode}-5` | error | A177r8 clause 6.10.14, table 60 | `only a single ${tva.e_FamilyName.elementize()} is permitted in ${elem.name.elementize()}` | [cg_check.mts:984](lib/cg_check.mts#L984) | |
| `${errCode}-6` | error | A177r8 clause 6.10.14, table 60 | `${CreditsItemRole.quote()} is not valid for ${tva.a_role.attribute(tva.e_CreditsItem)}` | [cg_check.mts:1003](lib/cg_check.mts#L1003) | |
| `${errCode}-6` | error | A177r8 clause 5.3.5, table 12 and clause 5.2.6.1 | `Value of ${tva.e_HowRelated.elementize()} does not specify a Service List Logo` | [slr_check.mts:272](lib/slr_check.mts#L272) | |
| `${errCode}-11` | error | A177r8 clause 6.10.5 | synopsisLengthError(tva.SYNOPSIS_SHORT_LABEL, tva.SYNOPSIS_SHORT_LENGTH, _len) | [cg_check.mts:504](lib/cg_check.mts#L504) | |
| `${errCode}-11` | error | A177r8 clause 6.10.5 | `${tva.a_type.attribute()}=${keywordType.quote()} not permitted for ${tva.e_Keyword.elementize()}` | [cg_check.mts:641](lib/cg_check.mts#L641) | |
| `${errCode}-11` | error | A177r8 clause 6.10.15, table 61 | `only a single ${tva.e_ParentalGuidance.elementize()} containing ${tva.e_MinimumAge.elementize()} can be speci | [cg_check.mts:801](lib/cg_check.mts#L801) | |
| `${errCode}-11` | fatal |  | `XML parsing failed: ${errorMessage(err)}`, key: keys.k_MalformedXML | [schema_checks.mts:330](lib/schema_checks.mts#L330) | |
| `${errCode}-12` | error | A177r8 clause 5.5.30, table 37h and CTA-5004 clause 2 | "This reporting type is not permitted in CMCDv1" | [CMCDv2.mts:494](lib/CMCDv2.mts#L494) | |
| `${errCode}-12` | error | A177r8 clause 6.10.5 | synopsisLengthError(tva.SYNOPSIS_MEDIUM_LABEL, tva.SYNOPSIS_MEDIUM_LENGTH, _len) | [cg_check.mts:516](lib/cg_check.mts#L516) | |
| `${errCode}-12` | error | A177r8 clause 6.10.5 | `length of ${tva.e_Keyword.elementize()} is greater than ${dvbi.MAX_KEYWORD_LENGTH}` | [cg_check.mts:650](lib/cg_check.mts#L650) | |
| `${errCode}-12` | error | A177r8 clause 6.10.15, table 61 | `value of ${tva.e_MinimumAge.elementize()} must be between 4 and 18 (to align with parental_rating_descriptor) | [cg_check.mts:817](lib/cg_check.mts#L817) | |
| `${errCode}-12` | fatal |  | "XML document is empty", key: keys.k_MalformedXML | [schema_checks.mts:336](lib/schema_checks.mts#L336) | |
| `${errCode}-13` | error | A177r8 clause 6.10.5 | synopsisLengthError(tva.SYNOPSIS_LONG_LABEL, tva.SYNOPSIS_LONG_LENGTH, _len) | [cg_check.mts:528](lib/cg_check.mts#L528) | |
| `${errCode}-13` | error | A177r8 clause 6.10.5 | `only a single language (${titleLang}) is permitted for ${tva.a_type.attribute(tva.e_Title)}=${mpeg7.TITLE_TYP | [cg_check.mts:1526](lib/cg_check.mts#L1526) | |
| `${errCode}-14` | error | A177r8 clause 6.10.5 | `Less than ${minKeywords} ${tva.e_Keyword.elementize()} element${minKeywords > 1 ? "s" : ""} specified${ | [cg_check.mts:673](lib/cg_check.mts#L673) | |
| `${errCode}-14` | error | A177r8 clause 6.10.5 | `${tva.a_type.attribute(tva.e_Title)}=${mpeg7.TITLE_TYPE_SECONDARY.quote()} is not permitted for this ${BasicD | [cg_check.mts:1534](lib/cg_check.mts#L1534) | |
| `${errCode}-16` | error | A177r8 clause 6.10.14, table 60 | `a maximum of ${dvbi.MAX_CREDITS_ITEMS} ${tva.e_CreditsItem.elementize()} elements are permitted in ${tva.e_Cr | [cg_check.mts:1109](lib/cg_check.mts#L1109) | |
| `${errCode}-16` | error | A177r8 clause 6.10.5 | `${tva.a_type.attribute()}=${mpeg7.TITLE_TYPE_SECONDARY.quote()} specified without ${tva.a_type.attribute()}=$ | [cg_check.mts:1556](lib/cg_check.mts#L1556) | |
| `${errCode}-18` | error | A177r8 clause 6.10.5 | singleLengthLangError(synopsisLength, synopsisLang) | [cg_check.mts:576](lib/cg_check.mts#L576) | |
| `${errCode}-19` | error | A177r8 clause 6.10.5 | requiredSynopsisError(tva.SYNOPSIS_SHORT_LABEL) | [cg_check.mts:590](lib/cg_check.mts#L590) | |
| `${errCode}-21` | error | CTA-5004-B clause 2.2 | `the key ${CMCD_keys.timestamp.quote()} is required to be specified for ${reportingMode(reporting_mode)} repor | [CMCDv2.mts:274](lib/CMCDv2.mts#L274) | |
| `${errCode}-21` | error | A177r8 clause 6.10.5 | requiredSynopsisError(tva.SYNOPSIS_LONG_LABEL) | [cg_check.mts:608](lib/cg_check.mts#L608) | |
| `${errCode}-21` | error | A177r8 clause 6.10.15, table 61 | `only a single ${tva.e_ParentalGuidance.elementize()} containing ${tva.e_ParentalRating.elementize()} can be s | [cg_check.mts:831](lib/cg_check.mts#L831) | |
| `${errCode}-21` | error |  | `${HowRelated_href.quote()} not permitted for ${documentNamespace.quote()} in ${Location}` | [sl_check.mts:943](lib/sl_check.mts#L943) | |
| `${errCode}-22` | error | CTA-5004-B clause 2.2 | `${reportingMode(reporting_mode)} mode report will include ${CMCD_keys.event.quote()} - it is not specified he | [CMCDv2.mts:283](lib/CMCDv2.mts#L283) | |
| `${errCode}-22` | error | A177r8 clause 6.10.15, table 61 | `invalid rating term ${rating.quote()}` | [cg_check.mts:848](lib/cg_check.mts#L848) | |
| `${errCode}-23` | error | A177r8 clause 6.10.13, table 59 | `invalid ${tva.a_contentType.attribute(tva.e_MediaLocator)}=${MediaUri_contentType.quote()} specified for ${Re | [related_material_checks.mts:144](lib/related_material_checks.mts#L144) | |
| `${errCode}-24` | error | A177r8 clause 6.10.13, table 59 | `conflicting media types in ${tva.e_StillPictureFormat.elementize()} and ${tva.e_MediaUri.elementize()} for ${ | [related_material_checks.mts:153](lib/related_material_checks.mts#L153) | |
| `${errCode}-31` | error | A177r8 clause 6.10.14, table 60 | `length of ${tva.e_OrganizationName.elementize()} in ${tva.e_CreditsItem.elementize()} exceeds ${dvbi.MAX_ORGA | [cg_check.mts:1049](lib/cg_check.mts#L1049) | |
| `${errCode}-31` | error |  | `${HowRelated_href.quote()} not permitted for ${documentNamespace.quote()} in ${Location}` | [sl_check.mts:963](lib/sl_check.mts#L963) | |
| `${errCode}-31` | error |  | requiredSynopsisError(ElementName, tva.SYNOPSIS_BRIEF_LABEL) | [sl_check.mts:1371](lib/sl_check.mts#L1371) | |
| `${errCode}-31` | error | A177r8 clause 5.3.5, table 12 | `${dvbisld.e_ServiceListURI} elements without ${dvbisld.a_standardVersion.attribute()} must be listed before v | [slr_check.mts:336](lib/slr_check.mts#L336) | |
| `${errCode}-32` | error | A177r8 clause 6.10.15, table 61 | `length of ${tva.e_ExplanatoryText.elementize()} cannot exceed ${dvbi.MAX_EXPLANATORY_TEXT_LENGTH} characters` | [cg_check.mts:895](lib/cg_check.mts#L895) | |
| `${errCode}-32` | error |  | requiredSynopsisError(ElementName, tva.SYNOPSIS_SHORT_LABEL) | [sl_check.mts:1378](lib/sl_check.mts#L1378) | |
| `${errCode}-32` | error | A177r8 clause 5.3.5, table 12 | `values specified for ${dvbisld.a_standardVersion.attribute(dvbisld.e_ServiceListURI)} should be in increasing | [slr_check.mts:352](lib/slr_check.mts#L352) | |
| `${errCode}-33` | error | A177r8 clause 5.5.4, table 16 | "Service Banner is not permitted in a Service Instance" | [sl_check.mts:982](lib/sl_check.mts#L982) | |
| `${errCode}-33` | error |  | requiredSynopsisError(ElementName, tva.SYNOPSIS_MEDIUM_LABEL) | [sl_check.mts:1385](lib/sl_check.mts#L1385) | |
| `${errCode}-33` | error | A177r8 clause 4.6.1.1, table 1c | `value specified for ${dvbisld.a_standardVersion.attribute(dvbisld.e_ServiceListURI)} is not a valid specifica | [slr_check.mts:364](lib/slr_check.mts#L364) | |
| `${errCode}-34` | error |  | requiredSynopsisError(ElementName, tva.SYNOPSIS_LONG_LABEL) | [sl_check.mts:1392](lib/sl_check.mts#L1392) | |
| `${errCode}-34` | warning | A177r8 clause 5.3.5, table 12 | `${dvbisld.a_contentType.attribute()} should be ${XMLdocumentType.quote()} for A177r7 and above` | [slr_check.mts:392](lib/slr_check.mts#L392) | |
| `${errCode}-35` | error |  | requiredSynopsisError(ElementName, tva.SYNOPSIS_EXTENDED_LABEL) | [sl_check.mts:1399](lib/sl_check.mts#L1399) | |
| `${errCode}-35` | error | A177r8 clause 5.3.5, table 12 | `${dvbisld.a_contentType.attribute()} must be ${dvbi.XML_APP.quote()} for A177r7 and above` | [slr_check.mts:405](lib/slr_check.mts#L405) | |
| `${errCode}-50` | error | A177r8 clause 5.3.5, table 12 | InvalidCountryCode(TargetCountry.content, null, dvbisld.e_ServiceListOffering.elementize()) | [slr_check.mts:451](lib/slr_check.mts#L451) | |
| `${errCode}-51` | error | A177r8 clause 6.10.14, table 60 | singleElementError(tva.e_PersonName, tva.e_CreditsItem) | [cg_check.mts:1063](lib/cg_check.mts#L1063) | |
| `${errCode}-52` | error | A177r8 clause 6.10.14, table 60 | singleElementError(tva.e_Character, tva.e_CreditsItem) | [cg_check.mts:1072](lib/cg_check.mts#L1072) | |
| `${errCode}-53` | error | A177r8 clause 6.10.14, table 60 | singleElementError(tva.e_OrganizationName, tva.e_CreditsItem) | [cg_check.mts:1081](lib/cg_check.mts#L1081) | |
| `${errCode}-54` | error | A177r8 clause 6.10.14, table 60 | `${tva.e_Character.elementize()} in ${tva.e_CreditsItem.elementize()} requires ${tva.e_PersonName.elementize() | [cg_check.mts:1090](lib/cg_check.mts#L1090) | |
| `${errCode}-55` | error | A177r8 clause 6.10.14, table 60 | `${tva.e_OrganizationName.elementize()} can only be present when ${tva.e_PersonName.elementize()} and ${tva.e_ | [cg_check.mts:1099](lib/cg_check.mts#L1099) | |
| `${errCode}-59` | error | A177r8 clause 4.5.2.3 | `${tva.e_AppInformation.elementize()} must be provided for application defined subtitles` | [accessibility_attributes_checks.mts:428](lib/accessibility_attributes_checks.mts#L428) | |
| `${errCode}a` | error | CTA-5004 clause 2<br>CTA-5004-B clause 2.1 | `only request header and query parameter methods are permitted for request based reporting` | [CMCDv2.mts:345](lib/CMCDv2.mts#L345) | |
| `${errCode}a` | error | A177r8 annex K.2.1 | "The <service_url> specified is not a valid HTTP URL" | [sl_check.mts:289](lib/sl_check.mts#L289) | |
| `${errCode}b` | warning | A177r8 clause 5.5.30, table 37h | `${dvbi.a_eventURL.attribute(dvbi.e_Report)} is not used in request reporting mode` | [CMCDv2.mts:357](lib/CMCDv2.mts#L357) | |
| `${errCode}c` | warning | A177r8 clause 5.5.30, table 37h | `${dvbi.a_batchSize.attribute(dvbi.e_Report)} is not applicable in request reporting mode` | [CMCDv2.mts:368](lib/CMCDv2.mts#L368) | |
| `${errCode}d` | warning | A177r8 clause 5.5.30, table 37h | `${dvbi.a_eventTypes.attribute(dvbi.e_Report)} is not applicable in request reporting mode` | [CMCDv2.mts:379](lib/CMCDv2.mts#L379) | |
| `${errCode}e` | error | CTA-5004-B clause 2.2 | `only the body reporting method is permitted for evenet based reporting` | [CMCDv2.mts:393](lib/CMCDv2.mts#L393) | |
| `${errCode}e` | warning | A177r8 clause 7.5.2 | `digest not calculated/compared for "result.groups.algorithm"` | [digest_validation.mts:86](lib/digest_validation.mts#L86) | |
| `${errCode}e` | error | A177r8 clause 5.2.4.1 | `${dvbisld.a_xmlAitApplicationType.attribute()} must contain the MIME type of the signalled application` | [slr_check.mts:124](lib/slr_check.mts#L124) | |
| `${errCode}f` | error | A177r8 clause 5.5.30, table 37h | `${dvbi.a_eventURL.attribute()} must be specified for event reporting mode` | [CMCDv2.mts:406](lib/CMCDv2.mts#L406) | |
| `${prefix}006` | error | A177r8 clause 6.10.18, table 65a<br>A177r8 clause 6.10.7, table 51 | `could not compare ${tva.a_start.attribute(tva.e_Schedule)} and ${tva.a_end.attribute(tva.e_Schedule)} values, | [cg_check.mts:4171](lib/cg_check.mts#L4171) | |
| `${prefix}006` | error | A177r8 clause 6.10.18, table 65a<br>A177r8 clause 6.10.7, table 51 | `could not compare ${tva.a_start.attribute(tva.e_Schedule)} and ${tva.a_end.attribute(tva.e_Schedule)} values, | [cg_check.mts:4188](lib/cg_check.mts#L4188) | |
| `${prefix}049` | error | A177r8 clause 6.10.18, table 65a<br>A177r8 clause 6.10.7, table 51 | `${tva.e_PublishedStartTime.elementize()} is not expressed in UTC format (${pstElem.content})` | [cg_check.mts:4358](lib/cg_check.mts#L4358) | |
| `${prefix}051` | error | A177r8 clause 6.10.18, table 65a<br>A177r8 clause 6.10.7, table 51 | `${tva.e_ActualStartTime.elementize()} is not expressed in UTC format (${astElem.content})` | [cg_check.mts:4371](lib/cg_check.mts#L4371) | |

## Market findings

A market (`markets.json`, [#119](https://github.com/paulhiggs/dvb-i-tools/issues/119)) profiles A177 for a deployment: it can limit the revisions, change parameters, add rules and change the severity of a finding. The `/markets` page of the validator describes each market. The findings that a market adds, or describes, cite the market's own profiling documents:

- **DE** (Germany): [DTVP DVB-I Implementierungsprofil v1.1.0 (3 June 2026)](https://www.tv-plattform.de/wp-content/uploads/2026/06/DTVP_DVB-I_-Implementierungsprofil_V1-1-0_approved_03062026_CLEAN.pdf); [BMT DVB-I test case service list](https://dvb-i-testcases.bmt-technik.de/service-list)
- **IT** (Italy): [HD Forum Italia UHD Book 2.2 (March 2026)](https://www.hdforumitalia.it/wp-content/uploads/2026/03/UHD-Book-2.2-Final.pdf); [AGCOM Delibera 250/25/CONS, the guidelines on the prominence of services of general interest](https://www.agcom.it/provvedimenti/delibera-250-25-cons)

| Market | Code | Reference | Notes |
|---|---|---|---|
| DE | `MKT001` | [DTVP DVB-I Implementierungsprofil v1.1.0 (3 June 2026)](https://www.tv-plattform.de/wp-content/uploads/2026/06/DTVP_DVB-I_-Implementierungsprofil_V1-1-0_approved_03062026_CLEAN.pdf): IT-1: DVB-I Specification Release, page 7 | |
| DE | `MKT002` | [DTVP DVB-I Implementierungsprofil v1.1.0 (3 June 2026)](https://www.tv-plattform.de/wp-content/uploads/2026/06/DTVP_DVB-I_-Implementierungsprofil_V1-1-0_approved_03062026_CLEAN.pdf): IT-6, Service List Metadata, page 18 | |
| DE | `MKT003` | [DTVP DVB-I Implementierungsprofil v1.1.0 (3 June 2026)](https://www.tv-plattform.de/wp-content/uploads/2026/06/DTVP_DVB-I_-Implementierungsprofil_V1-1-0_approved_03062026_CLEAN.pdf): IT-5: Regionalization of Service List, page 16 | |
| DE | `MKT004` | [DTVP DVB-I Implementierungsprofil v1.1.0 (3 June 2026)](https://www.tv-plattform.de/wp-content/uploads/2026/06/DTVP_DVB-I_-Implementierungsprofil_V1-1-0_approved_03062026_CLEAN.pdf): IT-13: DVB-S/S2 Direct Tuning, page 34 | |
| DE | `MKT005` | [DTVP DVB-I Implementierungsprofil v1.1.0 (3 June 2026)](https://www.tv-plattform.de/wp-content/uploads/2026/06/DTVP_DVB-I_-Implementierungsprofil_V1-1-0_approved_03062026_CLEAN.pdf): IT-3: Reception Technologies, Icecast, page 13 | |
| DE | `MKT006` | [DTVP DVB-I Implementierungsprofil v1.1.0 (3 June 2026)](https://www.tv-plattform.de/wp-content/uploads/2026/06/DTVP_DVB-I_-Implementierungsprofil_V1-1-0_approved_03062026_CLEAN.pdf): IT-14: DRM Support, Example, page 35 | |
| DE | `MKT007` | [DTVP DVB-I Implementierungsprofil v1.1.0 (3 June 2026)](https://www.tv-plattform.de/wp-content/uploads/2026/06/DTVP_DVB-I_-Implementierungsprofil_V1-1-0_approved_03062026_CLEAN.pdf): IT-3: Reception Technologies, Broadband, page 12 | |
| DE | `MKT008` | [DTVP DVB-I Implementierungsprofil v1.1.0 (3 June 2026)](https://www.tv-plattform.de/wp-content/uploads/2026/06/DTVP_DVB-I_-Implementierungsprofil_V1-1-0_approved_03062026_CLEAN.pdf): IT-6, Service List Metadata, page 18 | |
| DE | `MKT009` | [DTVP DVB-I Implementierungsprofil v1.1.0 (3 June 2026)](https://www.tv-plattform.de/wp-content/uploads/2026/06/DTVP_DVB-I_-Implementierungsprofil_V1-1-0_approved_03062026_CLEAN.pdf): IT-6, Service List Metadata, page 18 | |
| DE | `MKT010` | [DTVP DVB-I Implementierungsprofil v1.1.0 (3 June 2026)](https://www.tv-plattform.de/wp-content/uploads/2026/06/DTVP_DVB-I_-Implementierungsprofil_V1-1-0_approved_03062026_CLEAN.pdf): IT-6, Service List Metadata (Service Instance Type Fields), page 19 | |
| DE | `MKT011` | [DTVP DVB-I Implementierungsprofil v1.1.0 (3 June 2026)](https://www.tv-plattform.de/wp-content/uploads/2026/06/DTVP_DVB-I_-Implementierungsprofil_V1-1-0_approved_03062026_CLEAN.pdf): IT-6, Service List Metadata, page 18 | |
| DE | `MKT012` | [DTVP DVB-I Implementierungsprofil v1.1.0 (3 June 2026)](https://www.tv-plattform.de/wp-content/uploads/2026/06/DTVP_DVB-I_-Implementierungsprofil_V1-1-0_approved_03062026_CLEAN.pdf): IT-6, Service List Metadata, page 18 | |
| DE | `MKT013` | [DTVP DVB-I Implementierungsprofil v1.1.0 (3 June 2026)](https://www.tv-plattform.de/wp-content/uploads/2026/06/DTVP_DVB-I_-Implementierungsprofil_V1-1-0_approved_03062026_CLEAN.pdf): IT-6, Service List Metadata (LCN Table Type Fields), page 19 | |
| DE | `MKT014` | [DTVP DVB-I Implementierungsprofil v1.1.0 (3 June 2026)](https://www.tv-plattform.de/wp-content/uploads/2026/06/DTVP_DVB-I_-Implementierungsprofil_V1-1-0_approved_03062026_CLEAN.pdf): IT-6, Image Variants and Size (Service List), page 20 | |
| DE | `MKT015` | [DTVP DVB-I Implementierungsprofil v1.1.0 (3 June 2026)](https://www.tv-plattform.de/wp-content/uploads/2026/06/DTVP_DVB-I_-Implementierungsprofil_V1-1-0_approved_03062026_CLEAN.pdf): IT-6, Image Variants and Size (Service List), page 20 | |
| DE | `MKT016` | [DTVP DVB-I Implementierungsprofil v1.1.0 (3 June 2026)](https://www.tv-plattform.de/wp-content/uploads/2026/06/DTVP_DVB-I_-Implementierungsprofil_V1-1-0_approved_03062026_CLEAN.pdf): IT-6, Image Variants and Size (Service List), page 20 | |
| IT | `IMG024` | [HD Forum Italia UHD Book 2.2 (March 2026)](https://www.hdforumitalia.it/wp-content/uploads/2026/03/UHD-Book-2.2-Final.pdf): clause 7.3: Linear IP services, page 75 | |
| IT | `MKT001` | [HD Forum Italia UHD Book 2.2 (March 2026)](https://www.hdforumitalia.it/wp-content/uploads/2026/03/UHD-Book-2.2-Final.pdf): clause 3: References, [15], page 27 | |
| IT | `MKT017` | [HD Forum Italia UHD Book 2.2 (March 2026)](https://www.hdforumitalia.it/wp-content/uploads/2026/03/UHD-Book-2.2-Final.pdf): Annex D.2: Original_network_id, page 122 | |
| IT | `MKT018` | [HD Forum Italia UHD Book 2.2 (March 2026)](https://www.hdforumitalia.it/wp-content/uploads/2026/03/UHD-Book-2.2-Final.pdf): clause 7.5: Service list initialization and maintenance, page 78 | |
