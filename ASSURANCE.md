# Assurance case

This page argues why dvb-i-tools meets its security requirements: what it protects, from whom, where the trust boundaries are, the principles of its design, and how it counters the common weaknesses of software of its kind. [SECURITY.md](SECURITY.md) says how to report a vulnerability, what security to expect, and how to run a deployment securely.

## What it is, and what it protects

dvb-i-tools is a web server. It validates documents and images that a client sends or names by URL, retrieves the documents they refer to, and answers service list registry queries.

It holds no user accounts, passwords or personal data. What it protects:

- **The host and its network:**
  - The server must not be used to reach addresses that a client could not reach itself.
  - It must not run code, or read or write files outside its own folders.
- **The service:** one client must not exhaust the server's memory, processor or connections for others.
- **Its users:** a page must not run script from a validated document or a request, and a result must report the document as it is.
- **What it publishes:** the release archives, the Docker image and the npm packages must be what was built from the repository.

## Threats and trust boundaries

| Boundary | What crosses it | Treated as |
|---|---|---|
| A client to the server | requests, uploaded documents, URLs, query parameters | untrusted |
| The server to the network | the documents, images, XML AITs and manifests it retrieves, and their responses | untrusted |
| The server to its folders | the archive of validated documents, the logs, the shared spam bans | written only by the server, with names it makes |
| The deployment to the server | the configuration files and the command line | trusted (the operator) |
| The repository to the published artefacts | the CI workflows, the dependencies, the build | verified (see below) |

The attackers considered:
- a client of a public deployment, who can send any request
- the author of a document or of a server that the validator retrieves from
- a compromised dependency or build step

## Secure design principles

- **Economy of mechanism and complete mediation:**
  - One module, `safe_fetch.ts`, makes every retrieval of a URL from a request or a document, and applies one fetch policy.
  - One template, `html` in `lib/HTML.ts`, builds every page and escapes every value.
- **Fail-safe defaults:**
  - Private and loopback addresses are blocked unless the deployment allows them.
  - Traversal is off unless the deployment allows it.
  - Only http(s) URLs are retrieved.
  - An option or a query parameter that is not valid is refused, at start-up or with a 400.
- **Least privilege:**
  - The Docker image runs as a user that is not root, with a read-only root file system and no capabilities.
  - The systemd unit runs as its own user, with systemd's hardening options. It can write only its state folders.
  - The CI workflows have read-only tokens unless a job needs more.
- **Limited attack surface:**
  - The form's body parsers are on the one route that needs them.
  - Every other path gets a 404.
  - The spam blocker closes the connections of a host that probes for other applications.
- **Input validation:**
  - Every document is checked against its XSD before its rules.
  - The query parameters are checked against allowlists: the image variants, the markets, the request types.
  - A document is decoded in the encoding XML 1.0 gives it, and bytes that do not match are refused.
- **Open design:** the code, the tests and this case are public, and nothing depends on a secret in the code.

## Common weaknesses and how they are countered

| Weakness | Counter | Evidence |
|---|---|---|
| Cross-site scripting (CWE-79) | Every value in a page is escaped by the `html` template. `raw()` is only used for the server's own markup. The content security policy (helmet) allows only the server's own scripts and styles, with no inline script, style or handler. | `lib/HTML.ts`, `lib/app.ts`. The browser tests check the policy and that the console has no violations. CodeQL. |
| Server-side request forgery (CWE-918) | `safe_fetch.ts` refuses URLs that are not http(s), and private, loopback and link-local addresses, unless allowed. A host name is checked when it is connected to: it is refused if any of its addresses is private, which also counters DNS rebinding. Redirects are followed one at a time, and each is checked as a URL is. The TLS connections of the certificate checks use the same lookup. | `safe_fetch.ts` (`lookupPermittedAddress()`), `TLS_checks.ts`, `test-app.ts`, the fuzz tests (#364) |
| XML external entities (CWE-611) | libxml2 parses with its defaults, which do not load external entities or the network. The XSDs are loaded from the package's own files. | libxml2-wasm. The fuzz tests. |
| Uncontrolled resource consumption (CWE-400) | Size limits on uploads and retrieved documents (10 MB). Timeouts. A concurrency limit shared by all validations. The traversal's limits of depth and documents. Validations are stopped on shutdown. | `test-limits.ts` (documents near the limits, and a long tag that is not well formed refused quickly), `test-traversal.ts` |
| Path traversal (CWE-22) | The name of an archived document is made from the date, a known validation type and the document's name. Characters that could leave the folder or be read as a path are replaced, and the name is limited to 100 characters. | `lib/archive_prefix.ts`. CodeQL. |
| Prototype pollution (CWE-1321) | Objects keyed by values from documents are created with no prototype. | #351. The testsuite's document with a code named `__proto__`. |
| Exceptions on untrusted input | The code that reads untrusted input is tested with many generated values. | `fuzz/test-fuzz.ts` (fast-check), part of `npm test` |
| Vulnerable or compromised dependencies | The dependency tree is locked, and the GitHub Actions and the Docker base image are pinned to digests. Renovate keeps them current, three days after a release. The dependency review refuses a new high or critical vulnerability. Trivy scans the image on every PR and every week. `npm ci --ignore-scripts` is used where scripts are not needed. | `renovate.json`, `.github/workflows/` |
| Tampered releases | The archives and the image are built by CI, with build provenance, an SBOM and attestations. The npm packages are published by OIDC trusted publishing with provenance, and no token is stored. | `docker-publish.yml`, `packages.yml`, `gh attestation verify` |
| Leaked credentials | Secret scanning with push protection is on. The Docker image never contains a key: a self-signed certificate is made at start-up unless one is mounted. | the repository settings, `docker/entrypoint.sh` |

## Known limitations

- **Public addresses:** the private-address check refuses private, loopback and link-local addresses only ([#364](https://github.com/paulhiggs/dvb-i-tools/issues/364)). A service on a public address that answers only the server (by a firewall that trusts the server's address) is reached like any other. A deployment with such services should also block the server's outgoing connections to them, for example with a firewall or a proxy.
- **The registry:** the server has no authentication. `/reload` re-reads the deployment's own registry document, and the deployment decides who can reach it.

## How the case is kept true

- **CI:** every change reaches `main` by a pull request whose required checks pass, with no bypass:
  - lint, type checks, the format check and knip
  - the tests, including the fuzz tests, and the browser tests
  - the packages, the archive and the Docker image
  - the dependency review

  CodeQL (the extended queries) runs on every push and pull request, and the OpenSSF Scorecard every week.
- **Records:** the issues record each security decision, and the code scanning alerts that were dismissed have the reason with them.
- **Changes to this page:** a change to a boundary or a counter listed here changes this page in the same pull request.
