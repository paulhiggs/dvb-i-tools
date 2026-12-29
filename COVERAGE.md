# Coverage of A177 and related specifications

This document maps the clauses of DVB Bluebook A177r8 (ETSI TS 103 770), and the clauses of other specifications that it refers to, to the findings that the validator reports. It also lists the codes that cite no specification. Use it to find requirements that are not checked yet, and findings that need a reference ([#239](https://github.com/paulhiggs/dvb-i-tools/issues/239), [#242](https://github.com/paulhiggs/dvb-i-tools/issues/242)).

The **Notes** columns are left empty, for the results of a manual investigation.

## How it was made

Generated on 2026-12-29 by `npm run coverage` ([tools/coverage/coverage.ts](tools/coverage/coverage.ts)), from the code of this repository and these specifications:

- **A177r8:** the draft `TM-I0380r27_A177r8bis/Draft_TS-103-770-v131_Service-Discovery-and-Programme-Metadata-for-DVB-I_MMMM 2026.docx`. Clause numbers are those of A177r8; a finding that cites an earlier revision is listed under the clause of the same number.
- **ETSI TS 102 822-3-1 (TV-Anytime):** the v1.15.1 draft (TM-I0480r1).
- **ETSI TS 102 796 (HbbTV):** v1.8.1, the HbbTV 2.0.5 draft of 2026-02-25.
- **A179r2 (DVB-HB):** July 2023.
- **CTA-5004:** CMCD version 1.
- **CTA-5004-B:** CMCD version 2.

The findings come from two sources:

- **Run time:** every test file of the testsuite was run with `ErrorList.addError()` wrapped, to record each finding raised: its code, type and clause, and the `addError()` call it came from. This gives the actual codes of the calls that build their code from a prefix, such as `` `${errCode}-21` ``. The test documents that expect each code are listed in the testsuite's [TESTS.md](https://github.com/paulhiggs/dvb-i-tools.testsuite/blob/main/TESTS.md#codes).
- **The code:** every `errs.addError()` call in `lib/`, and the references written in its clause expression (or in the constant that the expression names). A call that the testsuite never reaches is shown with the code as it is written, and listed in [Findings that the testsuite does not raise](#findings-that-the-testsuite-does-not-raise).

The line numbers are those of the code when the document was generated.

Three limits apply:

- A requirement can be checked without being cited. XSD validation and the element tables (`dvbiEC`, `dvbiEA`, `tvaEC`, `tvaEA`) check the structure that the schema and the field tables give, and their findings cite no clause. The **Schema** column marks the clauses that define a schema type or a fields table.
- A finding of a market cites the market's own profile (`markets.json`), not A177. These findings are listed in [Market findings](#market-findings), and a code that the findings of a market describe is not listed as citing no specification.
- The shall and should counts are of the words in the clause's own text, its tables and notes included, and not of its subclauses.

## Summary

| | Count |
|---|---|
| A177r8 clauses | 473 |
| A177r8 clauses with a shall or should statement | 198 |
| A177r8 clauses that a finding cites | 142 |
| A177r8 clauses with a shall or should statement that no finding cites | 90 |
| Places in the code that report a finding about a document (`addError()` calls) | 546 |
| Of these, places that cite no specification | 42 |
| Of these, places that the testsuite does not reach | 19 |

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
| 4.3.2.1 | Cache-Control headers | 7 | 1 |  |  |  | **Not cited** | HTTP behaviour of clients and servers: not shown by a document, so not checked ([#273](https://github.com/paulhiggs/dvb-i-tools/issues/273)) |
| 4.3.2.2 | If-Modified-Since headers | 5 | 2 |  |  |  | **Not cited** | HTTP behaviour of clients and servers: not shown by a document, so not checked ([#273](https://github.com/paulhiggs/dvb-i-tools/issues/273)) |
| 4.3.2.3 | If-None-Match headers |  |  |  |  |  | No requirement | |
| 4.3.3 | HTTP response status codes |  |  |  |  |  | No requirement | |
| 4.3.3.1 | Introduction |  |  |  |  |  | No requirement | |
| 4.3.3.2 | 400 (Bad Request), 406 (Not Acceptable) | 1 |  |  |  |  | **Not cited** | HTTP behaviour of clients and servers: not shown by a document, so not checked ([#273](https://github.com/paulhiggs/dvb-i-tools/issues/273)) |
| 4.3.3.3 | 401 (Authentication Required), 403 (Forbidden) | 3 | 1 |  |  |  | **Not cited** | HTTP behaviour of clients and servers: not shown by a document, so not checked ([#273](https://github.com/paulhiggs/dvb-i-tools/issues/273)) |
| 4.3.3.4 | 404 (Not Found) | 4 | 2 |  |  |  | **Not cited** | HTTP behaviour of clients and servers: not shown by a document, so not checked ([#273](https://github.com/paulhiggs/dvb-i-tools/issues/273)) |
| 4.3.3.5 | 500 (System Error), 502 (Bad Gateway), 504 (Gateway Timeout), connection failure | 3 |  |  |  |  | **Not cited** | HTTP behaviour of clients and servers: not shown by a document, so not checked ([#273](https://github.com/paulhiggs/dvb-i-tools/issues/273)) |
| 4.3.3.6 | 301 (Moved Permanently) or 302 (Moved Temporarily) response followed by 4xx or 5xx response | 2 |  |  |  |  | **Not cited** | HTTP behaviour of clients and servers: not shown by a document, so not checked ([#273](https://github.com/paulhiggs/dvb-i-tools/issues/273)) |
| 4.3.3.7 | Back-off algorithm | 4 |  |  |  |  | **Not cited** | HTTP behaviour of clients and servers: not shown by a document, so not checked ([#273](https://github.com/paulhiggs/dvb-i-tools/issues/273)) |
| 4.3.3.8 | HTTP Strict Transport Security header | 1 |  |  |  |  | **Not cited** | HTTP behaviour of clients and servers: not shown by a document, so not checked ([#273](https://github.com/paulhiggs/dvb-i-tools/issues/273)) |
| 4.3.4 | Customised queries |  |  |  |  |  | No requirement | |
| 4.3.4.1 | Overview | 3 |  |  |  |  | **Not cited** | HTTP behaviour of clients and servers: not shown by a document, so not checked ([#273](https://github.com/paulhiggs/dvb-i-tools/issues/273)) |
| 4.3.4.2 | Query |  |  |  |  |  | No requirement | |
| 4.3.4.3 | Response and client interpretation |  |  |  |  |  | No requirement | |
| 4.3.4.3.1 | General | 1 |  |  |  |  | **Not cited** | HTTP behaviour of clients and servers: not shown by a document, so not checked ([#273](https://github.com/paulhiggs/dvb-i-tools/issues/273)) |
| 4.3.4.3.2 | Schema based extensibility |  |  |  |  |  | No requirement | |
| 4.3.4.3.2.1 | Introduction |  |  |  |  |  | No requirement | |
| 4.3.4.3.2.2 | Structure of the xsd document |  |  |  |  |  | No requirement | |
| 4.3.4.3.2.2.1 | Global structure | 1 |  |  |  |  | **Not cited** | HTTP behaviour of clients and servers: not shown by a document, so not checked ([#273](https://github.com/paulhiggs/dvb-i-tools/issues/273)) |
| 4.3.4.3.2.2.2 | Elements within global, domain or local | 1 |  |  | yes |  | **Not cited** | HTTP behaviour of clients and servers: not shown by a document, so not checked ([#273](https://github.com/paulhiggs/dvb-i-tools/issues/273)) |
| 4.3.4.3.2.3 | Scoping aspects |  |  |  |  |  | No requirement | |
| 4.3.4.3.2.3.1 | General |  |  |  |  |  | No requirement | |
| 4.3.4.3.2.3.2 | global complexType element |  |  |  |  |  | No requirement | |
| 4.3.4.3.2.3.3 | domain complexType element |  |  |  |  |  | No requirement | |
| 4.3.4.3.2.3.4 | local complexType element |  |  |  |  |  | No requirement | |
| 4.3.4.3.2.4 | Lifetime aspects | 1 |  |  |  |  | **Not cited** | HTTP behaviour of clients and servers: not shown by a document, so not checked ([#273](https://github.com/paulhiggs/dvb-i-tools/issues/273)) |
| 4.3.4.3.2.5 | Evolution of server capabilities | 3 |  |  | yes |  | **Not cited** | HTTP behaviour of clients and servers: not shown by a document, so not checked ([#273](https://github.com/paulhiggs/dvb-i-tools/issues/273)) |
| 4.3.4.3.3 | Identifier based extensibility |  | 1 |  |  |  | **Not cited** | HTTP behaviour of clients and servers: not shown by a document, so not checked ([#273](https://github.com/paulhiggs/dvb-i-tools/issues/273)) |
| 4.3.5 | HTTP response headers |  |  |  |  |  | No requirement | |
| 4.3.5.1 | Signature related headers | 1 | 1 |  |  |  | **Not cited** | HTTP behaviour of clients and servers: not shown by a document, so not checked ([#273](https://github.com/paulhiggs/dvb-i-tools/issues/273)) |
| 4.4 | Parental access control | 10 | 1 |  |  | `SI241`, `SI242`, `SI243`, `SI244`, `SI246` | Cited | |
| 4.5 | Access Services |  |  |  |  |  | No requirement | |
| 4.5.1 | Introduction | 1 | 4 | 1a, 1b |  |  | **Not cited** | |
| 4.5.2 | Access services provided by the media |  |  |  |  |  | No requirement | |
| 4.5.2.1 | Introduction | 1 | 2 |  |  | `${errCode}-${errNum}f`, `AV051-53`, `AV051-53a`, `AV051-54`, `AV051-54a`, `SI112-53`, `SI112-53a`, `SI112-54`, `SI112-54a`, `SI112-56`, `SI112-63d` | Cited | |
| 4.5.2.2 | Sign language | 3 |  |  |  | `${errCode}-${errNum}f`, `AV051-53`, `AV051-54`, `AV051-74`, `SI112-53`, `SI112-54`, `SI112-56`, `SI112-63d`, `SI112-75b` | Cited | |
| 4.5.2.3 | Subtitles | 6 | 3 |  |  | `${errCode}-${errNum}f`, `AV051-53`, `AV051-54`, `SI112-53`, `SI112-54`, `SI112-56`, `SI112-59`, `SI112-63d` | Cited | |
| 4.5.2.4 | Audio description | 4 | 1 |  |  | `${errCode}-${errNum}f`, `AV051-53`, `AV051-54`, `SI112-53`, `SI112-54`, `SI112-56`, `SI112-63d` | Cited | |
| 4.5.2.5 | Dialogue enhancement | 4 | 1 |  |  | `${errCode}-${errNum}f`, `AV051-53`, `AV051-54`, `SI112-53`, `SI112-54`, `SI112-56`, `SI112-63d` | Cited | |
| 4.5.2.6 | Spoken subtitles | 4 | 1 |  |  | `${errCode}-${errNum}f`, `AV051-53`, `AV051-54`, `SI112-53`, `SI112-54`, `SI112-56`, `SI112-63d` | Cited | |
| 4.5.3 | Access services implemented by a linked application |  |  |  |  |  | No requirement | |
| 4.5.3.1 | Introduction |  |  |  |  |  | No requirement | |
| 4.5.3.2 | Application information signalling | 1 |  |  |  | `SL150-51-22a`, `SL150-51-22b` | Cited | |
| 4.5.3.3 | Magnification UI |  | 1 |  |  | `${errCode}-${errNum}f`, `AV051-53`, `AV051-54`, `SI112-53`, `SI112-54`, `SI112-56`, `SI112-63d`, `SL150-51-13a` | Cited | |
| 4.5.3.4 | High contrast UI |  | 1 |  |  | `${errCode}-${errNum}f`, `AV051-53`, `AV051-54`, `SI112-53`, `SI112-54`, `SI112-56`, `SI112-63d`, `SL150-51-23b` | Cited | |
| 4.5.3.5 | Screen reader |  | 2 |  |  | `${errCode}-${errNum}f`, `AV051-53`, `AV051-54`, `SI112-53`, `SI112-54`, `SI112-56`, `SI112-63d`, `SL150-51-33b` | Cited | |
| 4.5.3.6 | Response to a user action |  | 1 |  |  | `${errCode}-${errNum}f`, `AV051-53`, `AV051-54`, `SI112-53`, `SI112-54`, `SI112-56`, `SI112-63d`, `SL150-51-43b` | Cited | |
| 4.5.4 | Examples |  |  |  |  |  | No requirement | |
| 4.5.4.1 | AccessibilityAttributes in a Service List |  |  |  |  |  | No requirement | |
| 4.5.4.2 | AccessibilityAttributes in the Content Guide metadata |  |  |  |  |  | No requirement | |
| 4.6 | Versioning |  |  |  |  |  | No requirement | |
| 4.6.1 | Metadata versioning |  |  |  |  |  | No requirement | |
| 4.6.1.1 | Overview | 4 | 1 | 1c |  | `CG004`, `PL010`, `REQ013`, `REQ016`, `SL010`, `SL017`, `SLO003`, `SR010`, `SR082-33` | Cited | |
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
| 5.1.5 | Subscription packages | 3 |  |  |  | `SI130`, `SI131`, `SL248`, `SL261` | Cited | |
| 5.1.6 | Linked applications | 1 |  |  |  |  | **Not cited** | |
| 5.1.7 | Service List updates | 7 | 2 |  |  |  | **Not cited** | Client behaviour: not shown by a document, so not checked ([#273](https://github.com/paulhiggs/dvb-i-tools/issues/273)) |
| 5.2 | Procedures |  |  |  |  |  | No requirement | |
| 5.2.1 | Service Instance matching | 6 | 5 | 3, 4, 5, 6 |  | `SI184` | Cited | |
| 5.2.2 | Service identifiers | 1 |  |  |  | `BE999`, `GIB051`, `SL016`, `SL110`, `SR082-70` | Cited | |
| 5.2.3 | Signalling of applications in the Service List |  |  |  |  | `SI021` | Cited | |
| 5.2.3.1 | General | 15 | 6 | 7, 7a |  | `AIT029`, `SA003`, `SA004`, `SA005`, `SA006`, `SA040`, `SA042`, `SA044`, `SA045`, `SI023`, `SI024` | Cited | |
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
| 5.2.3.6.1 | Service List installation applications | 14 | 2 |  |  |  | **Not cited** | Client behaviour: not shown by a document, so not checked ([#273](https://github.com/paulhiggs/dvb-i-tools/issues/273)) |
| 5.2.3.6.2 | Applications for renewal of user agreement | 13 | 1 |  |  | `SL041` | Cited | |
| 5.2.3.6.3 | Applications for withdrawal of user agreement or consent | 7 | 2 |  |  | `SL041` | Cited | |
| 5.2.3.6.4 | Communication between applications associated with the whole service list | 3 |  |  |  |  | **Not cited** | |
| 5.2.3.7 | Passing information between a web technology based linked application and a DVB-I client | 1 | 1 |  |  |  | **Not cited** | Client behaviour: not shown by a document, so not checked ([#273](https://github.com/paulhiggs/dvb-i-tools/issues/273)) |
| 5.2.3.8 | JSON messages for exchanging information between linked applications and the DVB-I client |  |  |  |  |  | No requirement | |
| 5.2.3.8.1 | Linked Application to DVB-I client messages |  |  |  |  |  | No requirement | |
| 5.2.3.8.1.1 | Introduction | 1 | 1 |  |  |  | **Not cited** | Client behaviour: not shown by a document, so not checked ([#273](https://github.com/paulhiggs/dvb-i-tools/issues/273)) |
| 5.2.3.8.1.2 | PrePlay_Success request |  |  |  |  |  | No requirement | |
| 5.2.3.8.1.3 | PrePlay_Failure request |  |  |  |  |  | No requirement | |
| 5.2.3.8.1.4 | SL_Install_Success request |  |  |  |  |  | No requirement | |
| 5.2.3.8.1.5 | SL_Install_Failure request |  |  |  |  |  | No requirement | |
| 5.2.3.8.1.6 | Renewal_Success request |  |  |  |  |  | No requirement | |
| 5.2.3.8.1.7 | Renewal_Failure request |  |  |  |  |  | No requirement | |
| 5.2.3.8.1.8 | Consent_Withdrawn request |  |  |  |  |  | No requirement | |
| 5.2.3.8.1.9 | Consent_Unchanged request |  |  |  |  |  | No requirement | |
| 5.2.3.8.2 | DVB-I client to linked application messages |  |  |  |  |  | No requirement | |
| 5.2.3.8.2.1 | JSON-RPC response messages | 2 |  | 7b |  |  | **Not cited** | Client behaviour: not shown by a document, so not checked ([#273](https://github.com/paulhiggs/dvb-i-tools/issues/273)) |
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
| 5.2.6 | Graphical elements |  |  |  |  | `SL080-3-41-5`, `SL080-3-41-10`, `SL150-22-5`, `SL150-22-10` | Cited | |
| 5.2.6.1 | Service List logos | 2 |  |  |  | `SL040-60`, `SR082-60-6` | Cited | |
| 5.2.6.2 | Service logos | 4 |  |  |  | `SL150-22-9`, `SL150-60` | Cited | |
| 5.2.6.3 | Content Guide source logos | 2 |  |  |  | `SL080-3-41-5`, `SL080-3-41-10`, `SL080-3-60` | Cited | |
| 5.2.6.4 | Service banners | 2 |  |  |  | `SL150-22-5`, `SL150-22-10` | Cited | |
| 5.2.7 | Description of DVB-I linear services and playlists |  |  |  |  |  | No requirement | |
| 5.2.7.1 | General |  | 1 |  |  |  | **Not cited** | |
| 5.2.7.2 | DVB-I client behaviour |  |  |  |  | `RSP004`, `SI173` | Cited | |
| 5.2.7.3 | Handling at end of playlist or VoD content | 1 | 2 |  |  | `SI020-60` | Cited | |
| 5.2.7.4 | Examples |  |  |  |  |  | No requirement | |
| 5.2.8 | Images |  |  |  |  |  | No requirement | |
| 5.2.8.1 | Introduction |  |  |  |  |  | No requirement | |
| 5.2.8.2 | Image processing requests |  |  |  |  |  | No requirement | |
| 5.2.8.2.1 | Image variants | 6 |  | 8 |  | `IMG007`, `IMV001`, `IMV002`, `IMV003`, `IMV004`, `IMV005`, `IMV006`, `IMV007`, `IMV008`, `IMV009`, `IMV010` | Cited | |
| 5.2.8.2.2 | Image resolution | 2 |  |  |  | `IMG010`, `IMG011`, `IMG012`, `IMG013`, `IMG017` | Cited | |
| 5.2.8.3 | Image response | 6 |  |  |  | `IMG003`, `IMG004`, `IMG005`, `IMG006`, `IMG008`, `IMG009`, `IMG016` | Cited | |
| 5.2.9 | Extensibility |  |  |  |  |  | No requirement | |
| 5.2.9.1 | Introduction |  |  |  |  |  | No requirement | |
| 5.2.9.2 | Extensibility base |  |  |  |  | `SI179-100`, `SI237-100`, `SL211-100`, `SR082-40h-100`, `SR089-100` | Cited | |
| 5.2.10 | Natural language processing | 3 |  |  |  | `AR041-1`, `AR041-2`, `BD026-13-2`, `BD026-14-2`, `CG005-1`, `SI010-1`, `SI010-2`, `SL020-1`, `SL020-2`, `SL021-1`, `SL021-2`, `SL070-1-2` and 8 more | Cited | |
| 5.2.11 | Interpreting service prominence |  | 1 |  |  |  | **Not cited** | |
| 5.2.12 | Instant setup and direct tuning for DVB-S/S2/S2X services |  |  |  |  |  | No requirement | |
| 5.2.12.1 | Introduction |  |  |  |  |  | No requirement | |
| 5.2.12.2 | First time installation: Instant Setup | 1 |  |  |  |  | **Not cited** | |
| 5.2.12.3 | Direct Tuning |  |  |  |  |  | No requirement | |
| 5.2.12.4 | DVBSDeliveryParameters for Instant Setup and Direct Tuning | 2 |  | 8a |  | `SL283-1`, `SL283-2`, `SL283-3` | Cited | |
| 5.2.13 | Service Instance precedence | 22 | 1 |  |  |  | **Not cited** | Client behaviour: not shown by a document, so not checked ([#273](https://github.com/paulhiggs/dvb-i-tools/issues/273)) |
| 5.2.14 | Describing an application in the XML AIT |  |  |  |  | `AIT006a`, `AIT006b` | Cited | |
| 5.3 | Service List Entry Points |  |  |  |  |  | No requirement | |
| 5.3.1 | Service List Entry Point schema |  |  |  | yes | `SR003`, `SR005` | Cited | |
| 5.3.2 | ServiceListEntryPoints |  |  | 9 | yes |  | No requirement | |
| 5.3.3 | OrganizationType |  |  | 10 | yes |  | No requirement | |
| 5.3.4 | ProviderOfferingType |  |  | 11 | yes |  | No requirement | |
| 5.3.5 | ServiceListOfferingType | 6 | 6 | 12 | yes | `SLO001`, `SLO002`, `SLO003`, `SR082-31`, `SR082-32`, `SR082-34`, `SR082-35`, `SR082-44-2`, `SR082-50`, `SR082-60-6`, `SR082-70` | Cited | |
| 5.3.6 | DeliveryType |  |  |  |  |  | No requirement | |
| 5.3.6.1 | Overview | 5 |  | 12a, 12b | yes | `REQ010` | Cited | |
| 5.3.6.2 | AbstractDeliveryType |  | 1 | 12c | yes |  | **Not cited** | |
| 5.3.6.3 | AbstractIPDeliveryType |  |  | 12d | yes |  | No requirement | |
| 5.3.6.4 | NoAdditionalIPParametersType |  |  |  | yes |  | No requirement | |
| 5.3.6.5 | DVBTDeliveryType |  |  | 12e | yes | `SL025-10a`, `SL025-10i`, `SL025-10j`, `SR082-40a`, `SR082-40i`, `SR082-40j` | Cited | |
| 5.3.6.6 | DVBCDeliveryType |  |  | 12f | yes |  | No requirement | |
| 5.3.6.7 | DVBSDeliveryType |  | 1 | 12g | yes | `SL025-10b` | Cited | |
| 5.3.6.8 | ApplicationTypeListType | 2 |  | 12h | yes | `SL025-10c`, `SL025-10g` | Cited | |
| 5.3.6.9 | ApplicationType |  |  | 12i | yes | `SL025-10d` | Cited | |
| 5.3.7 | ServiceListURIType |  |  | 12j | yes |  | No requirement | |
| 5.4 | Schema |  |  |  |  |  | No requirement | |
| 5.4.1 | Schema declaration |  |  |  | yes | `PL003`, `SL003` | Cited | |
| 5.4.2 | Entity definitions |  |  | 13 |  |  | No requirement | |
| 5.5 | Service Lists |  |  |  |  |  | No requirement | |
| 5.5.1 | ServiceList | 2 | 4 | 14 | yes | `SI053`, `SL004`, `SL032`, `SL040-11`, `SL051`, `SL052`, `SL053`, `SL282` | Cited | |
| 5.5.2 | ServiceType | 2 | 5 | 15 | yes | `SL130`, `SL131`, `SL161`, `SL162`, `SL163`, `SL164`, `SL165`, `SL170-21`, `SL170-22`, `SL170-23`, `SL170-24`, `SL170-25` and 4 more | Cited | |
| 5.5.3 | Convenience types |  |  |  |  |  | No requirement | |
| 5.5.3.1 | ServiceIdentifierType |  |  |  | yes |  | No requirement | |
| 5.5.3.2 | SubscriptionPackageType |  |  |  | yes |  | No requirement | |
| 5.5.4 | ServiceInstanceType |  |  | 16, 17 | yes | `SI011`, `SI012`, `SI020-33`, `SI020-35`, `SI153`, `SI156`, `SI157a`, `SI157b`, `SI158`, `SI159`, `SI160`, `SI161` and 1 more | Cited | |
| 5.5.5 | ContentAttributesType |  | 1 | 18 | yes | `SI061`, `SI062`, `SI072`, `SI082`, `SI091`, `SI092`, `SI093` | Cited | |
| 5.5.6 | ContentGuideSourceListType |  |  | 19 | yes |  | No requirement | |
| 5.5.7 | ContentGuideSourceType |  | 5 | 20 | yes | `RSP002`, `SL070-14a`, `SL070-16a`, `SL070-16d`, `SL070-18b`, `SL070-20a`, `SL071`, `SL080-3-42`, `SL080-14a`, `SL080-16a`, `SL080-18b`, `SL080-20a` and 1 more | Cited | |
| 5.5.8 | DVBTripletType |  |  | 21 | yes |  | No requirement | |
| 5.5.9 | ExtendedURIType And ExtendedURIPathType |  |  | 22, 22a | yes |  | No requirement | |
| 5.5.10 | LCNTableEntryType | 1 | 2 | 23 | yes | `SL263`, `SL264`, `SL266`, `SL267` | Cited | |
| 5.5.11 | LCNTableListType |  |  | 24 | yes |  | No requirement | |
| 5.5.12 | LCNTableType | 4 | 2 | 25 | yes | `SL241`, `SL243`, `SL244`, `SL247`, `SL262` | Cited | |
| 5.5.13 | McastType |  |  |  |  |  | No requirement | |
| 5.5.14 | RTSPURLType |  |  |  |  |  | No requirement | |
| 5.5.15 | ServiceAvailabilityType |  |  | 26 | yes | `SI124`, `SI125` | Cited | |
| 5.5.16 | ServiceDaysList |  |  |  | yes |  | No requirement | |
| 5.5.17 | ZuluTimeType |  |  |  | yes |  | No requirement | |
| 5.5.18 | Delivery parameters |  |  |  |  |  | No requirement | |
| 5.5.18.1 | DVBTDeliveryParametersType |  |  | 27 | yes | `SI182`, `SI183` | Cited | |
| 5.5.18.2 | DVBSDeliveryParametersType | 8 |  | 28 | yes | `SI201a`, `SI201b`, `SI202a`, `SI202b`, `SI203a`, `SI203b`, `SI204a`, `SI204b`, `SI204c`, `SI204k`, `SI204l`, `SI204m` and 2 more | Cited | |
| 5.5.18.3 | DVBCDeliveryParametersType |  |  | 29 | yes | `SI191`, `SI192`, `SI193` | Cited | |
| 5.5.18.4 | RTSPDeliveryParametersType |  | 1 | 30 | yes |  | **Not cited** | |
| 5.5.18.5 | MulticastTSDeliveryParametersType |  | 1 | 31 | yes | `SI235-1` | Cited | |
| 5.5.18.6 | DASHDeliveryParametersType |  | 1 | 32 | yes | `CD001`, `SI174` | Cited | |
| 5.5.18.7 | SATIPDeliveryParametersType | 1 |  | 33 | yes |  | **Not cited** | |
| 5.5.18.8 | IdentifierBasedDeliveryParametersType |  |  | 33a | yes |  | No requirement | |
| 5.5.19 | FTAContentManagementType |  |  | 34 | yes |  | No requirement | |
| 5.5.20 | ContentProtectionType | 2 |  | 35 | yes | `SI032`, `SI033`, `SI034`, `SI042`, `SI043`, `SI044`, `SI045`, `SI046` | Cited | |
| 5.5.21 | Void |  |  |  |  |  | No requirement | |
| 5.5.22 | Void |  |  | 36 |  |  | No requirement | |
| 5.5.23 | ExtensionBaseType |  | 1 | 37 | yes | `SI179-100`, `SI237-100`, `SL211-100`, `SR082-40h-100`, `SR089-100` | Cited | |
| 5.5.24 | VideoAttributesType |  | 1 | 37a | yes | `SI084` | Cited | |
| 5.5.25 | SubscriptionPackageListType | 1 |  | 37b | yes | `SL063` | Cited | |
| 5.5.26 | NVODType |  | 1 | 37c | yes | `SL221`, `SL222`, `SL224a`, `SL224b`, `SL225a`, `SL225b`, `SL225c`, `SL227` | Cited | |
| 5.5.27 | Service Prominence |  |  | 37d, 37e | yes | `SL230`, `SL231`, `SL232`, `SL233`, `SL234` | Cited | |
| 5.5.28 | ParentalRatingType | 2 | 1 | 37f | yes | `SI242`, `SL251`, `SL252`, `SL253` | Cited | |
| 5.5.29 | LCNRangeType | 17 | 7 | 37g | yes | `SL265`, `SL268` | Cited | |
| 5.5.30 | CMCDInitialisationType | 7 | 6 | 37h | yes | `CD002`, `CD011-12`, `CD011-25a`, `CD011-27c`, `CD011-31`, `CD012-21b`, `CD012-21c`, `CD012-21d`, `CD012-21f`, `CD012-25a`, `CD012-25b-11`, `CD012-27a` and 3 more | Cited | |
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
| 5.7.1 | Playlist |  |  | 39 | yes | `PL004`, `PL012` | Cited | |
| 6 | Content Guide Metadata |  |  |  |  |  | No requirement | |
| 6.1 | Introduction |  |  |  |  | `REQ002`, `SL201`, `SL202` | Cited | |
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
| 6.5.2 | Timestamp filtered schedule request |  |  |  |  | `REQ002` | Cited | |
| 6.5.2.1 | Introduction | 14 |  |  |  | `REQ004`, `REQ005` | Cited | |
| 6.5.2.2 | Request schedule by Service ID | 8 | 1 |  |  | `REQ003` | Cited | |
| 6.5.3 | Now/Next filtered schedule request |  |  |  |  | `REQ002`, `REQ003` | Cited | |
| 6.5.3.1 | Introduction | 5 | 1 |  |  |  | **Not cited** | |
| 6.5.3.2 | Polling of Now/Next filtered schedule request end-point |  | 1 |  |  |  | **Not cited** | |
| 6.5.4 | Response |  |  |  |  |  | No requirement | |
| 6.5.4.1 | Introduction | 9 |  |  |  | `PI101`, `PLT022` | Cited | |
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
| 6.6.2 | Request | 15 |  |  |  | `PLT023`, `PT015`, `REQ002`, `REQ006` | Cited | |
| 6.6.3 | Response | 5 |  |  |  | `PI101`, `PLT022` | Cited | |
| 6.7 | More Episodes request |  |  |  |  |  | No requirement | |
| 6.7.1 | Introduction |  |  |  |  |  | No requirement | |
| 6.7.2 | Request | 11 | 1 |  |  | `REQ002` | Cited | |
| 6.7.3 | Response | 17 | 1 |  |  | `GI114`, `PI101`, `PLT022` | Cited | |
| 6.8 | Group Information (Box Set) request |  |  |  |  |  | No requirement | |
| 6.8.1 | Introduction |  |  |  |  |  | No requirement | |
| 6.8.2 | Box Set Categories |  |  |  |  |  | No requirement | |
| 6.8.2.1 | Introduction |  |  |  |  |  | No requirement | |
| 6.8.2.2 | Request | 5 |  |  |  | `REQ002` | Cited | |
| 6.8.2.3 | Response | 9 |  |  |  | `GI111`, `GI112`, `GI113`, `PI101`, `PLT022` | Cited | |
| 6.8.3 | Box Set Lists |  |  |  |  |  | No requirement | |
| 6.8.3.1 | Introduction |  |  |  |  |  | No requirement | |
| 6.8.3.2 | Request | 11 |  |  |  | `REQ002`, `REQ007`, `REQ008` | Cited | |
| 6.8.3.3 | Response | 11 |  |  |  | `GI111`, `GI112`, `GI113`, `PI101`, `PLT022`, `REQ007` | Cited | |
| 6.8.4 | Box Set Contents |  |  |  |  |  | No requirement | |
| 6.8.4.1 | Introduction |  |  |  |  |  | No requirement | |
| 6.8.4.2 | Request | 12 |  |  |  | `GIC113`, `GIC116`, `GIC117`, `GIC118`, `REQ002`, `REQ007`, `REQ009` | Cited | |
| 6.8.4.3 | Response | 18 | 1 |  |  | `GIC112`, `GIC113`, `GIC115`, `GIC116`, `GIC117`, `GIC118`, `PI101`, `PLT022`, `REQ007` | Cited | |
| 6.9 | Pagination of results | 17 | 4 | 40 |  | `VP001`, `VP010`, `VP011`, `VP012`, `VP013`, `VP014`, `VP015`, `VP020`, `VP021`, `VP022`, `VP030`, `VP031` | Cited | |
| 6.10 | Metadata profile |  |  |  |  |  | No requirement | |
| 6.10.1 | Schema overview |  |  |  |  | `CG002`, `PI101`, `PLT022` | Cited | |
| 6.10.1.1 | Introduction | 3 | 1 |  |  | `CG004`, `CG006` | Cited | |
| 6.10.1.2 | Language information |  |  |  |  |  | No requirement | |
| 6.10.2 | Void |  |  |  |  |  | No requirement | |
| 6.10.3 | Table syntax | 1 |  |  |  |  | **Not cited** | |
| 6.10.4 | ProgramInformation element | 5 |  | 41 |  | `PI012`, `PI022`, `PI032`, `PI043`, `PI044`, `PI046` | Cited | |
| 6.10.5 | BasicDescription elements |  |  |  |  | `${errCode}-14`, `${errCode}-21`, `BD011-12`, `BD012-14`, `BD012-16`, `BD012-17`, `BD012-20`, `BD013-1`, `BD013-2`, `BD021-13`, `BD021-15`, `BD021-16` and 16 more | Cited | |
| 6.10.5.1 | Introduction |  |  |  |  |  | No requirement | |
| 6.10.5.2 | ProgramInformation.BasicDescription element [Schedules] | 14 |  | 42 |  | `BD011-12`, `BD012-14`, `BD012-16`, `BD012-17`, `BD012-20`, `BD013-1`, `BD013-2`, `SL170-12` | Cited | |
| 6.10.5.3 | ProgramInformation.BasicDescription element [Detailed Programme Information] | 19 |  | 43 |  | `BD021-13`, `BD021-15`, `BD021-16`, `BD022-11`, `BD022-12`, `BD022-13`, `BD022-16`, `BD022-18`, `BD023-11`, `BD023-12`, `BD027-11`, `BD027-21` | Cited | |
| 6.10.5.4 | ProgramInformation.BasicDescription element [Box Set Contents] | 7 |  | 44 |  |  | **Not cited** | |
| 6.10.5.5 | ProgramInformation.BasicDescription element [More Episodes] | 4 |  | 45 |  |  | **Not cited** | |
| 6.10.5.6 | GroupInformation.BasicDescription element [Box Set List, Box Set Contents] | 21 |  | 46, 46a |  | `BD091-11`, `BD091-12`, `BD092-14`, `BD093-13`, `MB021`, `MB022`, `MB023`, `MC013`, `MC023`, `TA003`, `TA011` | Cited | |
| 6.10.5.7 | GroupInformation.BasicDescription element [More Episodes] |  |  | 47 |  |  | No requirement | |
| 6.10.5.8 | GroupInformation.BasicDescription element [Box Set Categories] | 11 |  | 48, 49 |  | `BD082-14`, `BD083-14`, `BD083-19` | Cited | |
| 6.10.6 | Schedule element | 1 |  | 50 |  | `PLT020`, `VS012` | Cited | |
| 6.10.7 | ScheduleEvent element | 5 |  | 51 |  | `${prefix}006`, `BE012`, `BE021`, `SE005`, `SE012`, `SE031`, `SE032`, `SE041`, `SE042`, `SE043`, `SE049`, `SE051` | Cited | |
| 6.10.8 | OnDemandProgram element |  |  |  |  | `OD020-1`, `OD020-2`, `OD030-4` | Cited | |
| 6.10.8.1 | Introduction |  |  |  |  |  | No requirement | |
| 6.10.8.2 | OnDemandProgram element [Schedules, Detailed Programme Information] | 10 |  | 52 |  | `OD010`, `OD011`, `OD020-1`, `OD020-2`, `OD030-4`, `OD062`, `OD070` | Cited | |
| 6.10.8.3 | OnDemandProgram element [More Episodes] | 9 |  | 53 |  | `OD011` | Cited | |
| 6.10.8.4 | OnDemandProgram element [Box Set Contents] | 9 |  | 54 |  | `OD011` | Cited | |
| 6.10.9 | AVAttributes element | 1 | 1 | 55 |  | `AV042` | Cited | |
| 6.10.10 | AudioAttributes element | 3 | 1 | 56 |  | `AV007`, `AV012`, `AV016`, `AV020`, `SI052`, `SI055` | Cited | |
| 6.10.11 | VideoAttributes element | 6 | 1 | 57 |  | `AV032` | Cited | |
| 6.10.12 | Void |  |  | 58 |  |  | No requirement | |
| 6.10.13 | RelatedMaterial element | 5 |  | 59 |  | `${errCode}-2`, `RMME001-10`, `RMME001-27`, `RMME001-29`, `RMPSI001-10`, `RMPSI001-23`, `RMPSI001-24`, `RMPSI001-28` | Cited | |
| 6.10.14 | CreditsItem element | 11 |  | 60 |  | `BD026-6`, `BD026-11-2`, `BD026-11-3`, `BD026-11-4`, `BD026-11-5`, `BD026-16`, `BD026-21-2`, `BD026-21-3`, `BD026-31`, `BD026-51`, `BD026-52`, `BD026-53` and 2 more | Cited | |
| 6.10.15 | ParentalGuidance element | 9 |  | 61 |  | `BD014-5`, `BD014-23`, `BD014-24`, `BD014-31`, `BD014-50-2`, `BD014-60`, `BD025-11`, `BD025-12`, `BD025-21`, `BD025-22`, `BD025-23`, `BD025-32` and 3 more | Cited | |
| 6.10.16 | InstanceDescription element | 8 | 1 | 62 |  | `ID009`, `ID011-2`, `ID012`, `ID014`, `ID015-1`, `ID017`, `ID018`, `ID022-2`, `ID032-1`, `ID033`, `ID050`, `ID051` | Cited | |
| 6.10.17 | GroupInformation element |  |  |  |  | `GI011`, `GI014`, `GI022` | Cited | |
| 6.10.17.1 | Introduction |  |  |  |  |  | No requirement | |
| 6.10.17.2 | GroupInformation element [Box Set Categories, Box Set Lists, Box Set Contents] | 14 |  | 63 |  | `BD001`, `GI043`, `GIB013`, `GIB023`, `GIB042`, `GIB045`, `GIB046` | Cited | |
| 6.10.17.3 | GroupInformation element [Now/Next Filtered Schedules] | 5 |  | 64 |  | `GIS011`, `GIS015` | Cited | |
| 6.10.17.4 | GroupInformation element [More Episodes] | 4 |  | 65 |  | `GIM001`, `GIM004-1`, `GIM012`, `GIM013`, `GIM014` | Cited | |
| 6.10.18 | BroadcastEvent element | 8 |  | 65a |  | `${prefix}006`, `BE012`, `BE021`, `SE005`, `SE012`, `SE031`, `SE032`, `SE041`, `SE042`, `SE043`, `SE049`, `SE051` | Cited | |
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
| 7.3 | Use of HTTP over TLS | 3 | 1 |  |  |  | **Not cited** | Network and certificate practice: not shown by a document, so not checked ([#273](https://github.com/paulhiggs/dvb-i-tools/issues/273)) |
| 7.4 | Use of DNS features |  |  |  |  |  | No requirement | |
| 7.4.1 | DNSSEC |  | 1 |  |  |  | **Not cited** | Network and certificate practice: not shown by a document, so not checked ([#273](https://github.com/paulhiggs/dvb-i-tools/issues/273)) |
| 7.4.2 | DNS round robin |  | 3 |  |  |  | **Not cited** | Network and certificate practice: not shown by a document, so not checked ([#273](https://github.com/paulhiggs/dvb-i-tools/issues/273)) |
| 7.5 | Content Digest |  |  |  |  |  | No requirement | |
| 7.5.1 | General |  |  |  |  | `RMPSI001-25b`, `RMPSI001-25c`, `RMPSI001-25d`, `RMPSI001-25f`, `RMPSI001-25g`, `SA015c`, `SA015d`, `SA015f`, `SA015g`, `SA015u`, `SI025c`, `SI025d` and 7 more | Cited | |
| 7.5.2 | Digest values |  |  |  |  | `RMPSI001-25a`, `RMPSI001-25f`, `SA015a`, `SA015f`, `SI025a`, `SI025f`, `SL040-10-6f` | Cited | |
| 7.5.3 | Considerations |  | 2 |  |  | `RMPSI001-25h` | Cited | |
| 7.6 | Signature policies |  |  |  |  |  | No requirement | |
| 7.6.1 | Introduction |  |  |  |  |  | No requirement | |
| 7.6.2 | Components of a Signature Policy |  |  |  |  |  | No requirement | |
| 7.6.2.1 | Introduction |  |  |  |  | `AIT027-2`, `JWS001`, `PL014-2`, `SA021-2`, `SI020-32-7-2`, `SI026-2`, `SI177-2`, `SL040-10-7-2`, `SL080-14c-2`, `SL080-18c-2`, `SL150-22-7-2`, `SR082-37-2` and 1 more | Cited | |
| 7.6.2.2 | Signature Policy syntax |  |  |  | yes |  | No requirement | |
| 7.6.2.3 | Signature Policy semantics | 3 |  | 77c, 77d |  | `${errCode}-02`, `AIT027-3`, `JWS004`, `JWS007`, `JWS008`, `JWS009`, `PL014-3`, `SA021-3`, `SL040-10-7-3`, `SL060-01`, `SR082-37-3`, `TLS001` and 3 more | Cited | |
| 7.6.2.4 | Constraints |  |  |  |  |  | No requirement | |
| 7.6.2.5 | Reporting | 8 |  |  |  | `JWS010` | Cited | `JWS010` checks that a server gives a Reporting-Endpoints header. The client's reports are not shown by a document, so not checked ([#273](https://github.com/paulhiggs/dvb-i-tools/issues/273)) |
| 7.7 | Authentication of DVB-I documents and data |  |  |  |  |  | No requirement | |
| 7.7.1 | Signature methods |  |  |  |  |  | No requirement | |
| 7.7.1.1 | Introduction |  |  |  |  |  | No requirement | |
| 7.7.1.2 | Detached JWS | 1 |  |  |  | `JWS002`, `JWS003`, `JWS005` | Cited | |
| 7.7.2 | Signature algorithms |  |  |  |  | `JWS006` | Cited | |
| 7.8 | Certificates |  |  |  |  |  | No requirement | |
| 7.8.1 | Introduction |  |  |  |  |  | No requirement | |
| 7.8.2 | Recommendations |  | 1 |  |  |  | **Not cited** | Network and certificate practice: not shown by a document, so not checked ([#273](https://github.com/paulhiggs/dvb-i-tools/issues/273)) |
| 8 | Interoperability Points |  |  |  |  |  | No requirement | |
| 8.1 | Introduction | 1 |  |  |  |  | **Not cited** | Requirements of an interoperability point on clients: not shown by a document, so not checked ([#273](https://github.com/paulhiggs/dvb-i-tools/issues/273)) |
| 8.2 | Interoperability Point - IP0 |  | 1 |  |  |  | **Not cited** | Requirements of an interoperability point on clients: not shown by a document, so not checked ([#273](https://github.com/paulhiggs/dvb-i-tools/issues/273)) |
| 8.3 | Interoperability Point - IP1 |  |  |  |  |  | No requirement | |
| 8.4 | Interoperability Point - IP2 |  |  |  |  |  | No requirement | |
| 8.5 | Service features |  |  |  |  |  | No requirement | |
| 8.5.1 | Introduction |  | 1 |  |  |  | **Not cited** | Requirements of an interoperability point on clients: not shown by a document, so not checked ([#273](https://github.com/paulhiggs/dvb-i-tools/issues/273)) |
| 8.5.2 | Service Delivery | 3 | 1 | 78 |  |  | **Not cited** | Requirements of an interoperability point on clients: not shown by a document, so not checked ([#273](https://github.com/paulhiggs/dvb-i-tools/issues/273)) |
| 8.5.3 | Service Discovery |  |  |  |  |  | No requirement | |
| 8.5.3.1 | Service List discovery during installation phase | 1 |  | 79 |  |  | **Not cited** | Requirements of an interoperability point on clients: not shown by a document, so not checked ([#273](https://github.com/paulhiggs/dvb-i-tools/issues/273)) |
| 8.5.3.2 | Support of service discovery metadata | 3 |  | 80, 81, 82, 83, 83a, 84, 85, 86, 86a, 87, 88, 89, 90, 91, 92, 93, 94, 95, 96, 97, 98, 99, 100, 101, 102, 103, 104, 105, 105a, 105b, 105c, 105d, 105e, 105f, 105g | yes |  | **Not cited** | Requirements of an interoperability point on clients: not shown by a document, so not checked ([#273](https://github.com/paulhiggs/dvb-i-tools/issues/273)) |
| 8.5.4 | Other Service Characteristics |  |  |  |  |  | No requirement | |
| 8.5.4.1 | Automatic update | 2 | 1 |  |  |  | **Not cited** | Requirements of an interoperability point on clients: not shown by a document, so not checked ([#273](https://github.com/paulhiggs/dvb-i-tools/issues/273)) |
| 8.5.4.2 | CMCD |  | 1 |  |  |  | **Not cited** | Requirements of an interoperability point on clients: not shown by a document, so not checked ([#273](https://github.com/paulhiggs/dvb-i-tools/issues/273)) |
| 8.6 | Content Guide Features | 1 |  |  |  |  | **Not cited** | Requirements of an interoperability point on clients: not shown by a document, so not checked ([#273](https://github.com/paulhiggs/dvb-i-tools/issues/273)) |
| 9 | Carriage |  |  |  |  |  | No requirement | |
| 9.1 | Introduction |  |  |  |  |  | No requirement | |
| 9.2 | Carriage in DVB-SI |  |  |  |  |  | No requirement | |
| 9.3 | Carriage in MBMS system |  |  |  |  |  | No requirement | |
| 9.3.1 | Service class signalling | 2 |  | 106 |  |  | **Not cited** | MBMS client and network behaviour: not shown by a document, so not checked ([#273](https://github.com/paulhiggs/dvb-i-tools/issues/273)) |
| 9.3.2 | MBMS client behaviour | 1 |  |  |  |  | **Not cited** | MBMS client and network behaviour: not shown by a document, so not checked ([#273](https://github.com/paulhiggs/dvb-i-tools/issues/273)) |
| 9.3.3 | DVB-I client behaviour | 6 |  |  |  |  | **Not cited** | MBMS client and network behaviour: not shown by a document, so not checked ([#273](https://github.com/paulhiggs/dvb-i-tools/issues/273)) |
| Annex A | Schemas (normative) |  |  |  |  |  | No requirement | |
| A.1 | DVB-I Service discovery schema |  |  |  | yes | `PL010`, `SL010` | Cited | |
| A.2 | DVB-I Service List discovery schema |  |  |  | yes | `SR010` | Cited | |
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
| D.4 | ServiceTypeCS |  | 3 | D.1 |  |  | **Not cited** | The use of the ServiceTypeCS terms depends on the content of the service, which a document does not show ([#273](https://github.com/paulhiggs/dvb-i-tools/issues/273)) |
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
| I.2 | WebSocket server and JSON-RPC implementation | 7 |  |  |  |  | **Not cited** | Client behaviour: not shown by a document, so not checked ([#273](https://github.com/paulhiggs/dvb-i-tools/issues/273)) |
| I.3 | Exchange of information about media component selection | 2 |  |  |  |  | **Not cited** | Client behaviour: not shown by a document, so not checked ([#273](https://github.com/paulhiggs/dvb-i-tools/issues/273)) |
| I.4 | Exchange of information about default accessibility preferences | 4 | 1 |  |  |  | **Not cited** | Client behaviour: not shown by a document, so not checked ([#273](https://github.com/paulhiggs/dvb-i-tools/issues/273)) |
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
| K.2.1 | Version 1 |  | 2 |  |  | `SI239a` | Cited | |
| K.3 | Example |  |  |  |  |  | No requirement | |

These A177 references are cited by findings, but are not clauses of A177r8 (a table without its clause, or a clause of an earlier revision):

| Reference | Codes | Notes |
|---|---|---|
| 7.3.1 | `SI020-31`, `SL150-21` | |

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
| 4.14 |  | `AR041-4-100b`, `BD011-2-2-100b`, `BD012-2-2-100b`, `BD014-50-4-100b`, `CG005-2-100b`, `ID021-100b`, `PI010-2-100b`, `PI103-2-100b`, `SI010-4-100b`, `SI013-100b`, `SL012b`, `SL020-4-100b` and 14 more | Cited | |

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
| 2 |  | `CD011-12`, `CD011-27c`, `CD012-21a`, `CD012-27c` | Cited | |
| 3.2 |  | `CD011-25b-03`, `CD012-25b-03`, `CD012-25b-04` | Cited | |
| table 1 |  | `CD011-23-18`, `CD011-25b-01`, `CD012-25b-01`, `CD012-25b-04` | Cited | |

### CTA-5004-B

| Clause | Referred to from | Codes | Status | Notes |
|---|---|---|---|---|
| (whole specification) | 2.1, 5.5.30, 8.5.4.2 |  | **Not cited** | |
| 2 | 5.5.30 |  | **Not cited** | |
| 2.1 | 5.5.30 | `CD011-27c`, `CD012-21a`, `CD012-27c` | Cited | |
| 2.2 | 5.5.30 | `CD011-25b-21`, `CD011-25b-22`, `CD012-21e`, `CD012-25b-21`, `CD012-25b-22` | Cited | |
| 3.3 | 5.5.30 |  | **Not cited** | |
| 4.1 |  | `CD011-25b-03`, `CD012-25b-03`, `CD012-25b-04`, `CD012-25b-31` | Cited | |
| table 1 | 5.5.30 | `CD011-25b-01`, `CD012-25b-01`, `CD012-25b-04` | Cited | |

### DASH Industry Forum

| Clause | Referred to from | Codes | Status | Notes |
|---|---|---|---|---|
| (whole specification) | 2.1, 5.5.31 |  | **Not cited** | |

### DVB Bugzilla 3387

| Clause | Referred to from | Codes | Status | Notes |
|---|---|---|---|---|
| (whole specification) |  | `AV051-74` | Cited | |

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
| annex Q |  | `SL150-51-22a`, `SL150-51-22b` | Cited | |
| table 5 | 5.2.4.2 |  | **Not cited** | |
| table Q.1 | Annex H |  | **Not cited** | |

### ETSI TS 102 809

| Clause | Referred to from | Codes | Status | Notes |
|---|---|---|---|---|
| (whole specification) | 2.1, 5.1.3.2, 5.1.3.8, 5.2.3.1, 5.2.3.3, 5.2.14, 6.2.2, 7.2.1.5 |  | **Not cited** | |
| 5.2.2 | 5.2.3.1 |  | **Not cited** | |
| 5.3 | 5.2.3.3 |  | **Not cited** | |
| 5.4 |  | `AIT002`, `AIT003`, `AIT004`, `AIT006a`, `AIT006b` | Cited | |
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
| 6.3.4 |  | `SL170-10`, `SL170-11`, `SL170-13`, `SL170-14`, `SL170-15` | Cited | |
| 6.3.5 |  | `SI112-83e` | Cited | |
| A.22 |  | `SL150-51-13a`, `SL150-51-23b`, `SL150-51-33b`, `SL150-51-43b` | Cited | |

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
| (whole specification) |  | `LANG001`, `LANG002` | Cited | |
| 2.1 |  | `CG005-2-100a`, `SL012a`, `SL064-100a`, `SL245-100a` | Cited | |
| 2.2.5 |  | `LANG001` | Cited | |
| 2.2.8 |  | `LANG002` | Cited | |
| 2.2.9 |  | `LANG001` | Cited | |
| 3.1.6 |  | `LANG002` | Cited | |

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
| 2 |  | `SA014` | Cited | |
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
| B.2.6 |  | `SI112-83e` | Cited | |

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
| `AIT001-1`, `MKT015-1`, `SL001-1` | fatal |  | [schema_checks.ts:370](packages/validator/lib/schema_checks.ts#L370) | yes |
| `AIT002` | error | ETSI TS 102 809 clause 5.4 | [ait_check.ts:516](packages/validator/lib/ait_check.ts#L516) | yes |
| `AIT003` | error | ETSI TS 102 809 clause 5.4 | [ait_check.ts:535](packages/validator/lib/ait_check.ts#L535) | yes |
| `AIT004` | error | ETSI TS 102 809 clause 5.4 | [ait_check.ts:547](packages/validator/lib/ait_check.ts#L547) | yes |
| `AIT005:2009`, `AIT005:2026`, `CG003:2`, `CG003:3`, `PL005:7`, `SL005:0`, `SL005:3`, `SL005:4` and 8 more | error |  | [schema_checks.ts:227](packages/validator/lib/schema_checks.ts#L227) | yes |
| `AIT006a` | warning | ETSI TS 102 809 clause 5.4, and A177r8 clause 5.2.14 | [ait_check.ts:327](packages/validator/lib/ait_check.ts#L327) | yes |
| `AIT006b` | warning | ETSI TS 102 809 clause 5.4, and A177r8 clause 5.2.14 | [ait_check.ts:337](packages/validator/lib/ait_check.ts#L337) | **no** |
| `AIT010` | information | A177r8 clause 5.2.4.1, 5.2.4.2 | [ait_check.ts:383](packages/validator/lib/ait_check.ts#L383) | yes |
| `AIT011` | information | A177r8 clause 5.2.4.2 | [ait_check.ts:356](packages/validator/lib/ait_check.ts#L356) | yes |
| `AIT012` | warning | A177r8 clause 5.2.4.2 | [ait_check.ts:367](packages/validator/lib/ait_check.ts#L367) | yes |
| `AIT013` | warning | A177r8 clause 5.2.4.2 | [ait_check.ts:396](packages/validator/lib/ait_check.ts#L396) | yes |
| `AIT014` | warning | A177r8 clause 5.2.4.2 | [ait_check.ts:412](packages/validator/lib/ait_check.ts#L412) | yes |
| `AIT015` | error | A177r8 clause 5.2.4.3<br>A177r8 clause 5.2.4.4.1 | [ait_check.ts:431](packages/validator/lib/ait_check.ts#L431) | yes |
| `AIT016` | error | ETSI TS 102 809 clause 5.4.4.17 | [ait_check.ts:185](packages/validator/lib/ait_check.ts#L185) | yes |
| `AIT017` | error | A177r8 clause 5.2.4.3 | [ait_check.ts:198](packages/validator/lib/ait_check.ts#L198) | yes |
| `AIT018` | information |  | [ait_check.ts:221](packages/validator/lib/ait_check.ts#L221) | yes |
| `AIT019` | warning | A177r8 clause 5.2.4.3, 5.2.4.4.6 | [ait_check.ts:210](packages/validator/lib/ait_check.ts#L210) | yes |
| `AIT020` | warning | A177r8 clause 5.2.4.1 | [ait_check.ts:584](packages/validator/lib/ait_check.ts#L584) | yes |
| `AIT021` | information | A177r8 clause 5.2.4.4.5 | [ait_check.ts:594](packages/validator/lib/ait_check.ts#L594) | yes |
| `AIT024` | warning | A177r8 clause 5.2.4.2 | [ait_check.ts:237](packages/validator/lib/ait_check.ts#L237) | yes |
| `AIT025` | warning | ETSI TS 102 796 clause 7.2.3.1 | [ait_check.ts:249](packages/validator/lib/ait_check.ts#L249) | yes |
| `AIT026` | warning | ETSI TS 102 796 clause 7.2.3.1 | [ait_check.ts:259](packages/validator/lib/ait_check.ts#L259) | yes |
| `AIT027-1` | information |  | [ait_check.ts:283](packages/validator/lib/ait_check.ts#L283) | yes |
| `AIT027-2` | warning | A177r8 clause 7.6.2.1, and SignaturePolicies in tables 9 and 14 | [ait_check.ts:291](packages/validator/lib/ait_check.ts#L291) | yes |
| `AIT027-3` | warning | A177r8 clause 7.6.2.3, table 77d | [ait_check.ts:308](packages/validator/lib/ait_check.ts#L308) | yes |
| `AIT029` | information | A177r8 clause 5.2.3.1 | [ait_check.ts:462](packages/validator/lib/ait_check.ts#L462) | yes |
| `AIT030` | error |  | [ait_check.ts:649](packages/validator/lib/ait_check.ts#L649) | yes |
| `AIT031` | error |  | [ait_check.ts:651](packages/validator/lib/ait_check.ts#L651) | yes |
| `AR011` | error | A177r8 clause 5.6.2.1 | [sl_region_checks.ts:90](packages/validator/lib/sl_region_checks.ts#L90) | yes |
| `AR012` | error | A177r8 clause 5.6.2.1, table 38 | [sl_region_checks.ts:102](packages/validator/lib/sl_region_checks.ts#L102) | yes |
| `AR013` | error | A177r8 clause 5.6.2.1, table 38 | [sl_region_checks.ts:119](packages/validator/lib/sl_region_checks.ts#L119) | **no** |
| `AR020` | error | A177r8 clause 5.6.2.1, table 38 | [sl_region_checks.ts:147](packages/validator/lib/sl_region_checks.ts#L147) | **no** |
| `AR021` | error | A177r8 clause 5.6.2.1, table 38 | [sl_region_checks.ts:130](packages/validator/lib/sl_region_checks.ts#L130) | yes |
| `AR031` | error | A177r8 clause 5.6.2.1 | [sl_region_checks.ts:158](packages/validator/lib/sl_region_checks.ts#L158) | yes |
| `AR032` | error | A177r8 clause 5.6.2.1, table 38 | [sl_region_checks.ts:49](packages/validator/lib/sl_region_checks.ts#L49) | yes |
| `AR033` | error | A177r8 clause 5.6.2.1, table 38 | [sl_region_checks.ts:73](packages/validator/lib/sl_region_checks.ts#L73) | yes |
| `AR034` | error | A177r8 clause 5.6.2.1, table 38 | [sl_region_checks.ts:64](packages/validator/lib/sl_region_checks.ts#L64) | yes |
| `AR041-1`, `SI010-1`, `SL020-1`, `SL021-1` | error | A177r8 clause 5.2.10 | [multilingual_element.ts:176](packages/validator/lib/multilingual_element.ts#L176) | yes |
| `AR041-2`, `BD026-13-2`, `BD026-14-2`, `SI010-2`, `SL020-2`, `SL021-2`, `SL070-1-2`, `SL070-2-2` and 4 more | error | A177r8 clause 5.2.10 | [multilingual_element.ts:190](packages/validator/lib/multilingual_element.ts#L190) | yes |
| `AR041-4-100b`, `BD011-2-2-100b`, `BD012-2-2-100b`, `BD014-50-4-100b`, `CG005-2-100b`, `ID021-100b`, `PI010-2-100b`, `PI103-2-100b` and 18 more | warning | A184 clause 4.14 | [multilingual_element.ts:52](packages/validator/lib/multilingual_element.ts#L52) | yes |
| `AR051` | error | A177r8 clause 5.6.2.1, table 38 | [sl_region_checks.ts:173](packages/validator/lib/sl_region_checks.ts#L173) | yes |
| `AV007` | warning | A177r8 clause 6.10.10, table 56 | [cg_instance_description_checks.ts:115](packages/validator/lib/cg_instance_description_checks.ts#L115) | yes |
| `AV012` | error | A177r8 clause 6.10.10, table 56 | [cg_instance_description_checks.ts:134](packages/validator/lib/cg_instance_description_checks.ts#L134) | yes |
| `AV014` | error | A177r8 clause 6.11.3, table 67 | [cg_instance_description_checks.ts:152](packages/validator/lib/cg_instance_description_checks.ts#L152) | yes |
| `AV016` | error | A177r8 clause 6.10.10, table 56 | [cg_instance_description_checks.ts:171](packages/validator/lib/cg_instance_description_checks.ts#L171) | yes |
| `AV020` | error | A177r8 clause 6.10.10, table 56 | [cg_instance_description_checks.ts:186](packages/validator/lib/cg_instance_description_checks.ts#L186) | yes |
| `AV032` | warning | A177r8 clause 6.10.11, table 57 | [cg_instance_description_checks.ts:215](packages/validator/lib/cg_instance_description_checks.ts#L215) | yes |
| `AV042` | error | A177r8 clause 6.10.9, table 55 | [cg_instance_description_checks.ts:237](packages/validator/lib/cg_instance_description_checks.ts#L237) | yes |
| `AV051-51-1`, `BD010-1`, `CG081-1`, `GIB015-1`, `OD003-1`, `RMME001-21-1`, `RR006-1`, `SI112-51-1` | error |  | [schema_checks.ts:153](packages/validator/lib/schema_checks.ts#L153) | yes |
| `AV051-53`, `AV051-54`, `SI112-53`, `SI112-54`, `SI112-56` | error | A177r8 clause 4.5.2.1<br>A177r8 clause 4.5.2.2<br>A177r8 clause 4.5.2.3<br>A177r8 clause 4.5.2.4<br>A177r8 clause 4.5.2.5<br>A177r8 clause 4.5.2.6<br>A177r8 clause 4.5.3.3<br>A177r8 clause 4.5.3.4<br>A177r8 clause 4.5.3.5<br>A177r8 clause 4.5.3.6 | [accessibility_attributes_checks.ts:152](packages/validator/lib/accessibility_attributes_checks.ts#L152) | yes |
| `AV051-53a`, `AV051-54a`, `SI112-53a`, `SI112-54a` | warning | A177r8 clause 4.5.2.1 (DVB Bugzilla 3421) | [accessibility_attributes_checks.ts:162](packages/validator/lib/accessibility_attributes_checks.ts#L162) | yes |
| `AV051-74` | warning | A177r8 clause 4.5.2.2 (DVB Bugzilla 3387) | [accessibility_attributes_checks.ts:475](packages/validator/lib/accessibility_attributes_checks.ts#L475) | yes |
| `BD001` | error | A177r8 clause 6.10.17.2, table 63 | [cg_basic_description_checks.ts:945](packages/validator/lib/cg_basic_description_checks.ts#L945) | yes |
| `BD011-12`, `BD091-12` | error | A177r8 clause 6.10.5<br>A177r8 clause 6.10.5.2, table 42<br>A177r8 clause 6.10.5.6, table 46a | [cg_basic_description_checks.ts:822](packages/validator/lib/cg_basic_description_checks.ts#L822) | yes |
| `BD012-14`, `BD083-14`, `BD092-14` | error | A177r8 clause 6.10.5<br>A177r8 clause 6.10.5.2, table 42<br>A177r8 clause 6.10.5.6, table 46a<br>A177r8 clause 6.10.5.8, table 49 | [cg_basic_description_checks.ts:182](packages/validator/lib/cg_basic_description_checks.ts#L182) | yes |
| `BD012-16`, `BD022-16` | error | A177r8 clause 6.10.5<br>A177r8 clause 6.10.5.2, table 42<br>A177r8 clause 6.10.5.3, table 43 | [cg_basic_description_checks.ts:196](packages/validator/lib/cg_basic_description_checks.ts#L196) | yes |
| `BD012-17` | error | A177r8 clause 6.10.5<br>A177r8 clause 6.10.5.2, table 42 | [cg_basic_description_checks.ts:207](packages/validator/lib/cg_basic_description_checks.ts#L207) | yes |
| `BD012-20` | error | A177r8 clause 6.10.5<br>A177r8 clause 6.10.5.2, table 42 | [cg_basic_description_checks.ts:241](packages/validator/lib/cg_basic_description_checks.ts#L241) | yes |
| `BD013-1` | error | A177r8 clause 6.10.5<br>A177r8 clause 6.10.5.2, table 42 | [cg_basic_description_checks.ts:347](packages/validator/lib/cg_basic_description_checks.ts#L347) | yes |
| `BD013-2` | error | A177r8 clause 6.10.5<br>A177r8 clause 6.10.5.2, table 42 | [cg_basic_description_checks.ts:358](packages/validator/lib/cg_basic_description_checks.ts#L358) | yes |
| `BD014-5` | error | A177r8 clause 6.10.15, table 61 | [cg_basic_description_checks.ts:434](packages/validator/lib/cg_basic_description_checks.ts#L434) | yes |
| `BD014-23`, `BD025-23`, `BD033-23` | warning | A177r8 clause 6.10.15, table 61 | [cg_basic_description_checks.ts:507](packages/validator/lib/cg_basic_description_checks.ts#L507) | yes |
| `BD014-24` | error | A177r8 clause 6.10.15, table 61 | [cg_basic_description_checks.ts:519](packages/validator/lib/cg_basic_description_checks.ts#L519) | yes |
| `BD014-30-1`, `GIB041-1`, `GIS001-1`, `SL011-1`, `SR011-1`, `VID052-1`, `VP002-1` | error |  | [schema_checks.ts:65](packages/validator/lib/schema_checks.ts#L65) | yes |
| `BD014-31` | error | A177r8 clause 6.10.15, table 61 | [cg_basic_description_checks.ts:536](packages/validator/lib/cg_basic_description_checks.ts#L536) | yes |
| `BD014-50-2` | error | A177r8 clause 6.10.15, table 61 | [cg_basic_description_checks.ts:397](packages/validator/lib/cg_basic_description_checks.ts#L397) | yes |
| `BD014-60`, `BD025-60` | error | A177r8 clause 6.10.15, table 61 | [cg_basic_description_checks.ts:563](packages/validator/lib/cg_basic_description_checks.ts#L563) | yes |
| `BD021-13` | error | A177r8 clause 6.10.5<br>A177r8 clause 6.10.5.3, table 43 | [cg_basic_description_checks.ts:833](packages/validator/lib/cg_basic_description_checks.ts#L833) | yes |
| `BD021-15` | error | A177r8 clause 6.10.5<br>A177r8 clause 6.10.5.3, table 43 | [cg_basic_description_checks.ts:850](packages/validator/lib/cg_basic_description_checks.ts#L850) | yes |
| `BD021-16` | error | A177r8 clause 6.10.5<br>A177r8 clause 6.10.5.3, table 43 | [cg_basic_description_checks.ts:863](packages/validator/lib/cg_basic_description_checks.ts#L863) | yes |
| `BD022-11` | error | A177r8 clause 6.10.5<br>A177r8 clause 6.10.5.3, table 43 | [cg_basic_description_checks.ts:146](packages/validator/lib/cg_basic_description_checks.ts#L146) | yes |
| `BD022-12` | error | A177r8 clause 6.10.5<br>A177r8 clause 6.10.5.3, table 43 | [cg_basic_description_checks.ts:158](packages/validator/lib/cg_basic_description_checks.ts#L158) | yes |
| `BD022-13` | error | A177r8 clause 6.10.5<br>A177r8 clause 6.10.5.3, table 43 | [cg_basic_description_checks.ts:170](packages/validator/lib/cg_basic_description_checks.ts#L170) | yes |
| `BD022-18` | error | A177r8 clause 6.10.5<br>A177r8 clause 6.10.5.3, table 43 | [cg_basic_description_checks.ts:218](packages/validator/lib/cg_basic_description_checks.ts#L218) | yes |
| `BD023-11` | error | A177r8 clause 6.10.5<br>A177r8 clause 6.10.5.3, table 43 | [cg_basic_description_checks.ts:285](packages/validator/lib/cg_basic_description_checks.ts#L285) | yes |
| `BD023-12` | error | A177r8 clause 6.10.5<br>A177r8 clause 6.10.5.3, table 43 | [cg_basic_description_checks.ts:294](packages/validator/lib/cg_basic_description_checks.ts#L294) | yes |
| `BD025-11` | error | A177r8 clause 6.10.15, table 61 | [cg_basic_description_checks.ts:451](packages/validator/lib/cg_basic_description_checks.ts#L451) | yes |
| `BD025-12` | error | A177r8 clause 6.10.15, table 61 | [cg_basic_description_checks.ts:467](packages/validator/lib/cg_basic_description_checks.ts#L467) | yes |
| `BD025-21` | error | A177r8 clause 6.10.15, table 61 | [cg_basic_description_checks.ts:481](packages/validator/lib/cg_basic_description_checks.ts#L481) | yes |
| `BD025-22` | error | A177r8 clause 6.10.15, table 61 | [cg_basic_description_checks.ts:498](packages/validator/lib/cg_basic_description_checks.ts#L498) | yes |
| `BD025-32` | error | A177r8 clause 6.10.15, table 61 | [cg_basic_description_checks.ts:545](packages/validator/lib/cg_basic_description_checks.ts#L545) | yes |
| `BD025-50-3` | error | A177r8 clause 6.10.15, table 61 | [cg_basic_description_checks.ts:407](packages/validator/lib/cg_basic_description_checks.ts#L407) | yes |
| `BD026-6` | error | A177r8 clause 6.10.14, table 60 | [cg_basic_description_checks.ts:655](packages/validator/lib/cg_basic_description_checks.ts#L655) | yes |
| `BD026-10-2` | error |  | [schema_checks.ts:163](packages/validator/lib/schema_checks.ts#L163) | yes |
| `BD026-11-2`, `BD026-11-3`, `BD026-21-2`, `BD026-21-3` | error | A177r8 clause 6.10.14, table 60 | [cg_basic_description_checks.ts:600](packages/validator/lib/cg_basic_description_checks.ts#L600) | yes |
| `BD026-11-4` | error | A177r8 clause 6.10.14, table 60 | [cg_basic_description_checks.ts:627](packages/validator/lib/cg_basic_description_checks.ts#L627) | yes |
| `BD026-11-5` | error | A177r8 clause 6.10.14, table 60 | [cg_basic_description_checks.ts:636](packages/validator/lib/cg_basic_description_checks.ts#L636) | yes |
| `BD026-16` | error | A177r8 clause 6.10.14, table 60 | [cg_basic_description_checks.ts:761](packages/validator/lib/cg_basic_description_checks.ts#L761) | yes |
| `BD026-31` | error | A177r8 clause 6.10.14, table 60 | [cg_basic_description_checks.ts:701](packages/validator/lib/cg_basic_description_checks.ts#L701) | yes |
| `BD026-51` | error | A177r8 clause 6.10.14, table 60 | [cg_basic_description_checks.ts:715](packages/validator/lib/cg_basic_description_checks.ts#L715) | yes |
| `BD026-52` | error | A177r8 clause 6.10.14, table 60 | [cg_basic_description_checks.ts:724](packages/validator/lib/cg_basic_description_checks.ts#L724) | yes |
| `BD026-53` | error | A177r8 clause 6.10.14, table 60 | [cg_basic_description_checks.ts:733](packages/validator/lib/cg_basic_description_checks.ts#L733) | yes |
| `BD026-54` | error | A177r8 clause 6.10.14, table 60 | [cg_basic_description_checks.ts:742](packages/validator/lib/cg_basic_description_checks.ts#L742) | yes |
| `BD026-55` | error | A177r8 clause 6.10.14, table 60 | [cg_basic_description_checks.ts:751](packages/validator/lib/cg_basic_description_checks.ts#L751) | yes |
| `BD027-11` | warning | A177r8 clause 6.10.5<br>A177r8 clause 6.10.5.3, table 43 | [cg_basic_description_checks.ts:889](packages/validator/lib/cg_basic_description_checks.ts#L889) | yes |
| `BD027-21` | warning | A177r8 clause 6.10.5<br>A177r8 clause 6.10.5.3, table 43 | [cg_basic_description_checks.ts:902](packages/validator/lib/cg_basic_description_checks.ts#L902) | yes |
| `BD070-10`, `CG011-10`, `ID001-10`, `PLT010-10` | information |  | [schema_checks.ts:188](packages/validator/lib/schema_checks.ts#L188) | yes |
| `BD082-14` | error | A177r8 clause 6.10.5<br>A177r8 clause 6.10.5.8, table 49 | [cg_basic_description_checks.ts:841](packages/validator/lib/cg_basic_description_checks.ts#L841) | yes |
| `BD083-19` | error | A177r8 clause 6.10.5<br>A177r8 clause 6.10.5.8, table 49 | [cg_basic_description_checks.ts:232](packages/validator/lib/cg_basic_description_checks.ts#L232) | yes |
| `BD091-11` | error | A177r8 clause 6.10.5<br>A177r8 clause 6.10.5.6, table 46a | [cg_basic_description_checks.ts:812](packages/validator/lib/cg_basic_description_checks.ts#L812) | yes |
| `BD093-13` | error | A177r8 clause 6.10.5<br>A177r8 clause 6.10.5.6, table 46a | [cg_basic_description_checks.ts:306](packages/validator/lib/cg_basic_description_checks.ts#L306) | yes |
| `BE012`, `SE012` | error | A177r8 clause 6.10.18, table 65a<br>A177r8 clause 6.10.7, table 51 | [cg_schedule_checks.ts:192](packages/validator/lib/cg_schedule_checks.ts#L192) | yes |
| `BE021` | error | A177r8 clause 6.10.18, table 65a<br>A177r8 clause 6.10.7, table 51 | [cg_schedule_checks.ts:208](packages/validator/lib/cg_schedule_checks.ts#L208) | yes |
| `BE999`, `GIB051` | warning | A177r8 clause 5.2.2 | [cg_common.ts:133](packages/validator/lib/cg_common.ts#L133) | yes |
| `CD001` | error | A177r8 clause 5.5.18.6, table 32 | [CMCDv2.ts:572](packages/validator/lib/CMCDv2.ts#L572) | yes |
| `CD002` | error | A177r8 clause 5.5.30, table 37h | [CMCDv2.ts:583](packages/validator/lib/CMCDv2.ts#L583) | yes |
| `CD011-12` | error | A177r8 clause 5.5.30, table 37h and CTA-5004 clause 2 | [CMCDv2.ts:495](packages/validator/lib/CMCDv2.ts#L495) | yes |
| `CD011-23-18` | error | CTA-5004 table 1 | [CMCDv2.ts:331](packages/validator/lib/CMCDv2.ts#L331) | yes |
| `CD011-25a`, `CD012-25a` | error | A177r8 clause 5.5.30, table 37h | [CMCDv2.ts:427](packages/validator/lib/CMCDv2.ts#L427) | yes |
| `CD011-25b-01`, `CD012-25b-01` | error | CTA-5004 table 1<br>CTA-5004-B table 1 | [CMCDv2.ts:217](packages/validator/lib/CMCDv2.ts#L217) | yes |
| `CD011-25b-02`, `CD012-25b-02` | warning | SVTA | [CMCDv2.ts:231](packages/validator/lib/CMCDv2.ts#L231) | yes |
| `CD011-25b-03`, `CD012-25b-03` | warning | CTA-5004 clause 3.2 item 4<br>CTA-5004-B clause 4.1 item 5 | [CMCDv2.ts:241](packages/validator/lib/CMCDv2.ts#L241) | yes |
| `CD011-25b-21`, `CD012-25b-21` | error | CTA-5004-B clause 2.2 | [CMCDv2.ts:275](packages/validator/lib/CMCDv2.ts#L275) | yes |
| `CD011-25b-22`, `CD012-25b-22` | error | CTA-5004-B clause 2.2 | [CMCDv2.ts:284](packages/validator/lib/CMCDv2.ts#L284) | yes |
| `CD011-27c`, `CD012-27c` | error | A177r8 clause 5.5.30, table 37h and CTA-5004 clause 2<br>A177r8 clause 5.5.30, table 37h and CTA-5004-B clause 2.1 | [CMCDv2.ts:479](packages/validator/lib/CMCDv2.ts#L479) | yes |
| `CD011-31` | warning | A177r8 clause 5.5.30, table 37h | [CMCDv2.ts:514](packages/validator/lib/CMCDv2.ts#L514) | yes |
| `CD012-21a` | error | CTA-5004 clause 2<br>CTA-5004-B clause 2.1 | [CMCDv2.ts:346](packages/validator/lib/CMCDv2.ts#L346) | yes |
| `CD012-21b` | warning | A177r8 clause 5.5.30, table 37h | [CMCDv2.ts:358](packages/validator/lib/CMCDv2.ts#L358) | yes |
| `CD012-21c` | warning | A177r8 clause 5.5.30, table 37h | [CMCDv2.ts:369](packages/validator/lib/CMCDv2.ts#L369) | yes |
| `CD012-21d` | warning | A177r8 clause 5.5.30, table 37h | [CMCDv2.ts:380](packages/validator/lib/CMCDv2.ts#L380) | yes |
| `CD012-21e` | error | CTA-5004-B clause 2.2 | [CMCDv2.ts:394](packages/validator/lib/CMCDv2.ts#L394) | yes |
| `CD012-21f` | error | A177r8 clause 5.5.30, table 37h | [CMCDv2.ts:407](packages/validator/lib/CMCDv2.ts#L407) | yes |
| `CD012-25b-04` | error | CTA-5004 table 1 and clause 3.2 item 4<br>CTA-5004-B table 1 and clause 4.1 item 5 | [CMCDv2.ts:251](packages/validator/lib/CMCDv2.ts#L251) | yes |
| `CD012-25b-11` | warning | A177r8 clause 5.5.30, table 37h | [CMCDv2.ts:261](packages/validator/lib/CMCDv2.ts#L261) | yes |
| `CD012-25b-31` | warning | CTA-5004-B clause 4.1 item 9 | [CMCDv2.ts:296](packages/validator/lib/CMCDv2.ts#L296) | yes |
| `CD012-27a` | error | A177r8 clause 5.5.30, table 37h | [CMCDv2.ts:445](packages/validator/lib/CMCDv2.ts#L445) | yes |
| `CD012-27b` | error | A177r8 clause 5.5.30, table 37h | [CMCDv2.ts:461](packages/validator/lib/CMCDv2.ts#L461) | yes |
| `CD021` | warning | A177r8 clause 5.5.30, table 37h | [CMCDv2.ts:605](packages/validator/lib/CMCDv2.ts#L605) | yes |
| `CG002` | error | A177r8 clause 6.10.1 | [cg_check.ts:360](packages/validator/lib/cg_check.ts#L360) | yes |
| `CG004` | error | A177r8 clause 4.6.1.1, table 1c, and clause 6.10.1.1 | [cg_check.ts:381](packages/validator/lib/cg_check.ts#L381) | yes |
| `CG005-1` | error | A177r8 clause 5.2.10 | [multilingual_element.ts:226](packages/validator/lib/multilingual_element.ts#L226) | yes |
| `CG005-2-100a`, `SL012a`, `SL064-100a`, `SL245-100a` | error | IETF BCP 47 clause 2.1 | [multilingual_element.ts:42](packages/validator/lib/multilingual_element.ts#L42) | yes |
| `CG006` | error | A177r8 clause 6.10.1.1, figure 18 | [cg_check.ts:398](packages/validator/lib/cg_check.ts#L398) | yes |
| `GI011` | error | A177r8 clause 6.10.17 | [cg_group_information_checks.ts:398](packages/validator/lib/cg_group_information_checks.ts#L398) | yes |
| `GI014` | error | A177r8 clause 6.10.17 | [cg_group_information_checks.ts:415](packages/validator/lib/cg_group_information_checks.ts#L415) | yes |
| `GI022` | error | A177r8 clause 6.10.17 | [cg_group_information_checks.ts:407](packages/validator/lib/cg_group_information_checks.ts#L407) | yes |
| `GI043` | error | A177r8 clause 6.10.17.2, table 63 | [cg_group_information_checks.ts:185](packages/validator/lib/cg_group_information_checks.ts#L185) | yes |
| `GI111` | error | A177r8 clause 6.8.2.3, 6.8.3.3 | [cg_group_information_checks.ts:469](packages/validator/lib/cg_group_information_checks.ts#L469) | yes |
| `GI112` | error | A177r8 clause 6.8.2.3, 6.8.3.3 | [cg_group_information_checks.ts:480](packages/validator/lib/cg_group_information_checks.ts#L480) | yes |
| `GI113` | error | A177r8 clause 6.8.2.3, 6.8.3.3 | [cg_group_information_checks.ts:499](packages/validator/lib/cg_group_information_checks.ts#L499) | yes |
| `GI114` | error | A177r8 clause 6.7.3 | [cg_group_information_checks.ts:510](packages/validator/lib/cg_group_information_checks.ts#L510) | **no** |
| `GIB011-3`, `GIB031-3`, `SI112-93c-3`, `SL011-3`, `SL150-22-4-3`, `VID052-3` | information |  | [schema_checks.ts:91](packages/validator/lib/schema_checks.ts#L91) | yes |
| `GIB013` | error | A177r8 clause 6.10.17.2, table 63 | [cg_group_information_checks.ts:86](packages/validator/lib/cg_group_information_checks.ts#L86) | yes |
| `GIB023` | error | A177r8 clause 6.10.17.2, table 63 | [cg_group_information_checks.ts:120](packages/validator/lib/cg_group_information_checks.ts#L120) | yes |
| `GIB042` | error | A177r8 clause 6.10.17.2, table 63 | [cg_group_information_checks.ts:173](packages/validator/lib/cg_group_information_checks.ts#L173) | yes |
| `GIB045` | error | A177r8 clause 6.10.17.2, table 63 | [cg_group_information_checks.ts:196](packages/validator/lib/cg_group_information_checks.ts#L196) | yes |
| `GIB046` | error | A177r8 clause 6.10.17.2, table 63 | [cg_group_information_checks.ts:204](packages/validator/lib/cg_group_information_checks.ts#L204) | yes |
| `GIC112` | error | A177r8 clause 6.8.4.3 | [cg_group_information_checks.ts:565](packages/validator/lib/cg_group_information_checks.ts#L565) | yes |
| `GIC113` | error | A177r8 clause 6.8.4.2, 6.8.4.3 | [cg_group_information_checks.ts:608](packages/validator/lib/cg_group_information_checks.ts#L608) | yes |
| `GIC115` | error | A177r8 clause 6.8.4.3 | [cg_group_information_checks.ts:578](packages/validator/lib/cg_group_information_checks.ts#L578) | yes |
| `GIC116` | error | A177r8 clause 6.8.4.2, 6.8.4.3 | [cg_group_information_checks.ts:639](packages/validator/lib/cg_group_information_checks.ts#L639) | yes |
| `GIC117`, `GIC118` | error | A177r8 clause 6.8.4.2, 6.8.4.3 | [cg_group_information_checks.ts:650](packages/validator/lib/cg_group_information_checks.ts#L650) | yes |
| `GIM001` | error | A177r8 clause 6.10.17.4, table 65 | [cg_group_information_checks.ts:289](packages/validator/lib/cg_group_information_checks.ts#L289) | **no** |
| `GIM004-1`, `ID032-1` | error | A177r1 clause 6.10.16, table 62<br>A177r8 clause 6.10.17.4, table 65 | [cg_common.ts:67](packages/validator/lib/cg_common.ts#L67) | yes |
| `GIM012` | error | A177r8 clause 6.10.17.4, table 65 | [cg_group_information_checks.ts:318](packages/validator/lib/cg_group_information_checks.ts#L318) | yes |
| `GIM013` | error | A177r8 clause 6.10.17.4, table 65 | [cg_group_information_checks.ts:327](packages/validator/lib/cg_group_information_checks.ts#L327) | yes |
| `GIM014` | error | A177r8 clause 6.10.17.4, table 65 | [cg_group_information_checks.ts:335](packages/validator/lib/cg_group_information_checks.ts#L335) | yes |
| `GIS011` | error | A177r8 clause 6.10.17.3, table 64 | [cg_group_information_checks.ts:243](packages/validator/lib/cg_group_information_checks.ts#L243) | yes |
| `GIS015` | error | A177r8 clause 6.10.17.3, table 64 | [cg_group_information_checks.ts:255](packages/validator/lib/cg_group_information_checks.ts#L255) | yes |
| `ID009` | error | A177r8 clause 6.10.16, table 62 | [cg_instance_description_checks.ts:426](packages/validator/lib/cg_instance_description_checks.ts#L426) | yes |
| `ID011-2` | error | A177r8 clause 6.10.16, table 62 | [cg_instance_description_checks.ts:361](packages/validator/lib/cg_instance_description_checks.ts#L361) | yes |
| `ID012` | error | A177r8 clause 6.10.16, table 62 | [cg_instance_description_checks.ts:449](packages/validator/lib/cg_instance_description_checks.ts#L449) | yes |
| `ID014` | error | A177r8 clause 6.10.16, table 62 | [cg_instance_description_checks.ts:461](packages/validator/lib/cg_instance_description_checks.ts#L461) | yes |
| `ID015-1` | error | A177r8 clause 6.10.16, table 62 | [cg_instance_description_checks.ts:472](packages/validator/lib/cg_instance_description_checks.ts#L472) | yes |
| `ID017` | error | A177r8 clause 6.10.16, table 62 | [cg_instance_description_checks.ts:503](packages/validator/lib/cg_instance_description_checks.ts#L503) | yes |
| `ID018` | error | A177r8 clause 6.10.16, table 62 | [cg_instance_description_checks.ts:495](packages/validator/lib/cg_instance_description_checks.ts#L495) | yes |
| `ID022-2` | error | A177r1 clause 6.10.16, table 62 | [cg_common.ts:74](packages/validator/lib/cg_common.ts#L74) | yes |
| `ID033` | error | A177r1 clause 6.10.16, table 62 | [cg_instance_description_checks.ts:533](packages/validator/lib/cg_instance_description_checks.ts#L533) | yes |
| `ID050` | error | A177r8 clause 6.10.16 | [cg_instance_description_checks.ts:563](packages/validator/lib/cg_instance_description_checks.ts#L563) | yes |
| `ID051` | error | A177r8 clause 6.10.16, table 62 | [cg_instance_description_checks.ts:574](packages/validator/lib/cg_instance_description_checks.ts#L574) | yes |
| `ID061` | warning | A177r8 clause 6.5.5.3 | [cg_instance_description_checks.ts:615](packages/validator/lib/cg_instance_description_checks.ts#L615) | yes |
| `ID061` | error | A177r8 clause 6.5.5.3 | [cg_instance_description_checks.ts:615](packages/validator/lib/cg_instance_description_checks.ts#L615) | yes |
| `ID062` | warning | A177r8 clause 6.5.5.3 | [cg_instance_description_checks.ts:616](packages/validator/lib/cg_instance_description_checks.ts#L616) | yes |
| `ID062` | error | A177r8 clause 6.5.5.3 | [cg_instance_description_checks.ts:616](packages/validator/lib/cg_instance_description_checks.ts#L616) | yes |
| `ID063` | error | A177r8 clause 6.5.5.3 | [cg_instance_description_checks.ts:619](packages/validator/lib/cg_instance_description_checks.ts#L619) | yes |
| `IMG001` | error |  | [image_checks.ts:222](packages/validator/lib/image_checks.ts#L222) | yes |
| `IMG002` | error |  | [image_checks.ts:223](packages/validator/lib/image_checks.ts#L223) | yes |
| `IMG003` | warning | A177r8 clause 5.2.8.3 | [image_checks.ts:237](packages/validator/lib/image_checks.ts#L237) | yes |
| `IMG004`, `IMG005`, `IMG006`, `IMG007`, `IMG008`, `IMG009` | error | A177r8 clause 5.2.8.2.1<br>A177r8 clause 5.2.8.3 | [image_checks.ts:81](packages/validator/lib/image_checks.ts#L81) | yes |
| `IMG010`, `IMG012`, `IMG013` | error | A177r8 clause 5.2.8.2.2 | [image_checks.ts:273](packages/validator/lib/image_checks.ts#L273) | yes |
| `IMG010`, `IMG011` | error | A177r8 clause 5.2.8.2.2 | [image_validator.ts:182](packages/validator/lib/image_validator.ts#L182) | yes |
| `IMG014` | warning |  | [image_checks.ts:214](packages/validator/lib/image_checks.ts#L214) | yes |
| `IMG015` | information |  | [image_checks.ts:228](packages/validator/lib/image_checks.ts#L228) | yes |
| `IMG016` | error | A177r8 clause 5.2.8.3 | [image_checks.ts:179](packages/validator/lib/image_checks.ts#L179) | yes |
| `IMG017` | error | A177r8 clause 5.2.8.2.2 | [image_validator.ts:163](packages/validator/lib/image_validator.ts#L163) | yes |
| `IMG020` | error | the profile of DE ([Market findings](#market-findings)) | [market_checks.ts:148](packages/validator/lib/market_checks.ts#L148) | yes |
| `IMG021` | warning | the profile of DE ([Market findings](#market-findings)) | [market_checks.ts:156](packages/validator/lib/market_checks.ts#L156) | yes |
| `IMG022` | information |  | [image_validator.ts:199](packages/validator/lib/image_validator.ts#L199) | yes |
| `IMG023` | information |  | [image_validator.ts:138](packages/validator/lib/image_validator.ts#L138) | yes |
| `IMG024` | warning | the profile of IT ([Market findings](#market-findings)) | [market_checks.ts:165](packages/validator/lib/market_checks.ts#L165) | yes |
| `IMV001` | error | A177r8 clause 5.2.8.2.1 | [cg_check.ts:621](packages/validator/lib/cg_check.ts#L621) | yes |
| `IMV002` | information | A177r8 clause 5.2.8.2.1 | [image_variants.ts:78](packages/validator/lib/image_variants.ts#L78) | yes |
| `IMV003` | information | A177r8 clause 5.2.8.2.1 | [image_variants.ts:252](packages/validator/lib/image_variants.ts#L252) | yes |
| `IMV004` | warning | A177r8 clause 5.2.8.2.1 | [image_variants.ts:170](packages/validator/lib/image_variants.ts#L170) | yes |
| `IMV005` | warning | A177r8 clause 5.2.8.2.1 | [image_variants.ts:180](packages/validator/lib/image_variants.ts#L180) | yes |
| `IMV006`, `IMV007`, `IMV008`, `IMV009` | warning | A177r8 clause 5.2.8.2.1 | [image_variants.ts:220](packages/validator/lib/image_variants.ts#L220) | yes |
| `IMV010` | warning | A177r8 clause 5.2.8.2.1 | [sl_image_variant_checks.ts:175](packages/validator/lib/sl_image_variant_checks.ts#L175) | yes |
| `JWS001`, `JWS002`, `JWS003`, `JWS004`, `JWS005`, `JWS006`, `JWS007`, `JWS008` and 2 more | error | A177r8 clause 7.6.2.1<br>A177r8 clause 7.6.2.3<br>A177r8 clause 7.6.2.5<br>A177r8 clause 7.7.1.2<br>A177r8 clause 7.7.2<br>A177r8 table 77d | [JWS_checks.ts:150](packages/validator/lib/JWS_checks.ts#L150) | yes |
| `LANG001` | warning | IETF BCP 47 clause 2.2.5<br>IETF BCP 47 clause 2.2.9<br>IETF BCP 47 clause … | [multilingual_element.ts:107](packages/validator/lib/multilingual_element.ts#L107) | yes |
| `LANG002` | information | IETF BCP 47 clause 2.2.8<br>IETF BCP 47 clause 3.1.6<br>IETF BCP 47 clause … | [multilingual_element.ts:119](packages/validator/lib/multilingual_element.ts#L119) | yes |
| `MB021` | error | A177r8 clause 6.10.5.6, table 46 | [related_material_checks.ts:608](packages/validator/lib/related_material_checks.ts#L608) | yes |
| `MB022` | error | A177r8 clause 6.10.5.6, table 46 | [related_material_checks.ts:616](packages/validator/lib/related_material_checks.ts#L616) | yes |
| `MB023` | error | A177r8 clause 6.10.5.6, table 46 | [related_material_checks.ts:624](packages/validator/lib/related_material_checks.ts#L624) | yes |
| `MC013` | error | A177r8 clause 6.10.5.6, table 46a | [related_material_checks.ts:657](packages/validator/lib/related_material_checks.ts#L657) | yes |
| `MC023` | error | A177r8 clause 6.10.5.6, table 46a | [related_material_checks.ts:683](packages/validator/lib/related_material_checks.ts#L683) | yes |
| `MKT001` | error | the profile of DE and IT ([Market findings](#market-findings)) | [market_checks.ts:66](packages/validator/lib/market_checks.ts#L66) | yes |
| `MKT001` | error | the profile of DE and IT ([Market findings](#market-findings)) | [market_checks.ts:89](packages/validator/lib/market_checks.ts#L89) | yes |
| `MKT002` | error | the profile of DE ([Market findings](#market-findings)) | [market_checks.ts:306](packages/validator/lib/market_checks.ts#L306) | yes |
| `MKT003` | error | the profile of DE ([Market findings](#market-findings)) | [market_checks.ts:198](packages/validator/lib/market_checks.ts#L198) | yes |
| `MKT003` | error | the profile of DE ([Market findings](#market-findings)) | [market_checks.ts:209](packages/validator/lib/market_checks.ts#L209) | yes |
| `MKT004` | error | the profile of DE ([Market findings](#market-findings)) | [market_checks.ts:232](packages/validator/lib/market_checks.ts#L232) | yes |
| `MKT005` | error | the profile of DE ([Market findings](#market-findings)) | [market_checks.ts:328](packages/validator/lib/market_checks.ts#L328) | yes |
| `MKT006` | error | the profile of DE ([Market findings](#market-findings)) | [market_checks.ts:351](packages/validator/lib/market_checks.ts#L351) | yes |
| `MKT007` | error | the profile of DE ([Market findings](#market-findings)) | [market_checks.ts:371](packages/validator/lib/market_checks.ts#L371) | yes |
| `MKT008`, `MKT009`, `MKT011`, `MKT012` | error | the profile of DE ([Market findings](#market-findings)) | [market_checks.ts:381](packages/validator/lib/market_checks.ts#L381) | yes |
| `MKT010` | error | the profile of DE ([Market findings](#market-findings)) | [market_checks.ts:435](packages/validator/lib/market_checks.ts#L435) | yes |
| `MKT013` | error | the profile of DE ([Market findings](#market-findings)) | [market_checks.ts:454](packages/validator/lib/market_checks.ts#L454) | yes |
| `MKT014` | error | the profile of DE ([Market findings](#market-findings)) | [sl_image_variant_checks.ts:111](packages/validator/lib/sl_image_variant_checks.ts#L111) | yes |
| `MKT015` | error | the profile of DE ([Market findings](#market-findings)) | [sl_image_variant_checks.ts:96](packages/validator/lib/sl_image_variant_checks.ts#L96) | yes |
| `MKT015-10`, `SL001-10` | fatal |  | [schema_checks.ts:377](packages/validator/lib/schema_checks.ts#L377) | yes |
| `MKT016` | error | the profile of DE ([Market findings](#market-findings)) | [sl_image_variant_checks.ts:137](packages/validator/lib/sl_image_variant_checks.ts#L137) | yes |
| `MKT017` | warning | the profile of IT and NZ ([Market findings](#market-findings)) | [market_checks.ts:258](packages/validator/lib/market_checks.ts#L258) | yes |
| `MKT018` | warning | the profile of IT ([Market findings](#market-findings)) | [market_checks.ts:280](packages/validator/lib/market_checks.ts#L280) | yes |
| `NN001` | error | A177r8 clause 6.5.4.4 | [cg_group_information_checks.ts:770](packages/validator/lib/cg_group_information_checks.ts#L770) | yes |
| `OD010` | error | A177r8 clause 6.10.8.2, table 52 | [cg_program_location_checks.ts:217](packages/validator/lib/cg_program_location_checks.ts#L217) | yes |
| `OD011` | error | A177r8 clause 6.10.8.2, table 52<br>A177r8 clause 6.10.8.3, table 53<br>A177r8 clause 6.10.8.4, table 54 | [cg_program_location_checks.ts:226](packages/validator/lib/cg_program_location_checks.ts#L226) | yes |
| `OD020-1` | error | A177r8 clause 6.10.8<br>A177r8 clause 6.10.8.2, table 52 | [cg_program_location_checks.ts:75](packages/validator/lib/cg_program_location_checks.ts#L75) | yes |
| `OD020-2` | error | A177r8 clause 6.10.8<br>A177r8 clause 6.10.8.2, table 52 | [cg_program_location_checks.ts:92](packages/validator/lib/cg_program_location_checks.ts#L92) | yes |
| `OD022-1`, `OD032-1`, `PL014-1`, `RMPSI001-26-1`, `TA022-1` | information |  | [resource_checks.ts:166](packages/validator/lib/resource_checks.ts#L166) | yes |
| `OD030-4` | error | A177r8 clause 6.10.8<br>A177r8 clause 6.10.8.2, table 52 | [cg_program_location_checks.ts:103](packages/validator/lib/cg_program_location_checks.ts#L103) | yes |
| `OD062` | error | A177r8 clause 6.10.8.2, table 52 | [cg_program_location_checks.ts:279](packages/validator/lib/cg_program_location_checks.ts#L279) | yes |
| `OD070` | error | A177r8 clause 6.10.8.2, table 52 | [cg_program_location_checks.ts:303](packages/validator/lib/cg_program_location_checks.ts#L303) | yes |
| `PI012` | error | A177r8 clause 6.10.4, table 41 | [cg_program_information_checks.ts:99](packages/validator/lib/cg_program_information_checks.ts#L99) | yes |
| `PI021-2` | error |  | [schema_checks.ts:80](packages/validator/lib/schema_checks.ts#L80) | yes |
| `PI022` | error | A177r8 clause 6.10.4, table 41 | [cg_program_information_checks.ts:135](packages/validator/lib/cg_program_information_checks.ts#L135) | yes |
| `PI032` | error | A177r8 clause 6.10.4, table 41 | [cg_program_information_checks.ts:149](packages/validator/lib/cg_program_information_checks.ts#L149) | yes |
| `PI043` | error | A177r8 clause 6.10.4, table 41 | [cg_program_information_checks.ts:177](packages/validator/lib/cg_program_information_checks.ts#L177) | yes |
| `PI044` | error | A177r8 clause 6.10.4, table 41 | [cg_program_information_checks.ts:188](packages/validator/lib/cg_program_information_checks.ts#L188) | yes |
| `PI046` | error | A177r8 clause 6.10.4, table 41 | [cg_program_information_checks.ts:211](packages/validator/lib/cg_program_information_checks.ts#L211) | yes |
| `PI101` | error | A177r8 clause 6.10.1<br>A177r8 clause 6.5.4.1<br>A177r8 clause 6.6.3<br>A177r8 clause 6.7.3<br>A177r8 clause 6.8.2.3<br>A177r8 clause 6.8.3.3<br>A177r8 clause 6.8.4.3 | [cg_program_information_checks.ts:256](packages/validator/lib/cg_program_information_checks.ts#L256) | yes |
| `PL003` | error | A177r8 clause 5.4.1 | [playlist_check.ts:102](packages/validator/lib/playlist_check.ts#L102) | yes |
| `PL004` | error | A177r8 clause 5.7.1 | [playlist_check.ts:90](packages/validator/lib/playlist_check.ts#L90) | yes |
| `PL005:a` | error |  | [schema_checks.ts:293](packages/validator/lib/schema_checks.ts#L293) | yes |
| `PL010` | error | A177r8 clause 4.6.1.1, table 1c, and annex A.1 | [playlist_check.ts:126](packages/validator/lib/playlist_check.ts#L126) | yes |
| `PL012` | error | A177r8 clause 5.7.1, table 39 | [playlist_check.ts:144](packages/validator/lib/playlist_check.ts#L144) | yes |
| `PL014-2`, `SA021-2`, `SI020-32-7-2`, `SI026-2`, `SI177-2`, `SL040-10-7-2`, `SL080-14c-2`, `SL080-18c-2` and 3 more | warning | A177r8 clause 7.6.2.1, and SignaturePolicies in tables 9 and 14 | [resource_checks.ts:178](packages/validator/lib/resource_checks.ts#L178) | yes |
| `PL014-3`, `SA021-3`, `SL040-10-7-3`, `SR082-37-3` | warning | A177r8 clause 7.6.2.3, table 77d | [resource_checks.ts:188](packages/validator/lib/resource_checks.ts#L188) | yes |
| `PLT020` | error | A177r8 clauses 6.10.6 and 6.10.7 | [cg_program_location_checks.ts:413](packages/validator/lib/cg_program_location_checks.ts#L413) | yes |
| `PLT022` | error | A177r8 clause 6.10.1<br>A177r8 clause 6.5.4.1<br>A177r8 clause 6.6.3<br>A177r8 clause 6.7.3<br>A177r8 clause 6.8.2.3<br>A177r8 clause 6.8.3.3<br>A177r8 clause 6.8.4.3 | [cg_program_location_checks.ts:440](packages/validator/lib/cg_program_location_checks.ts#L440) | yes |
| `PLT023` | error | A177r8 clause 6.6.2 | [cg_program_location_checks.ts:428](packages/validator/lib/cg_program_location_checks.ts#L428) | yes |
| `PT015` | error | A177r8 clause 6.6.2 | [cg_program_location_checks.ts:381](packages/validator/lib/cg_program_location_checks.ts#L381) | yes |
| `REQ002` | warning | A177r8 clause 6.1<br>A177r8 clause 6.5.2<br>A177r8 clause 6.5.3<br>A177r8 clause 6.6.2<br>A177r8 clause 6.7.2<br>A177r8 clause 6.8.2.2<br>A177r8 clause 6.8.3.2<br>A177r8 clause 6.8.4.2 | [request_checks.ts:297](packages/validator/lib/request_checks.ts#L297) | yes |
| `REQ003`, `REQ004`, `REQ005`, `REQ006`, `REQ007`, `REQ008`, `REQ009` | error | A177r8 clause 6.5.2.1<br>A177r8 clause 6.5.2.2, 6.5.3<br>A177r8 clause 6.6.2<br>A177r8 clause 6.8.3.2<br>A177r8 clause 6.8.3.2, 6.8.3.3<br>A177r8 clause 6.8.4.2<br>A177r8 clause 6.8.4.2, 6.8.4.3 | [request_checks.ts:339](packages/validator/lib/request_checks.ts#L339) | yes |
| `REQ010` | error | A177r8bis clause 5.1.3.2<br>A177r8bis clause 5.1.3.2 and clause 5.3.6.1, table 12b | [slr_check.ts:668](packages/validator/lib/slr_check.ts#L668) | yes |
| `REQ010` | error | A177r8bis clause 5.1.3.2<br>A177r8bis clause 5.1.3.2 and clause 5.3.6.1, table 12b | [slr_check.ts:681](packages/validator/lib/slr_check.ts#L681) | yes |
| `REQ011` | error | A177r8bis clause 5.1.3.2 | [slr_check.ts:696](packages/validator/lib/slr_check.ts#L696) | yes |
| `REQ012` | warning | A177r8bis clause 5.1.3.2 | [slr_check.ts:655](packages/validator/lib/slr_check.ts#L655) | yes |
| `REQ013` | error | A177r8 clause 4.6.1.1, 4.6.1.2 | [standard_version.ts:97](packages/validator/lib/standard_version.ts#L97) | yes |
| `REQ014` | error | A177r8 clause 4.6.1.2, 4.6.1.3 | [standard_version.ts:110](packages/validator/lib/standard_version.ts#L110) | yes |
| `REQ015` | information | A177r8 clause 4.6.1.2 | [standard_version.ts:69](packages/validator/lib/standard_version.ts#L69) | yes |
| `REQ016` | warning | A177r8 clause 4.6.1.2, table 1c | [standard_version.ts:82](packages/validator/lib/standard_version.ts#L82) | yes |
| `RMME001-10`, `RMPSI001-10` | error | A177r8 clause 6.10.13, table 59 | [related_material_checks.ts:124](packages/validator/lib/related_material_checks.ts#L124) | yes |
| `RMME001-27` | error | A177r8 clause 6.10.13, table 59 | [related_material_checks.ts:211](packages/validator/lib/related_material_checks.ts#L211) | yes |
| `RMME001-29` | error | A177r8 clause 6.10.13, table 59 | [related_material_checks.ts:233](packages/validator/lib/related_material_checks.ts#L233) | yes |
| `RMPSI001-23` | error | A177r8 clause 6.10.13, table 59 | [related_material_checks.ts:182](packages/validator/lib/related_material_checks.ts#L182) | yes |
| `RMPSI001-24` | error | A177r8 clause 6.10.13, table 59 | [related_material_checks.ts:191](packages/validator/lib/related_material_checks.ts#L191) | yes |
| `RMPSI001-25a`, `SA015a`, `SI025a` | warning | A177r8 clause 7.5.2 | [digest_validation.ts:82](packages/validator/lib/digest_validation.ts#L82) | yes |
| `RMPSI001-25b` | error | A177r8 clause 7.5.1 | [digest_validation.ts:96](packages/validator/lib/digest_validation.ts#L96) | yes |
| `RMPSI001-25c`, `RMPSI001-25d`, `RMPSI001-25g`, `SA015c`, `SA015d`, `SA015g`, `SI025c`, `SI025d` and 4 more | error | A177r8 clause 7.5.1 | [digest_validation.ts:119](packages/validator/lib/digest_validation.ts#L119) | yes |
| `RMPSI001-25f`, `SA015f`, `SI025f`, `SL040-10-6f` | warning | A177r8 clause 7.5.1, 7.5.2 | [digest_validation.ts:107](packages/validator/lib/digest_validation.ts#L107) | yes |
| `RMPSI001-25h` | warning | A177r8 clause 7.5.3 | [digest_validation.ts:131](packages/validator/lib/digest_validation.ts#L131) | yes |
| `RMPSI001-28` | error | A177r8 clause 6.10.13, table 59 | [related_material_checks.ts:220](packages/validator/lib/related_material_checks.ts#L220) | yes |
| `RR003` | error | A177r8 clause 6.5.5.3 | [cg_instance_description_checks.ts:288](packages/validator/lib/cg_instance_description_checks.ts#L288) | yes |
| `RR004` | warning | A177r8 clause 6.5.5.3 | [cg_instance_description_checks.ts:311](packages/validator/lib/cg_instance_description_checks.ts#L311) | yes |
| `RR005` | error | A177r8 clause 5.2.4.3, 6.5.5.3 | [cg_instance_description_checks.ts:321](packages/validator/lib/cg_instance_description_checks.ts#L321) | yes |
| `RSP001` | error | A177r8 clause 5.1.2 | [request_checks.ts:123](packages/validator/lib/request_checks.ts#L123) | yes |
| `RSP002` | warning | A177r8 clause 5.5.7, table 20 | [request_checks.ts:173](packages/validator/lib/request_checks.ts#L173) | yes |
| `RSP003` | warning | A177r8 clause 5.1.3.2 | [request_checks.ts:148](packages/validator/lib/request_checks.ts#L148) | yes |
| `RSP004` | warning | A177r8 clause 5.2.7.2 | [request_checks.ts:198](packages/validator/lib/request_checks.ts#L198) | yes |
| `SA003` | error | A177r8 clause 5.2.3.1, table 7 | [sl_related_material_checks.ts:193](packages/validator/lib/sl_related_material_checks.ts#L193) | yes |
| `SA004` | error | A177r8 clause 5.2.3.1, table 7 | [sl_related_material_checks.ts:212](packages/validator/lib/sl_related_material_checks.ts#L212) | yes |
| `SA005` | error | A177r8 clause 5.2.3.1 | [sl_related_material_checks.ts:233](packages/validator/lib/sl_related_material_checks.ts#L233) | yes |
| `SA006` | error | A177r8 clause 5.2.3.1, table 7 | [sl_related_material_checks.ts:220](packages/validator/lib/sl_related_material_checks.ts#L220) | yes |
| `SA014` | error | IETF RFC 3986 section 2 | [sl_related_material_checks.ts:203](packages/validator/lib/sl_related_material_checks.ts#L203) | yes |
| `SA015u`, `SI025u` | information | A177r8 clause 7.5.1 | [digest_validation.ts:142](packages/validator/lib/digest_validation.ts#L142) | yes |
| `SA040` | information | A177r8 clause 5.2.3.1 | [sl_related_material_checks.ts:105](packages/validator/lib/sl_related_material_checks.ts#L105) | yes |
| `SA041` | error | A177r8 clause D.7 | [sl_related_material_checks.ts:96](packages/validator/lib/sl_related_material_checks.ts#L96) | yes |
| `SA042` | error | A177r8 clause 5.2.3.1 | [sl_related_material_checks.ts:86](packages/validator/lib/sl_related_material_checks.ts#L86) | yes |
| `SA044` | error | A177r8 clause 5.2.3.1 | [sl_related_material_checks.ts:146](packages/validator/lib/sl_related_material_checks.ts#L146) | yes |
| `SA045` | warning | A177r8 clause 5.2.3.1 | [sl_related_material_checks.ts:161](packages/validator/lib/sl_related_material_checks.ts#L161) | yes |
| `SE005` | error | A177r8 clause 6.10.18, table 65a<br>A177r8 clause 6.10.7, table 51 | [cg_schedule_checks.ts:110](packages/validator/lib/cg_schedule_checks.ts#L110) | yes |
| `SE005` | error | A177r8 clause 6.10.18, table 65a<br>A177r8 clause 6.10.7, table 51 | [cg_schedule_checks.ts:128](packages/validator/lib/cg_schedule_checks.ts#L128) | yes |
| `SE031`, `SE032` | error | A177r8 clause 6.10.18, table 65a<br>A177r8 clause 6.10.7, table 51 | [cg_schedule_checks.ts:224](packages/validator/lib/cg_schedule_checks.ts#L224) | yes |
| `SE041` | error | A177r8 clause 6.10.18, table 65a<br>A177r8 clause 6.10.7, table 51 | [cg_schedule_checks.ts:251](packages/validator/lib/cg_schedule_checks.ts#L251) | yes |
| `SE042` | error | A177r8 clause 6.10.18, table 65a<br>A177r8 clause 6.10.7, table 51 | [cg_schedule_checks.ts:259](packages/validator/lib/cg_schedule_checks.ts#L259) | yes |
| `SE043` | error | A177r8 clause 6.10.18, table 65a<br>A177r8 clause 6.10.7, table 51 | [cg_schedule_checks.ts:288](packages/validator/lib/cg_schedule_checks.ts#L288) | yes |
| `SE049` | error | A177r8 clause 6.10.18, table 65a<br>A177r8 clause 6.10.7, table 51 | [cg_schedule_checks.ts:306](packages/validator/lib/cg_schedule_checks.ts#L306) | yes |
| `SE051` | error | A177r8 clause 6.10.18, table 65a<br>A177r8 clause 6.10.7, table 51 | [cg_schedule_checks.ts:319](packages/validator/lib/cg_schedule_checks.ts#L319) | yes |
| `SI011` | error | A177r8 clause 5.5.4, table 16 | [sl_service_instance_checks.ts:220](packages/validator/lib/sl_service_instance_checks.ts#L220) | yes |
| `SI012` | error | A177r8 clause 5.5.4, table 16 | [sl_service_instance_checks.ts:234](packages/validator/lib/sl_service_instance_checks.ts#L234) | yes |
| `SI020-31` | error | A177r0 clause 7.3.1 | [sl_related_material_checks.ts:450](packages/validator/lib/sl_related_material_checks.ts#L450) | yes |
| `SI020-33` | error | A177r8 clause 5.5.4, table 16 | [sl_related_material_checks.ts:471](packages/validator/lib/sl_related_material_checks.ts#L471) | yes |
| `SI020-35` | error | A177r8 clause 5.5.4, table 16 | [sl_related_material_checks.ts:462](packages/validator/lib/sl_related_material_checks.ts#L462) | yes |
| `SI020-60`, `SL040-60`, `SL080-3-60`, `SL150-60` | error | A177r8 clause 5.2.6.1<br>A177r8 clause 5.2.6.2<br>A177r8 clause 5.2.6.3<br>A177r8 clause 5.2.7.3 | [sl_related_material_checks.ts:298](packages/validator/lib/sl_related_material_checks.ts#L298) | yes |
| `SI021` | error | A177r2 clause 5.2.3 | [sl_service_instance_checks.ts:340](packages/validator/lib/sl_service_instance_checks.ts#L340) | yes |
| `SI022` | warning | A177r8 clause 5.2.3.2.2 | [sl_service_instance_checks.ts:259](packages/validator/lib/sl_service_instance_checks.ts#L259) | yes |
| `SI023` | error | A177r8 clause 5.2.3.1, table 7a | [sl_service_instance_checks.ts:270](packages/validator/lib/sl_service_instance_checks.ts#L270) | yes |
| `SI024` | error | A177r8 clause 5.2.3.1, table 7a, note 3 | [sl_service_instance_checks.ts:289](packages/validator/lib/sl_service_instance_checks.ts#L289) | yes |
| `SI027` | error | A177r8 clause 5.2.3.2.4 | [sl_service_instance_checks.ts:314](packages/validator/lib/sl_service_instance_checks.ts#L314) | yes |
| `SI032` | error | A177r8 clause 5.5.20, table 35 | [sl_service_instance_checks.ts:380](packages/validator/lib/sl_service_instance_checks.ts#L380) | yes |
| `SI033` | error | A177r8 clause 5.5.20, table 35 | [sl_service_instance_checks.ts:391](packages/validator/lib/sl_service_instance_checks.ts#L391) | yes |
| `SI034` | warning | A177r8 clause 5.5.20, table 35 | [sl_service_instance_checks.ts:403](packages/validator/lib/sl_service_instance_checks.ts#L403) | yes |
| `SI042` | error | A177r8 clause 5.5.20, table 35 | [sl_service_instance_checks.ts:438](packages/validator/lib/sl_service_instance_checks.ts#L438) | yes |
| `SI043` | error | A177r8 clause 5.5.20, table 35 | [sl_service_instance_checks.ts:428](packages/validator/lib/sl_service_instance_checks.ts#L428) | yes |
| `SI044` | error | A177r8 clause 5.5.20, table 35 | [sl_service_instance_checks.ts:449](packages/validator/lib/sl_service_instance_checks.ts#L449) | yes |
| `SI045` | error | A177r8 clause 5.5.20, table 35 | [sl_service_instance_checks.ts:459](packages/validator/lib/sl_service_instance_checks.ts#L459) | yes |
| `SI046` | warning | A177r8 clause 5.5.20, table 35 | [sl_service_instance_checks.ts:468](packages/validator/lib/sl_service_instance_checks.ts#L468) | yes |
| `SI052` | error | A177r8 clause 6.10.10, table 56 | [sl_service_instance_checks.ts:505](packages/validator/lib/sl_service_instance_checks.ts#L505) | yes |
| `SI053` | warning | A177r8 clause 5.5.1, table 14 | [sl_service_instance_checks.ts:533](packages/validator/lib/sl_service_instance_checks.ts#L533) | yes |
| `SI054` | error | A177r8 clause 6.11.3, table 67 | [sl_service_instance_checks.ts:553](packages/validator/lib/sl_service_instance_checks.ts#L553) | yes |
| `SI055` | error | A177r8 clause 6.10.10, table 56 | [sl_service_instance_checks.ts:518](packages/validator/lib/sl_service_instance_checks.ts#L518) | yes |
| `SI061` | error | A177r8 clause 5.5.5, table 18 | [sl_service_instance_checks.ts:572](packages/validator/lib/sl_service_instance_checks.ts#L572) | yes |
| `SI062` | warning | A177r8 clause 5.5.5, table 18 | [sl_service_instance_checks.ts:569](packages/validator/lib/sl_service_instance_checks.ts#L569) | yes |
| `SI072` | error | A177r8 clause 5.5.5, table 18 | [sl_service_instance_checks.ts:605](packages/validator/lib/sl_service_instance_checks.ts#L605) | yes |
| `SI082` | error | A177r8 clause 5.5.5, table 18 | [sl_service_instance_checks.ts:616](packages/validator/lib/sl_service_instance_checks.ts#L616) | yes |
| `SI084` | error | A177r8 clause 5.5.24, table 37a | [sl_service_instance_checks.ts:627](packages/validator/lib/sl_service_instance_checks.ts#L627) | yes |
| `SI091` | error | A177r8 clause 5.5.5, table 18 | [sl_service_instance_checks.ts:650](packages/validator/lib/sl_service_instance_checks.ts#L650) | yes |
| `SI092` | error | A177r8 clause 5.5.5, table 18 | [sl_service_instance_checks.ts:662](packages/validator/lib/sl_service_instance_checks.ts#L662) | yes |
| `SI093` | error | A177r8 clause 5.5.5, table 18 | [sl_service_instance_checks.ts:672](packages/validator/lib/sl_service_instance_checks.ts#L672) | yes |
| `SI112-59` | error | A177r8 clause 4.5.2.3 | [accessibility_attributes_checks.ts:430](packages/validator/lib/accessibility_attributes_checks.ts#L430) | yes |
| `SI112-63d` | error | A177r8 clause 4.5.2.1<br>A177r8 clause 4.5.2.2<br>A177r8 clause 4.5.2.3<br>A177r8 clause 4.5.2.4<br>A177r8 clause 4.5.2.5<br>A177r8 clause 4.5.2.6<br>A177r8 clause 4.5.3.3<br>A177r8 clause 4.5.3.4<br>A177r8 clause 4.5.3.5<br>A177r8 clause 4.5.3.6 | [accessibility_attributes_checks.ts:244](packages/validator/lib/accessibility_attributes_checks.ts#L244) | yes |
| `SI112-75b` | error | A177r8 clause 4.5.2.2 | [accessibility_attributes_checks.ts:182](packages/validator/lib/accessibility_attributes_checks.ts#L182) | yes |
| `SI112-83e` | error | ETSI TS 102 822-3-1 clause 6.3.5 and ISO/IEC 15938-5 clause B.2.6 | [accessibility_attributes_checks.ts:255](packages/validator/lib/accessibility_attributes_checks.ts#L255) | yes |
| `SI124` | error | A177r8 clause 5.5.15, table 26 | [sl_service_instance_checks.ts:725](packages/validator/lib/sl_service_instance_checks.ts#L725) | yes |
| `SI125` | error | A177r8 clause 5.5.15, table 26 | [sl_service_instance_checks.ts:748](packages/validator/lib/sl_service_instance_checks.ts#L748) | yes |
| `SI130` | error | A177r8 clause 5.1.5 | [sl_service_instance_checks.ts:776](packages/validator/lib/sl_service_instance_checks.ts#L776) | yes |
| `SI131` | warning | A177r8 clause 5.1.5 | [sl_service_instance_checks.ts:787](packages/validator/lib/sl_service_instance_checks.ts#L787) | yes |
| `SI153` | error | A177r8 clause 5.5.4, table 17 | [sl_service_instance_checks.ts:816](packages/validator/lib/sl_service_instance_checks.ts#L816) | yes |
| `SI156` | error | A177r8 clause 5.5.4, table 17 | [sl_service_instance_checks.ts:833](packages/validator/lib/sl_service_instance_checks.ts#L833) | yes |
| `SI157a` | error | A177r8 clause 5.5.4, table 17 | [sl_service_instance_checks.ts:848](packages/validator/lib/sl_service_instance_checks.ts#L848) | yes |
| `SI157b` | error | A177r8 clause 5.5.4, table 17 | [sl_service_instance_checks.ts:856](packages/validator/lib/sl_service_instance_checks.ts#L856) | yes |
| `SI158` | error | A177r8 clause 5.5.4, table 16 | [sl_service_instance_checks.ts:870](packages/validator/lib/sl_service_instance_checks.ts#L870) | yes |
| `SI159` | error | A177r8 clause 5.5.4, table 17 | [sl_service_instance_checks.ts:886](packages/validator/lib/sl_service_instance_checks.ts#L886) | yes |
| `SI160` | warning | A177r8 clause 5.5.4, table 16 | [sl_service_instance_checks.ts:899](packages/validator/lib/sl_service_instance_checks.ts#L899) | yes |
| `SI161` | error | A177r8 clause 5.5.4, table 16 | [sl_service_instance_checks.ts:902](packages/validator/lib/sl_service_instance_checks.ts#L902) | yes |
| `SI165` | warning | A177r8 clause 5.5.4, table 16 | [sl_service_instance_checks.ts:915](packages/validator/lib/sl_service_instance_checks.ts#L915) | yes |
| `SI173` | error | A177r8 clause 5.2.7.2 | [sl_service_instance_checks.ts:934](packages/validator/lib/sl_service_instance_checks.ts#L934) | yes |
| `SI174` | error | A177r8 clause 5.5.18.6, table 32 | [sl_service_instance_checks.ts:946](packages/validator/lib/sl_service_instance_checks.ts#L946) | yes |
| `SI179-2` | error | ETSI TS 102 796 annex O.4 | [extension_check.ts:49](packages/validator/lib/extension_check.ts#L49) | yes |
| `SI179-100`, `SI237-100`, `SL211-100`, `SR082-40h-100`, `SR089-100` | warning | A177r8 clause 5.2.9.2, and clause 5.5.23, table 37 | [extension_check.ts:70](packages/validator/lib/extension_check.ts#L70) | yes |
| `SI182` | error | A177r8 clause 5.5.18.1, table 27 | [sl_service_instance_checks.ts:1016](packages/validator/lib/sl_service_instance_checks.ts#L1016) | yes |
| `SI183` | warning | A177r8 clause 5.5.18.1, table 27 | [sl_service_instance_checks.ts:1026](packages/validator/lib/sl_service_instance_checks.ts#L1026) | yes |
| `SI184` | warning | A177r8 clause 5.2.1 | [sl_service_instance_checks.ts:998](packages/validator/lib/sl_service_instance_checks.ts#L998) | yes |
| `SI191` | error | A177r8 clause 5.5.18.3, table 29 | [sl_service_instance_checks.ts:1037](packages/validator/lib/sl_service_instance_checks.ts#L1037) | yes |
| `SI192` | warning | A177r8 clause 5.5.18.3, table 29 | [sl_service_instance_checks.ts:1047](packages/validator/lib/sl_service_instance_checks.ts#L1047) | yes |
| `SI193` | warning | A177r8 clause 5.5.18.3, table 29 | [sl_service_instance_checks.ts:1055](packages/validator/lib/sl_service_instance_checks.ts#L1055) | yes |
| `SI201a`, `SI201b`, `SI202a`, `SI202b`, `SI203a`, `SI203b` | error | A177r8 clause 5.5.18.2, table 28 | [sl_service_instance_checks.ts:70](packages/validator/lib/sl_service_instance_checks.ts#L70) | yes |
| `SI204a`, `SI204b`, `SI204c`, `SI204k`, `SI204l`, `SI204m` | error | A177r8 clause 5.5.18.2, table 28 | [sl_service_instance_checks.ts:82](packages/validator/lib/sl_service_instance_checks.ts#L82) | yes |
| `SI205` | error | A177r8 clause 5.5.18.2, table 28 | [sl_service_instance_checks.ts:1109](packages/validator/lib/sl_service_instance_checks.ts#L1109) | yes |
| `SI206` | error | A177r8 clause 5.5.18.2, table 28 | [sl_service_instance_checks.ts:1120](packages/validator/lib/sl_service_instance_checks.ts#L1120) | yes |
| `SI235-1` | error | A177r8 clause 5.5.18.5, table 31 | [sl_service_instance_checks.ts:136](packages/validator/lib/sl_service_instance_checks.ts#L136) | yes |
| `SI237-1`, `SR082-40h-1` | error | A179r2 clause 9.2.2, 9.3.2 | [extension_check.ts:37](packages/validator/lib/extension_check.ts#L37) | yes |
| `SI239a` | error | A177r8 annex K.2.1 | [sl_service_instance_checks.ts:158](packages/validator/lib/sl_service_instance_checks.ts#L158) | yes |
| `SI241` | error | A177r8 clause 4.4 | [manifest_ratings.ts:148](packages/validator/lib/manifest_ratings.ts#L148) | yes |
| `SI242` | warning | A177r8 clause 4.4, 5.5.28 | [manifest_ratings.ts:175](packages/validator/lib/manifest_ratings.ts#L175) | yes |
| `SI243` | error | A177r8 clause 4.4 | [manifest_ratings.ts:208](packages/validator/lib/manifest_ratings.ts#L208) | yes |
| `SI244` | warning | A177r8 clause 4.4 | [manifest_ratings.ts:163](packages/validator/lib/manifest_ratings.ts#L163) | yes |
| `SI245` | warning | ETSI TS 103 285 clause 9.1.2.3 | [manifest_ratings.ts:192](packages/validator/lib/manifest_ratings.ts#L192) | yes |
| `SI246` | information | A177r8 clause 4.4 | [manifest_ratings.ts:132](packages/validator/lib/manifest_ratings.ts#L132) | yes |
| `SL001-3` | fatal | XML 1.0 (Fifth Edition) clause 4.3.3 | [schema_checks.ts:314](packages/validator/lib/schema_checks.ts#L314) | yes |
| `SL001-4` | fatal | XML 1.0 (Fifth Edition) clause 4.3.3 | [schema_checks.ts:325](packages/validator/lib/schema_checks.ts#L325) | yes |
| `SL001-5` | fatal | XML 1.0 (Fifth Edition) clause 4.3.3 | [schema_checks.ts:335](packages/validator/lib/schema_checks.ts#L335) | yes |
| `SL003` | error | A177r8 clause 5.4.1 | [sl_check.ts:379](packages/validator/lib/sl_check.ts#L379) | yes |
| `SL004` | error | A177r8 clause 5.5.1 | [sl_check.ts:367](packages/validator/lib/sl_check.ts#L367) | yes |
| `SL005:a` | error |  | [schema_checks.ts:293](packages/validator/lib/schema_checks.ts#L293) | yes |
| `SL010` | error | A177r8 clause 4.6.1.1, table 1c, and annex A.1 | [sl_check.ts:408](packages/validator/lib/sl_check.ts#L408) | yes |
| `SL016` | error | A177r8 clause 5.2.2 | [sl_check.ts:438](packages/validator/lib/sl_check.ts#L438) | yes |
| `SL017` | error | A177r8 clause 4.6.1.1 | [sl_check.ts:450](packages/validator/lib/sl_check.ts#L450) | yes |
| `SL025-10a` | warning | A177r8 clause 5.3.6.5, table 12e | [slr_check.ts:58](packages/validator/lib/slr_check.ts#L58) | yes |
| `SL025-10b` | warning | A177r8 clause 5.3.6.7, table 12g | [slr_check.ts:92](packages/validator/lib/slr_check.ts#L92) | yes |
| `SL025-10c` | error | A177r8 clause 5.3.6.8, table 12h | [slr_check.ts:101](packages/validator/lib/slr_check.ts#L101) | yes |
| `SL025-10d` | error | A177r8 clause 5.3.6.9, table 12i | [slr_check.ts:114](packages/validator/lib/slr_check.ts#L114) | yes |
| `SL025-10f` | warning | A177r8 clause 5.2.4.1 | [slr_check.ts:136](packages/validator/lib/slr_check.ts#L136) | yes |
| `SL025-10g` | error | A177r8 clause 5.3.6.8, table 12h | [slr_check.ts:146](packages/validator/lib/slr_check.ts#L146) | yes |
| `SL025-10i`, `SR082-40i` | warning | A177r8 clause 5.3.6.5 | [slr_check.ts:66](packages/validator/lib/slr_check.ts#L66) | yes |
| `SL025-10j`, `SR082-40j` | warning | A177r8 clause 5.3.6.5 | [slr_check.ts:79](packages/validator/lib/slr_check.ts#L79) | yes |
| `SL025-30` | warning | A177r8 clause 5.5.31, table 37j | [sl_check.ts:305](packages/validator/lib/sl_check.ts#L305) | yes |
| `SL032` | error | A177r8 clause 5.5.1, table 14 | [sl_check.ts:485](packages/validator/lib/sl_check.ts#L485) | yes |
| `SL040-11` | error | A177r8 clause 5.5.1, table 14 | [sl_related_material_checks.ts:421](packages/validator/lib/sl_related_material_checks.ts#L421) | yes |
| `SL041` | warning | A177r8 clause 5.2.3.6.2<br>A177r8 clause 5.2.3.6.3 | [sl_related_material_checks.ts:330](packages/validator/lib/sl_related_material_checks.ts#L330) | yes |
| `SL051` | error | A177r8 clause 5.5.1, table 14 | [sl_check.ts:518](packages/validator/lib/sl_check.ts#L518) | yes |
| `SL052` | error | A177r8 clause 5.5.1, table 14 | [sl_check.ts:520](packages/validator/lib/sl_check.ts#L520) | yes |
| `SL053` | warning | A177r8 clause 5.5.1, table 14 | [sl_check.ts:531](packages/validator/lib/sl_check.ts#L531) | yes |
| `SL060-01` | error | A177r8 clause 7.6.2.3, table 77d | [signature_policies.ts:65](packages/validator/lib/signature_policies.ts#L65) | yes |
| `SL063` | error | A177r8 clause 5.5.25, table 37b | [sl_check.ts:550](packages/validator/lib/sl_check.ts#L550) | yes |
| `SL070-14a` | error | A177r8 clause 5.5.7, table 20 | [sl_service_checks.ts:129](packages/validator/lib/sl_service_checks.ts#L129) | yes |
| `SL070-16a` | error | A177r8 clause 5.5.7, table 20 | [sl_service_checks.ts:129](packages/validator/lib/sl_service_checks.ts#L129) | yes |
| `SL070-16d` | warning | A177r8 clause 5.5.7, table 20 | [sl_service_checks.ts:149](packages/validator/lib/sl_service_checks.ts#L149) | yes |
| `SL070-18b`, `SL080-18b` | warning | A177r8 clause 5.5.7, table 20 | [sl_service_checks.ts:132](packages/validator/lib/sl_service_checks.ts#L132) | yes |
| `SL070-20a` | error | A177r8 clause 5.5.7, table 20 | [sl_service_checks.ts:129](packages/validator/lib/sl_service_checks.ts#L129) | yes |
| `SL071` | error | A177r8 clause 5.5.7, table 20 | [sl_check.ts:584](packages/validator/lib/sl_check.ts#L584) | yes |
| `SL080-3-41-5`, `SL150-22-5` | warning | A177r8 clause 5.2.6<br>A177r8 clause 5.2.6.3<br>A177r8 clause 5.2.6.4 | [related_material_checks.ts:291](packages/validator/lib/related_material_checks.ts#L291) | yes |
| `SL080-3-41-10`, `SL150-22-10` | error | A177r8 clause 5.2.6<br>A177r8 clause 5.2.6.3<br>A177r8 clause 5.2.6.4 | [related_material_checks.ts:324](packages/validator/lib/related_material_checks.ts#L324) | yes |
| `SL080-3-42` | error | A177r8 clause 5.5.7, table 20 | [sl_related_material_checks.ts:493](packages/validator/lib/sl_related_material_checks.ts#L493) | yes |
| `SL080-14a` | error | A177r8 clause 5.5.7, table 20 | [sl_service_checks.ts:129](packages/validator/lib/sl_service_checks.ts#L129) | yes |
| `SL080-16a` | error | A177r8 clause 5.5.7, table 20 | [sl_service_checks.ts:129](packages/validator/lib/sl_service_checks.ts#L129) | yes |
| `SL080-20a` | error | A177r8 clause 5.5.7, table 20 | [sl_service_checks.ts:129](packages/validator/lib/sl_service_checks.ts#L129) | yes |
| `SL110` | warning | A177r8 clause 5.2.2 | [sl_service_checks.ts:440](packages/validator/lib/sl_service_checks.ts#L440) | yes |
| `SL111` | error | A177r8 clause 5.1.4 | [sl_service_checks.ts:451](packages/validator/lib/sl_service_checks.ts#L451) | yes |
| `SL130` | error | A177r8 clause 5.5.2, table 15 | [sl_service_checks.ts:468](packages/validator/lib/sl_service_checks.ts#L468) | yes |
| `SL131` | warning | A177r8 clause 5.5.2, table 15 | [sl_service_checks.ts:483](packages/validator/lib/sl_service_checks.ts#L483) | yes |
| `SL132` | error | A177r8 clause 5.6.2.1 | [sl_service_checks.ts:471](packages/validator/lib/sl_service_checks.ts#L471) | yes |
| `SL140-3`, `SR082-20-3` | error | A177r8 clause 5.2.10 | [multilingual_element.ts:200](packages/validator/lib/multilingual_element.ts#L200) | yes |
| `SL150-21` | error | A177r0 clause 7.3.1 | [sl_related_material_checks.ts:428](packages/validator/lib/sl_related_material_checks.ts#L428) | yes |
| `SL150-22-9` | error | A177r8 clause 5.2.6.2 | [related_material_checks.ts:310](packages/validator/lib/related_material_checks.ts#L310) | yes |
| `SL150-51-13a` | error | A177r8 clause 4.5.3.3 and ETSI TS 102 822-3-1 clause A.22<br>… and ETSI TS 102 822-3-1 clause A.22 | [accessibility_attributes_checks.ts:67](packages/validator/lib/accessibility_attributes_checks.ts#L67) | yes |
| `SL150-51-22a` | warning | A177r8 clause 4.5.3.2 and ETSI TS 102 796 annex Q | [accessibility_attributes_checks.ts:100](packages/validator/lib/accessibility_attributes_checks.ts#L100) | yes |
| `SL150-51-22b` | warning | A177r8 clause 4.5.3.2 and ETSI TS 102 796 annex Q | [accessibility_attributes_checks.ts:113](packages/validator/lib/accessibility_attributes_checks.ts#L113) | yes |
| `SL150-51-23b`, `SL150-51-33b`, `SL150-51-43b` | error | A177r8 clause 4.5.3.4 and ETSI TS 102 822-3-1 clause A.22<br>A177r8 clause 4.5.3.5 and ETSI TS 102 822-3-1 clause A.22<br>A177r8 clause 4.5.3.6 and ETSI TS 102 822-3-1 clause A.22<br>… and ETSI TS 102 822-3-1 clause A.22 | [accessibility_attributes_checks.ts:79](packages/validator/lib/accessibility_attributes_checks.ts#L79) | yes |
| `SL161` | error | A177r8 clause 5.5.2, table 15 | [sl_service_checks.ts:517](packages/validator/lib/sl_service_checks.ts#L517) | yes |
| `SL162` | error | A177r8 clause 5.5.2, table 15 | [sl_service_checks.ts:548](packages/validator/lib/sl_service_checks.ts#L548) | yes |
| `SL163` | error | A177r8 clause 5.5.2, table 15 and clause 6.11.13, table 77 | [sl_service_checks.ts:533](packages/validator/lib/sl_service_checks.ts#L533) | yes |
| `SL164` | error | A177r8 clause 5.5.2, table 15 | [sl_service_checks.ts:563](packages/validator/lib/sl_service_checks.ts#L563) | yes |
| `SL165` | warning | A177r8 clause 5.5.2, table 15 | [sl_service_checks.ts:583](packages/validator/lib/sl_service_checks.ts#L583) | yes |
| `SL170-10` | error | ETSI TS 102 822-3-1 clause 6.3.4 | [sl_service_checks.ts:243](packages/validator/lib/sl_service_checks.ts#L243) | yes |
| `SL170-11` | error | ETSI TS 102 822-3-1 clause 6.3.4 | [sl_service_checks.ts:254](packages/validator/lib/sl_service_checks.ts#L254) | yes |
| `SL170-12` | error | A177r8 clause 6.10.5.2, table 42 | [sl_service_checks.ts:265](packages/validator/lib/sl_service_checks.ts#L265) | yes |
| `SL170-13` | error | ETSI TS 102 822-3-1 clause 6.3.4 | [sl_service_checks.ts:277](packages/validator/lib/sl_service_checks.ts#L277) | yes |
| `SL170-14` | error | ETSI TS 102 822-3-1 clause 6.3.4 | [sl_service_checks.ts:288](packages/validator/lib/sl_service_checks.ts#L288) | yes |
| `SL170-15` | error | ETSI TS 102 822-3-1 clause 6.3.4 | [sl_service_checks.ts:299](packages/validator/lib/sl_service_checks.ts#L299) | yes |
| `SL170-21` | error | A177r8 clause 5.5.2, table 15 | [sl_service_checks.ts:313](packages/validator/lib/sl_service_checks.ts#L313) | yes |
| `SL170-22` | error | A177r8 clause 5.5.2, table 15 | [sl_service_checks.ts:324](packages/validator/lib/sl_service_checks.ts#L324) | yes |
| `SL170-23` | error | A177r8 clause 5.5.2, table 15 | [sl_service_checks.ts:335](packages/validator/lib/sl_service_checks.ts#L335) | yes |
| `SL170-24` | error | A177r8 clause 5.5.2, table 15 | [sl_service_checks.ts:346](packages/validator/lib/sl_service_checks.ts#L346) | yes |
| `SL170-25` | error | A177r8 clause 5.5.2, table 15 | [sl_service_checks.ts:357](packages/validator/lib/sl_service_checks.ts#L357) | yes |
| `SL180` | error | A177r8 clause 5.5.2, table 15 | [sl_service_checks.ts:609](packages/validator/lib/sl_service_checks.ts#L609) | yes |
| `SL190-3-42` | error | A177r8 clause 5.5.7, table 20 | [sl_related_material_checks.ts:493](packages/validator/lib/sl_related_material_checks.ts#L493) | yes |
| `SL200` | error | A177r8 clause 5.5.2, table 15 | [sl_service_checks.ts:626](packages/validator/lib/sl_service_checks.ts#L626) | yes |
| `SL201`, `SL202` | warning | A177r8 clause 6.1 | [sl_service_checks.ts:76](packages/validator/lib/sl_service_checks.ts#L76) | yes |
| `SL211-3` | error | A177r8 annex G.2.2 | [extension_check.ts:59](packages/validator/lib/extension_check.ts#L59) | yes |
| `SL221` | error | A177r8 clause 5.5.26, table 37c | [sl_service_checks.ts:752](packages/validator/lib/sl_service_checks.ts#L752) | yes |
| `SL222` | error | A177r8 clause 5.5.26, table 37c | [sl_service_checks.ts:761](packages/validator/lib/sl_service_checks.ts#L761) | yes |
| `SL224a` | error | A177r8 clause 5.5.26, table 37c | [sl_service_checks.ts:779](packages/validator/lib/sl_service_checks.ts#L779) | yes |
| `SL224b` | error | A177r8 clause 5.5.26, table 37c | [sl_service_checks.ts:789](packages/validator/lib/sl_service_checks.ts#L789) | yes |
| `SL225a` | error | A177r8 clause 5.5.26, table 37c | [sl_service_checks.ts:812](packages/validator/lib/sl_service_checks.ts#L812) | yes |
| `SL225b` | error | A177r8 clause 5.5.26, table 37c | [sl_service_checks.ts:823](packages/validator/lib/sl_service_checks.ts#L823) | yes |
| `SL225c` | error | A177r8 clause 5.5.26, table 37c | [sl_service_checks.ts:835](packages/validator/lib/sl_service_checks.ts#L835) | yes |
| `SL227` | error | A177r8 clause 5.5.26, table 37c | [sl_service_checks.ts:852](packages/validator/lib/sl_service_checks.ts#L852) | yes |
| `SL230` | error | A177r8 clause 5.5.27, table 37e | [sl_service_checks.ts:871](packages/validator/lib/sl_service_checks.ts#L871) | yes |
| `SL231` | error | A177r8 clause 5.5.27, table 37e | [sl_service_checks.ts:889](packages/validator/lib/sl_service_checks.ts#L889) | yes |
| `SL232` | error | A177r8 clause 5.5.27, table 37e | [sl_service_checks.ts:903](packages/validator/lib/sl_service_checks.ts#L903) | yes |
| `SL233` | error | A177r8 clause 5.5.27, table 37e | [sl_service_checks.ts:920](packages/validator/lib/sl_service_checks.ts#L920) | yes |
| `SL234` | error | A177r8 clause 5.5.27, table 37e | [sl_service_checks.ts:936](packages/validator/lib/sl_service_checks.ts#L936) | yes |
| `SL241` | error | A177r8 clause 5.5.12, table 25 | [sl_check.ts:691](packages/validator/lib/sl_check.ts#L691) | yes |
| `SL242` | error | A177r8 clause 5.6.2.1 | [sl_check.ts:701](packages/validator/lib/sl_check.ts#L701) | yes |
| `SL243` | error | A177r8 clause 5.5.12, table 25 | [sl_check.ts:713](packages/validator/lib/sl_check.ts#L713) | yes |
| `SL244` | warning | A177r8 clause 5.5.12, table 25 | [sl_check.ts:729](packages/validator/lib/sl_check.ts#L729) | yes |
| `SL247` | error | A177r8 clause 5.5.12, table 25 | [sl_check.ts:741](packages/validator/lib/sl_check.ts#L741) | yes |
| `SL248` | error | A177r8 clause 5.1.5 | [sl_check.ts:753](packages/validator/lib/sl_check.ts#L753) | yes |
| `SL251` | error | A177r8 clause 5.5.28, table 37f | [sl_service_checks.ts:962](packages/validator/lib/sl_service_checks.ts#L962) | yes |
| `SL252` | error | A177r8 clause 5.5.28, table 37f | [sl_service_checks.ts:972](packages/validator/lib/sl_service_checks.ts#L972) | yes |
| `SL253` | error | A177r8 clause 5.5.28, table 37f | [sl_service_checks.ts:983](packages/validator/lib/sl_service_checks.ts#L983) | yes |
| `SL261` | error | A177r8 clause 5.1.5 | [sl_check.ts:774](packages/validator/lib/sl_check.ts#L774) | yes |
| `SL262` | error | A177r8 clause 5.5.12, table 25 | [sl_check.ts:806](packages/validator/lib/sl_check.ts#L806) | yes |
| `SL263` | error | A177r8 clause 5.5.10, table 23 | [sl_check.ts:824](packages/validator/lib/sl_check.ts#L824) | yes |
| `SL264` | error | A177r8 clause 5.5.10, table 23 | [sl_check.ts:817](packages/validator/lib/sl_check.ts#L817) | yes |
| `SL265` | error | A177r8 clause 5.5.29, table 37g | [sl_check.ts:856](packages/validator/lib/sl_check.ts#L856) | yes |
| `SL266` | error | A177r8 clause 5.5.10, table 23 | [sl_check.ts:846](packages/validator/lib/sl_check.ts#L846) | yes |
| `SL267` | error | A177r8 clause 5.5.10, table 23 | [sl_check.ts:850](packages/validator/lib/sl_check.ts#L850) | yes |
| `SL268` | error | A177r8 clause 5.5.29, table 37g | [sl_check.ts:869](packages/validator/lib/sl_check.ts#L869) | yes |
| `SL270` | warning | A177r8 clause 5.5.2, table 15 | [sl_check.ts:644](packages/validator/lib/sl_check.ts#L644) | yes |
| `SL271` | warning | A177r8 clause 5.5.2, table 15 | [sl_check.ts:665](packages/validator/lib/sl_check.ts#L665) | yes |
| `SL281` | warning | A177r8 clause 5.6.2.1 | [sl_check.ts:885](packages/validator/lib/sl_check.ts#L885) | yes |
| `SL282` | warning | A177r8 clause 5.5.1, table 14 | [sl_check.ts:900](packages/validator/lib/sl_check.ts#L900) | yes |
| `SL283-1` | warning | A177r8 clause 5.2.12.4 | [sl_check.ts:913](packages/validator/lib/sl_check.ts#L913) | yes |
| `SL283-2` | information | A177r8 clause 5.2.12.4 | [sl_check.ts:923](packages/validator/lib/sl_check.ts#L923) | yes |
| `SL283-3` | information | A177r8 clause 5.2.12.4 | [sl_check.ts:935](packages/validator/lib/sl_check.ts#L935) | yes |
| `SLO001` | error | A177r8 clause 5.3.5, table 12 | [offering_checks.ts:61](packages/validator/lib/offering_checks.ts#L61) | yes |
| `SLO002` | error | A177r8 clause 5.3.5, table 12 | [offering_checks.ts:78](packages/validator/lib/offering_checks.ts#L78) | yes |
| `SLO003` | error | A177r8 clause 4.6.1.1, 4.6.1.4, 5.3.5 | [offering_checks.ts:91](packages/validator/lib/offering_checks.ts#L91) | yes |
| `SR003` | error | A177r8 clause 5.3.1 | [slr_check.ts:522](packages/validator/lib/slr_check.ts#L522) | yes |
| `SR005` | error | A177r8 clause 5.3.1 | [slr_check.ts:533](packages/validator/lib/slr_check.ts#L533) | yes |
| `SR005:a` | error |  | [schema_checks.ts:293](packages/validator/lib/schema_checks.ts#L293) | yes |
| `SR010` | error | A177r8 clause 4.6.1.1, table 1c, and annex A.2 | [slr_check.ts:555](packages/validator/lib/slr_check.ts#L555) | yes |
| `SR051-20-11` | error |  | [schema_checks.ts:196](packages/validator/lib/schema_checks.ts#L196) | yes |
| `SR082-31` | error | A177r8 clause 5.3.5, table 12 | [slr_check.ts:341](packages/validator/lib/slr_check.ts#L341) | yes |
| `SR082-32` | error | A177r8 clause 5.3.5, table 12 | [slr_check.ts:357](packages/validator/lib/slr_check.ts#L357) | yes |
| `SR082-33` | error | A177r8 clause 4.6.1.1, table 1c | [slr_check.ts:369](packages/validator/lib/slr_check.ts#L369) | yes |
| `SR082-34` | warning | A177r8 clause 5.3.5, table 12 | [slr_check.ts:387](packages/validator/lib/slr_check.ts#L387) | yes |
| `SR082-34` | warning | A177r8 clause 5.3.5, table 12 | [slr_check.ts:398](packages/validator/lib/slr_check.ts#L398) | yes |
| `SR082-35` | error | A177r8 clause 5.3.5, table 12 | [slr_check.ts:411](packages/validator/lib/slr_check.ts#L411) | yes |
| `SR082-40a` | warning | A177r8 clause 5.3.6.5, table 12e | [slr_check.ts:58](packages/validator/lib/slr_check.ts#L58) | yes |
| `SR082-44-2` | error | A177r8 clause 5.3.5, table 12 | [slr_check.ts:241](packages/validator/lib/slr_check.ts#L241) | yes |
| `SR082-50` | error | A177r8 clause 5.3.5, table 12 | [slr_check.ts:458](packages/validator/lib/slr_check.ts#L458) | yes |
| `SR082-60-6` | error | A177r8 clause 5.3.5, table 12 and clause 5.2.6.1 | [slr_check.ts:277](packages/validator/lib/slr_check.ts#L277) | yes |
| `SR082-70` | error | A177r8 clause 5.3.5, table 12 and clause 5.2.2 | [slr_check.ts:478](packages/validator/lib/slr_check.ts#L478) | yes |
| `SR090-1` | error | A179r2 clause 7.2, table 2 | [DVB-HB_checks.ts:47](packages/validator/lib/DVB-HB_checks.ts#L47) | yes |
| `SR090-2` | error | A179r2 clause 7.2, table 2 | [DVB-HB_checks.ts:61](packages/validator/lib/DVB-HB_checks.ts#L61) | yes |
| `SR090-3` | warning | A179r2 clause 7.2, table 2 | [DVB-HB_checks.ts:75](packages/validator/lib/DVB-HB_checks.ts#L75) | yes |
| `TA003` | error | A177r8 clause 6.10.5.6, table 46 | [related_material_checks.ts:518](packages/validator/lib/related_material_checks.ts#L518) | **no** |
| `TA011` | error | A177r8 clause 6.10.5.6, table 46 | [related_material_checks.ts:542](packages/validator/lib/related_material_checks.ts#L542) | yes |
| `TLS001`, `TLS002`, `TLS003`, `TLS004` | error | A177r8 table 77d | [TLS_checks.ts:114](packages/validator/lib/TLS_checks.ts#L114) | yes |
| `TRAV002` | warning |  | [ait_check.ts:623](packages/validator/lib/ait_check.ts#L623) | yes |
| `TRAV002` | warning |  | [cg_check.ts:575](packages/validator/lib/cg_check.ts#L575) | yes |
| `TRAV002` | warning |  | [playlist_check.ts:170](packages/validator/lib/playlist_check.ts#L170) | yes |
| `TRAV002` | warning |  | [sl_check.ts:976](packages/validator/lib/sl_check.ts#L976) | yes |
| `TRAV003` | warning |  | [ait_check.ts:643](packages/validator/lib/ait_check.ts#L643) | yes |
| `TRAV003` | warning |  | [cg_check.ts:595](packages/validator/lib/cg_check.ts#L595) | yes |
| `TRAV003` | warning |  | [playlist_check.ts:178](packages/validator/lib/playlist_check.ts#L178) | yes |
| `TRAV003` | warning |  | [sl_check.ts:995](packages/validator/lib/sl_check.ts#L995) | yes |
| `TRAV004` | information |  | [request_handling.ts:233](lib/routes/request_handling.ts#L233) | yes |
| `URL001` | warning | A177r8 clause 6.2.2 | [URL_length.ts:39](packages/validator/lib/URL_length.ts#L39) | yes |
| `URL002` | warning | A177r8 clause 6.2.2 | [URL_length.ts:61](packages/validator/lib/URL_length.ts#L61) | yes |
| `VCG001` | error |  | [cg_check.ts:607](packages/validator/lib/cg_check.ts#L607) | yes |
| `VCG002` | error |  | [cg_check.ts:621](packages/validator/lib/cg_check.ts#L621) | yes |
| `VNN001` | error | A177r8 clause 6.5.4.4 | [cg_group_information_checks.ts:732](packages/validator/lib/cg_group_information_checks.ts#L732) | yes |
| `VNN002` | error | A177r8 clause 6.5.4.4 | [cg_group_information_checks.ts:740](packages/validator/lib/cg_group_information_checks.ts#L740) | yes |
| `VNN101` | error | A177r8 clause 6.5.4.4 | [cg_group_information_checks.ts:690](packages/validator/lib/cg_group_information_checks.ts#L690) | yes |
| `VNN102` | error | A177r8 clause 6.5.4.4 | [cg_group_information_checks.ts:699](packages/validator/lib/cg_group_information_checks.ts#L699) | yes |
| `VP001` | error | A177r8 clause 6.9, table 40 | [related_material_checks.ts:382](packages/validator/lib/related_material_checks.ts#L382) | yes |
| `VP010` | error | A177r8 clause 6.9, table 40 | [related_material_checks.ts:413](packages/validator/lib/related_material_checks.ts#L413) | yes |
| `VP011`, `VP012`, `VP013`, `VP014` | error | A177r8 clause 6.9, table 40 | [related_material_checks.ts:364](packages/validator/lib/related_material_checks.ts#L364) | yes |
| `VP015` | error | A177r8 clause 6.9, table 40 | [related_material_checks.ts:404](packages/validator/lib/related_material_checks.ts#L404) | yes |
| `VP020` | error | A177r8 clause 6.9, table 40 | [related_material_checks.ts:433](packages/validator/lib/related_material_checks.ts#L433) | yes |
| `VP021` | error | A177r8 clause 6.9, table 40 | [related_material_checks.ts:443](packages/validator/lib/related_material_checks.ts#L443) | yes |
| `VP022` | error | A177r8 clause 6.9, table 40 | [related_material_checks.ts:452](packages/validator/lib/related_material_checks.ts#L452) | yes |
| `VP030` | error | A177r8 clause 6.9 | [cg_pagination_checks.ts:136](packages/validator/lib/cg_pagination_checks.ts#L136) | yes |
| `VP031` | error | A177r8 clause 6.9 | [cg_pagination_checks.ts:109](packages/validator/lib/cg_pagination_checks.ts#L109) | yes |
| `VPL001` | error |  | [playlist_check.ts:183](packages/validator/lib/playlist_check.ts#L183) | yes |
| `VPL002` | error |  | [playlist_check.ts:186](packages/validator/lib/playlist_check.ts#L186) | yes |
| `VS012` | error | A177r8 clause 6.10.6, table 50 | [cg_schedule_checks.ts:430](packages/validator/lib/cg_schedule_checks.ts#L430) | yes |
| `VSL001` | error |  | [sl_check.ts:1007](packages/validator/lib/sl_check.ts#L1007) | yes |
| `VSL002` | error |  | [sl_check.ts:1018](packages/validator/lib/sl_check.ts#L1018) | yes |
| `errCode` | error | A177r8 clause 5.2.10 | [sl_service_checks.ts:195](packages/validator/lib/sl_service_checks.ts#L195) | **no** |
| `${errCode}-${errNum}f` | error | A177r8 clause 4.5.2.1<br>A177r8 clause 4.5.2.2<br>A177r8 clause 4.5.2.3<br>A177r8 clause 4.5.2.4<br>A177r8 clause 4.5.2.5<br>A177r8 clause 4.5.2.6<br>A177r8 clause 4.5.3.3<br>A177r8 clause 4.5.3.4<br>A177r8 clause 4.5.3.5<br>A177r8 clause 4.5.3.6 | [accessibility_attributes_checks.ts:267](packages/validator/lib/accessibility_attributes_checks.ts#L267) | **no** |
| `${errCode}-2` | fatal |  | [schema_checks.ts:372](packages/validator/lib/schema_checks.ts#L372) | **no** |
| `${errCode}-02` | error | A177r8 clause 7.6.2.3, table 77d | [signature_policies.ts:48](packages/validator/lib/signature_policies.ts#L48) | **no** |
| `${errCode}-2` | error | A177r8 clause 6.10.13, table 59 | [sl_related_material_checks.ts:396](packages/validator/lib/sl_related_material_checks.ts#L396) | **no** |
| `${errCode}-2` | error | A177r8 clause 6.10.13, table 59 | [slr_check.ts:264](packages/validator/lib/slr_check.ts#L264) | **no** |
| `${errCode}-11` | fatal |  | [schema_checks.ts:383](packages/validator/lib/schema_checks.ts#L383) | **no** |
| `${errCode}-12` | fatal |  | [schema_checks.ts:389](packages/validator/lib/schema_checks.ts#L389) | **no** |
| `${errCode}-14` | error | A177r8 clause 6.10.5 | [cg_basic_description_checks.ts:318](packages/validator/lib/cg_basic_description_checks.ts#L318) | **no** |
| `${errCode}-21` | error | A177r8 clause 6.10.5 | [cg_basic_description_checks.ts:251](packages/validator/lib/cg_basic_description_checks.ts#L251) | **no** |
| `${errCode}e` | error | A177r8 clause 5.2.4.1 | [slr_check.ts:127](packages/validator/lib/slr_check.ts#L127) | **no** |
| `${prefix}006` | error | A177r8 clause 6.10.18, table 65a<br>A177r8 clause 6.10.7, table 51 | [cg_schedule_checks.ts:119](packages/validator/lib/cg_schedule_checks.ts#L119) | **no** |
| `${prefix}006` | error | A177r8 clause 6.10.18, table 65a<br>A177r8 clause 6.10.7, table 51 | [cg_schedule_checks.ts:136](packages/validator/lib/cg_schedule_checks.ts#L136) | **no** |

## Codes not attributed to a specification clause

These errors, warnings, information and fatal findings cite no specification. Each is for one of these reasons:

- **A reference is still to be found.** These are listed by group in [#242](https://github.com/paulhiggs/dvb-i-tools/issues/242).
- **The finding is not about the content of the document.** Examples are retrieval and traversal findings, server options, and what was not checked.
- **The finding is generic,** such as XSD validation, XML parsing, and the element and attribute tables. Its caller knows the table, but does not pass it on.

| Codes | Type | Message | Where | Raised by the testsuite | Notes |
|---|---|---|---|---|---|
| `AIT001-1`, `MKT015-1`, `SL001-1` | fatal | `Raw XML parsing failed: ${e.message} at char ${e.col}`, line: e.line, key: keys.k_MalformedXML | [schema_checks.ts:370](packages/validator/lib/schema_checks.ts#L370) | yes | |
| `AIT005:2009`, `AIT005:2026`, `CG003:2`, `CG003:3`, `PL005:7`, `SL005:0`, `SL005:3`, `SL005:4` and 8 more | error | ve.message, fragment: lines[ve.line - 1], line: ve.line, key: keys.k_XSDValidation | [schema_checks.ts:227](packages/validator/lib/schema_checks.ts#L227) | yes | |
| `AIT018` | information | `application ${app.orgId}/${app.appId} has no HTTP transport, so it cannot be launched from broadband` | [ait_check.ts:221](packages/validator/lib/ait_check.ts#L221) | yes | |
| `AIT027-1` | information | `the XML AIT was not reached from a service list that defines signature policies, so ${policyId.quote()} is no | [ait_check.ts:283](packages/validator/lib/ait_check.ts#L283) | yes | |
| `AIT030` | error | `cannot retrieve the XML AIT ${url.quote()}, error=${outcome.error}`, fragment: Location, key: keys.k_Traversa | [ait_check.ts:649](packages/validator/lib/ait_check.ts#L649) | yes | |
| `AIT031` | error | `error retrieving the XML AIT ${url.quote()} - ${outcome.status} ${outcome.statusText}` | [ait_check.ts:651](packages/validator/lib/ait_check.ts#L651) | yes | |
| `AV051-51-1`, `BD010-1`, `CG081-1`, `GIB015-1`, `OD003-1`, `RMME001-21-1`, `RR006-1`, `SI112-51-1` | error | `Mandatory element ${child.name.elementize()} not specified in ${thisElem}` | [schema_checks.ts:153](packages/validator/lib/schema_checks.ts#L153) | yes | |
| `BD014-30-1`, `GIB041-1`, `GIS001-1`, `SL011-1`, `SR011-1`, `VID052-1`, `VP002-1` | error | `${attributeName.attribute(`${qualifiedName}`)} is a required attribute` | [schema_checks.ts:65](packages/validator/lib/schema_checks.ts#L65) | yes | |
| `BD026-10-2` | error | `Cardinality of ${child.name.elementize()} in ${thisElem} is not in the range ${min}..${max == Infinity ? "unb | [schema_checks.ts:163](packages/validator/lib/schema_checks.ts#L163) | yes | |
| `BD070-10`, `CG011-10`, `ID001-10`, `PLT010-10` | information | `Element ${childName.elementize()} in ${thisElem} is not included in DVB-I` | [schema_checks.ts:188](packages/validator/lib/schema_checks.ts#L188) | yes | |
| `GIB011-3`, `GIB031-3`, `SI112-93c-3`, `SL011-3`, `SL150-22-4-3`, `VID052-3` | information | `${attribute.attribute()} is profiled out of ${checkElement.name.elementize()}` | [schema_checks.ts:91](packages/validator/lib/schema_checks.ts#L91) | yes | |
| `IMG001` | error | `${where} could not be retrieved: ${original.error}`, fragment: MediaUri, key: IMAGE_KEY | [image_checks.ts:222](packages/validator/lib/image_checks.ts#L222) | yes | |
| `IMG002` | error | `${where} could not be retrieved: ${original.status} ${original.statusText}`, fragment: MediaUri, key: IMAGE_K | [image_checks.ts:223](packages/validator/lib/image_checks.ts#L223) | yes | |
| `IMG014` | warning | `${where} did not arrive within ${currentFetchPolicy().imageTimeout} ms` | [image_checks.ts:214](packages/validator/lib/image_checks.ts#L214) | yes | |
| `IMG015` | information | `${where} took ${Math.round(original.elapsedMs)} ms to arrive, longer than the ${currentFetchPolicy().timeout} | [image_checks.ts:228](packages/validator/lib/image_checks.ts#L228) | yes | |
| `IMG022` | information | `the dimensions and file size of the image are not checked against the market ${market}, as ${why}` | [image_validator.ts:199](packages/validator/lib/image_validator.ts#L199) | yes | |
| `IMG023` | information | "the scaling of the image is not checked, as it is a file: it is checked for the URL of an image" | [image_validator.ts:138](packages/validator/lib/image_validator.ts#L138) | yes | |
| `MKT015-10`, `SL001-10` | fatal | `XML format failed: ${formatterReason(err)}`, key: keys.k_MalformedXML | [schema_checks.ts:377](packages/validator/lib/schema_checks.ts#L377) | yes | |
| `OD022-1`, `OD032-1`, `PL014-1`, `RMPSI001-26-1`, `TA022-1` | information | "document type does not define signature policies, and was not reached from a service list that does. ID check | [resource_checks.ts:166](packages/validator/lib/resource_checks.ts#L166) | yes | |
| `PI021-2` | error | `${attribute.name.attribute()} is not permitted in ${qualifiedName}` | [schema_checks.ts:80](packages/validator/lib/schema_checks.ts#L80) | yes | |
| `PL005:a` | error | schema version is out of date | [schema_checks.ts:293](packages/validator/lib/schema_checks.ts#L293) | yes | |
| `SL005:a` | error | schema version is out of date | [schema_checks.ts:293](packages/validator/lib/schema_checks.ts#L293) | yes | |
| `SR005:a` | error | schema version is out of date | [schema_checks.ts:293](packages/validator/lib/schema_checks.ts#L293) | yes | |
| `SR051-20-11` | error | `Element ${childName.elementize()} is not permitted in ${thisElem}`, key: "element not allowed" | [schema_checks.ts:196](packages/validator/lib/schema_checks.ts#L196) | yes | |
| `TRAV002` | warning | limited.message, fragment: Location, key: keys.k_Traversal | [ait_check.ts:623](packages/validator/lib/ait_check.ts#L623) | yes | |
| `TRAV002` | warning | limited.message | [cg_check.ts:575](packages/validator/lib/cg_check.ts#L575) | yes | |
| `TRAV002` | warning | limited.message, fragment: Location, key: keys.k_Traversal | [playlist_check.ts:170](packages/validator/lib/playlist_check.ts#L170) | yes | |
| `TRAV002` | warning | limited.message | [sl_check.ts:976](packages/validator/lib/sl_check.ts#L976) | yes | |
| `TRAV003` | warning | refused.message, fragment: Location, key: keys.k_Traversal | [ait_check.ts:643](packages/validator/lib/ait_check.ts#L643) | yes | |
| `TRAV003` | warning | refused.message | [cg_check.ts:595](packages/validator/lib/cg_check.ts#L595) | yes | |
| `TRAV003` | warning | refused.message, fragment: Location, key: keys.k_Traversal | [playlist_check.ts:178](packages/validator/lib/playlist_check.ts#L178) | yes | |
| `TRAV003` | warning | refused.message | [sl_check.ts:995](packages/validator/lib/sl_check.ts#L995) | yes | |
| `TRAV004` | information | "traversal was requested, but is not allowed on this server (it is started without --allow_traversal), so refe | [request_handling.ts:233](lib/routes/request_handling.ts#L233) | yes | |
| `VCG001` | error | `cannot traverse into ${Location.content}, error=${error}` | [cg_check.ts:607](packages/validator/lib/cg_check.ts#L607) | yes | |
| `VCG002` | error | error with "http://127.0.0.1:<port>/schedule" - 404 Not Found | [cg_check.ts:621](packages/validator/lib/cg_check.ts#L621) | yes | |
| `VPL001` | error | `cannot traverse into ${Location.content}, error=${error}`, fragment: Location, key: keys.k_Traversal | [playlist_check.ts:183](packages/validator/lib/playlist_check.ts#L183) | yes | |
| `VPL002` | error | `error with ${Location.content.quote()} - ${resp.status} ${resp.statusText}`, fragment: Location, key: keys.k_ | [playlist_check.ts:186](packages/validator/lib/playlist_check.ts#L186) | yes | |
| `VSL001` | error | `cannot traverse into ${Location.content}, error=${error}` | [sl_check.ts:1007](packages/validator/lib/sl_check.ts#L1007) | yes | |
| `VSL002` | error | error with "http://127.0.0.1:<port>/missing/sl1.xml" - 404 Not Found | [sl_check.ts:1018](packages/validator/lib/sl_check.ts#L1018) | yes | |
| `${errCode}-2` | fatal | `Raw XML parsing failed: ${errorMessage(err)}`, key: keys.k_MalformedXML | [schema_checks.ts:372](packages/validator/lib/schema_checks.ts#L372) | **no** | |
| `${errCode}-11` | fatal | `XML parsing failed: ${errorMessage(err)}`, key: keys.k_MalformedXML | [schema_checks.ts:383](packages/validator/lib/schema_checks.ts#L383) | **no** | |
| `${errCode}-12` | fatal | "XML document is empty", key: keys.k_MalformedXML | [schema_checks.ts:389](packages/validator/lib/schema_checks.ts#L389) | **no** | |

## Findings that the testsuite does not raise

These places in the code report a finding that no test document causes, so the finding is not tested. A place may also be unreachable.

| Code | Type | Reference | Message | Where | Notes |
|---|---|---|---|---|---|
| `AIT006b` | warning | ETSI TS 102 809 clause 5.4, and A177r8 clause 5.2.14 | `the XML AIT schema ${version.namespace.quote()} is in draft state` | [ait_check.ts:337](packages/validator/lib/ait_check.ts#L337) | |
| `AR013` | error | A177r8 clause 5.6.2.1, table 38 | `${dvbi.a_regionID.attribute()} is required` | [sl_region_checks.ts:119](packages/validator/lib/sl_region_checks.ts#L119) | |
| `AR020` | error | A177r8 clause 5.6.2.1, table 38 | `${dvbi.a_regionID.attribute()} is required` | [sl_region_checks.ts:147](packages/validator/lib/sl_region_checks.ts#L147) | |
| `GI114` | error | A177r8 clause 6.7.3 | `only one ${tva.e_GroupInformation.elementize()} element is premitted for this request type` | [cg_group_information_checks.ts:510](packages/validator/lib/cg_group_information_checks.ts#L510) | |
| `GIM001` | error | A177r8 clause 6.10.17.4, table 65 | `${CATEGORY_GROUP_NAME} should not be specified for this request type` | [cg_group_information_checks.ts:289](packages/validator/lib/cg_group_information_checks.ts#L289) | |
| `TA003` | error | A177r8 clause 6.10.5.6, table 46 | `${tva.a_href.attribute(tva.e_HowRelated)}=${HowRelated_href.quote()} does not designate a Template AIT` | [related_material_checks.ts:518](packages/validator/lib/related_material_checks.ts#L518) | |
| `errCode` | error | A177r8 clause 5.2.10 | `${tva.a_lang.attribute()} is required for ${node.name.quote()}` | [sl_service_checks.ts:195](packages/validator/lib/sl_service_checks.ts#L195) | |
| `${errCode}-${errNum}f` | error | A177r8 clause 4.5.2.1<br>A177r8 clause 4.5.2.2<br>A177r8 clause 4.5.2.3<br>A177r8 clause 4.5.2.4<br>A177r8 clause 4.5.2.5<br>A177r8 clause 4.5.2.6<br>A177r8 clause 4.5.3.3<br>A177r8 clause 4.5.3.4<br>A177r8 clause 4.5.3.5<br>A177r8 clause 4.5.3.6 | `${tva.a_purpose.attribute(child2.name).quote()} is not permitted for ${elem.name.elementize()}${child.name.el | [accessibility_attributes_checks.ts:267](packages/validator/lib/accessibility_attributes_checks.ts#L267) | |
| `${errCode}-2` | fatal |  | `Raw XML parsing failed: ${errorMessage(err)}`, key: keys.k_MalformedXML | [schema_checks.ts:372](packages/validator/lib/schema_checks.ts#L372) | |
| `${errCode}-02` | error | A177r8 clause 7.6.2.3, table 77d | `${Fingerprint_algorithm} is not a valid algorithm for ${dvbi.e_CAFingerprint.elementize()}` | [signature_policies.ts:48](packages/validator/lib/signature_policies.ts#L48) | |
| `${errCode}-2` | error | A177r8 clause 6.10.13, table 59 | `${tva.e_HowRelated.elementize()} not specified for ${tva.e_RelatedMaterial.elementize()} in ${Location}` | [sl_related_material_checks.ts:396](packages/validator/lib/sl_related_material_checks.ts#L396) | |
| `${errCode}-2` | error | A177r8 clause 6.10.13, table 59 | `${tva.e_HowRelated.elementize()} not specified for ${tva.e_RelatedMaterial.elementize()}` | [slr_check.ts:264](packages/validator/lib/slr_check.ts#L264) | |
| `${errCode}-11` | fatal |  | `XML parsing failed: ${errorMessage(err)}`, key: keys.k_MalformedXML | [schema_checks.ts:383](packages/validator/lib/schema_checks.ts#L383) | |
| `${errCode}-12` | fatal |  | "XML document is empty", key: keys.k_MalformedXML | [schema_checks.ts:389](packages/validator/lib/schema_checks.ts#L389) | |
| `${errCode}-14` | error | A177r8 clause 6.10.5 | `Less than ${minKeywords} ${tva.e_Keyword.elementize()} element${minKeywords > 1 ? "s" : ""} specified${ | [cg_basic_description_checks.ts:318](packages/validator/lib/cg_basic_description_checks.ts#L318) | Every table of clause 6.10.5 allows 0 keywords in A177r8: kept for a later revision that gives a minimum ([#282](https://github.com/paulhiggs/dvb-i-tools/issues/282)) |
| `${errCode}-21` | error | A177r8 clause 6.10.5 | requiredSynopsisError(tva.SYNOPSIS_LONG_LABEL) | [cg_basic_description_checks.ts:251](packages/validator/lib/cg_basic_description_checks.ts#L251) | No table of clause 6.10.5 makes a long synopsis mandatory in A177r8: kept for a later revision that does ([#282](https://github.com/paulhiggs/dvb-i-tools/issues/282)) |
| `${errCode}e` | error | A177r8 clause 5.2.4.1 | `${dvbisld.a_xmlAitApplicationType.attribute()} must contain the MIME type of the signalled application` | [slr_check.ts:127](packages/validator/lib/slr_check.ts#L127) | |
| `${prefix}006` | error | A177r8 clause 6.10.18, table 65a<br>A177r8 clause 6.10.7, table 51 | `could not compare ${tva.a_start.attribute(tva.e_Schedule)} and ${tva.a_end.attribute(tva.e_Schedule)} values, | [cg_schedule_checks.ts:119](packages/validator/lib/cg_schedule_checks.ts#L119) | |
| `${prefix}006` | error | A177r8 clause 6.10.18, table 65a<br>A177r8 clause 6.10.7, table 51 | `could not compare ${tva.a_start.attribute(tva.e_Schedule)} and ${tva.a_end.attribute(tva.e_Schedule)} values, | [cg_schedule_checks.ts:136](packages/validator/lib/cg_schedule_checks.ts#L136) | |

## Market findings

A market (`markets.json`, [#119](https://github.com/paulhiggs/dvb-i-tools/issues/119)) profiles A177 for a deployment: it can limit the revisions, change parameters, add rules and change the severity of a finding. The `/markets` page of the validator describes each market. The findings that a market adds, or describes, cite the market's own profiling documents:

- **DE** (Germany): [DTVP DVB-I Implementierungsprofil v1.1.0 (3 June 2026)](https://www.tv-plattform.de/wp-content/uploads/2026/06/DTVP_DVB-I_-Implementierungsprofil_V1-1-0_approved_03062026_CLEAN.pdf); [BMT DVB-I test case service list](https://dvb-i-testcases.bmt-technik.de/service-list)
- **IT** (Italy): [HD Forum Italia UHD Book 2.2 (March 2026)](https://www.hdforumitalia.it/wp-content/uploads/2026/03/UHD-Book-2.2-Final.pdf); [AGCOM Delibera 250/25/CONS, the guidelines on the prominence of services of general interest](https://www.agcom.it/provvedimenti/delibera-250-25-cons)
- **NZ** (New Zealand): [Freeview Specification 2022, version 1.5 (8 April 2022)](https://freeviewnz.tv/Media/o4pp5qwe/freeview-specification-2022-v15.pdf)

| Market | Code | Reference | Notes |
|---|---|---|---|
| DE | `IMG020` | [DTVP DVB-I Implementierungsprofil v1.1.0 (3 June 2026)](https://www.tv-plattform.de/wp-content/uploads/2026/06/DTVP_DVB-I_-Implementierungsprofil_V1-1-0_approved_03062026_CLEAN.pdf): IT-6, Image Variants and Size (Service List), and Image Variants and Size (Content Guide) on page 25, page 20 | |
| DE | `IMG021` | [DTVP DVB-I Implementierungsprofil v1.1.0 (3 June 2026)](https://www.tv-plattform.de/wp-content/uploads/2026/06/DTVP_DVB-I_-Implementierungsprofil_V1-1-0_approved_03062026_CLEAN.pdf): IT-6, Image Variants and Size (Service List), and Image Variants and Size (Content Guide) on page 25, page 20 | |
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
| IT | `SL264` | [HD Forum Italia UHD Book 2.2 (March 2026)](https://www.hdforumitalia.it/wp-content/uploads/2026/03/UHD-Book-2.2-Final.pdf): clause 7.2.2.3.4: Logical Channel Descriptor, Table 17, page 67 | |
| IT | `SL266` | [HD Forum Italia UHD Book 2.2 (March 2026)](https://www.hdforumitalia.it/wp-content/uploads/2026/03/UHD-Book-2.2-Final.pdf): clause 7.2.2.3.4: Logical Channel Descriptor, Table 17, page 67 | |
| IT | `SL267` | [HD Forum Italia UHD Book 2.2 (March 2026)](https://www.hdforumitalia.it/wp-content/uploads/2026/03/UHD-Book-2.2-Final.pdf): clause 7.2.2.3.4: Logical Channel Descriptor, Table 17, page 67 | |
| NZ | `MKT017` | [Freeview Specification 2022, version 1.5 (8 April 2022)](https://freeviewnz.tv/Media/o4pp5qwe/freeview-specification-2022-v15.pdf): clause 5.14.1: Original Network ID, page 32 | |
| NZ | `SL264` | [Freeview Specification 2022, version 1.5 (8 April 2022)](https://freeviewnz.tv/Media/o4pp5qwe/freeview-specification-2022-v15.pdf): clause 5.16.2: Allocation of LCNs, page 36 | |
| NZ | `SL266` | [Freeview Specification 2022, version 1.5 (8 April 2022)](https://freeviewnz.tv/Media/o4pp5qwe/freeview-specification-2022-v15.pdf): clause 5.16.2: Allocation of LCNs, page 36 | |
| NZ | `SL267` | [Freeview Specification 2022, version 1.5 (8 April 2022)](https://freeviewnz.tv/Media/o4pp5qwe/freeview-specification-2022-v15.pdf): clause 5.16.2: Allocation of LCNs, page 36 | |
