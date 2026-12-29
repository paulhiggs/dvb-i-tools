# Architecture

This page gives an overview of how dvb-i-tools is built, for those who change it. [CLAUDE.md](CLAUDE.md) has the detail of each part and the conventions, and [README.md](README.md) the options and the endpoints.

## The parts

The repository is an npm workspace with three packages and the server:

| Part | Folder | What it holds |
|---|---|---|
| `dvb-i-common` | [packages/common/](packages/common/) | The definitions of the names, the A177 revisions, the languages, countries and genres (with their data in `res/`), and the helpers shared by the validator and the registry |
| `dvb-i-validator` | [packages/validator/](packages/validator/) | The checkers, the XSDs (`schemas/`), the classification schemes (`res/`) and the markets (`markets.json`). `createValidator()` is its entry point |
| `dvb-i-slepr` | [packages/slepr/](packages/slepr/) | The service list registry (`SLEPR`), which answers `/query` |
| The server | the root | `all-in-one.ts` (the validator and the registry) and `csr.ts` (the registry only), `lib/` (the Express application, its routes and pages, the configuration), the icons and the registry document |

Each package is published to npm, and the server uses the packages by their names. `node --conditions=source` runs their TypeScript sources directly: there is no build step to run the server. `tools/boundaries.ts` checks that each package imports only what it depends on.

```mermaid
flowchart LR
  client[Browser or client] -->|/check, /validate_*, /query| server[Server: lib/]
  server --> validator[dvb-i-validator]
  server --> slepr[dvb-i-slepr]
  validator --> common[dvb-i-common]
  slepr --> common
  validator -->|safe_fetch.ts| net[(Documents, images and AITs on the network)]
```

## A request

1. **Start-up:** `all-in-one.ts` adds the `source` condition, and starts the server:
   - The options come from the coded defaults, `all-in-one.json`, the deployment's `all-in-one.local.json`, then the command line. `loadConfig()` checks them.
   - `createServices()` loads the reference data and creates the checkers, once.
2. **The application:** `createApp()` builds the Express application:
   - the spam blocker, the security headers and the content security policy
   - a router for each feature (`lib/routes/`)
   - the 404 and the error handler

   It does not listen, so the tests can run it in the process.
3. **The handler:** a route reads the request into a `ValidationRequest` (the choices for the whole validation), gets the document's bytes, and calls a checker.
4. **The checker:**
   1. The checker decodes and parses the document (libxml2-wasm).
   2. It selects the A177 revision from the namespace.
   3. It validates the document against the XSD of that revision, then checks the rules that a schema cannot express.
   4. Each finding goes to an `ErrorList` with a code, a message, the line and the clause it cites.
5. **The results:** they are sent as HTML (`lib/ui.ts`, streamed) or JSON.

## The checkers

There is one checker class for each kind of document, and each is created once, because its constructor loads the schemas and the classification schemes:

| Checker | Documents |
|---|---|
| `ServiceListCheck` | service lists |
| `ContentGuideCheck` | content guide responses |
| `PlaylistCheck` | playlists |
| `ServiceListRegistryCheck` | registry responses |
| `XmlAitCheck` | XML AITs |
| `ImageValidator` | images |

The rules of the larger checkers are in modules of functions, one for each area of A177 (`sl_*_checks.ts`, `cg_*_checks.ts`).

- **The revision:** a rule that depends on the revision compares the document's revision (`slVersions`, `cgVersions`) with the revision the rule starts at.
- **The market:** a rule that depends on the market reads `currentMarket()`.

## The network

`packages/validator/lib/safe_fetch.ts` is the only module that retrieves a URL taken from a request or a document. It applies the fetch policy:
- http(s) only, with private addresses blocked unless allowed
- a size limit, timeouts and a concurrency limit
- the limits of a traversal: its depth, the number of documents, and each URL retrieved once

A validation runs in a `ValidationScope`. A rule registers its network work with `deferRetrieval()`, and that work runs when the scope finishes. The retrievals run at the same time, but their results are handled in the order they were registered, so the results stay in the same order. A traversed document is validated in a child scope that shares its parent's limits.

## The tests

- **The testsuite** is a git submodule ([dvb-i-tools.testsuite](https://github.com/paulhiggs/dvb-i-tools.testsuite)):
  - thousands of XML documents, each with a description and its expected findings
  - tests of the endpoints, the traversal, the images, the signatures, the registry queries and the limits, against local servers
- **Other tests:**
  - the fuzz tests (`fuzz/`)
  - the browser tests of the pages (Playwright, `npm run test-ui`)
  - the test of the packages (`npm run test-packages`)
  - the tests of the release archive and the Docker image
- **Coverage:** [COVERAGE.md](COVERAGE.md) maps the clauses of A177 to the codes and the tests that raise them.

## Where to make a change

| To change | Look in |
|---|---|
| A rule of a service list, content guide, playlist, registry response or XML AIT | The checker's modules in `packages/validator/lib/` |
| A market's settings | `packages/validator/markets.json` |
| A market's rules | `market_checks.ts` |
| An endpoint | `lib/routes/` |
| A page | `lib/ui.ts`, `lib/ui.css` and `lib/ui.js` |
| An option | `lib/config_file.ts`, the `.json` files and the README |
| The retrieval of documents | `safe_fetch.ts` |
