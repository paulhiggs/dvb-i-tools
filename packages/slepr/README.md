# dvb-i-slepr

A DVB-I service list registry (DVB BlueBook A177 clause 5.1.3): `SLEPR` answers the queries of a Service List Entry Points document that it is given, pruned to the service lists that match.

The package holds no registry document: the caller gives its own, to `loadServiceListRegistry()` (a file or URL) or `useServiceListRegistry()` (its XML). The one the dvb-i-tools server answers with, [registries/slepr-main.xml](https://github.com/paulhiggs/dvb-i-tools/blob/main/registries/slepr-main.xml), is an example of one.

It is part of [dvb-i-tools](https://github.com/paulhiggs/dvb-i-tools), and is published on npm and on GitHub Packages (as `@paulhiggs/dvb-i-slepr`) from its folder, [packages/slepr](https://github.com/paulhiggs/dvb-i-tools/tree/main/packages/slepr) ([#313](https://github.com/paulhiggs/dvb-i-tools/issues/313)). Its changes are in [CHANGELOG.md](https://github.com/paulhiggs/dvb-i-tools/blob/main/packages/slepr/CHANGELOG.md). It uses [dvb-i-common](https://www.npmjs.com/package/dvb-i-common), and none of the validator. It needs Node.js 26.9 or later.

```sh
npm install dvb-i-slepr
```

## Use

```ts
import SLEPR, { DEFAULT_PROCESSING } from "dvb-i-slepr"

const registry = new SLEPR(DEFAULT_PROCESSING) // loads the languages, countries and genres that a query is checked against
await registry.loadServiceListRegistry("slepr-main.xml") // or a URL; true once it has been read

const response = registry.processServiceListRequest({ TargetCountry: "DEU", Delivery: ["dvb-dash", "dvb-t"] }, userAgent)
// response.status is 200, with the pruned document in response.body, or 400 with the reasons in response.parseErr
```

The response is returned, not sent, so the caller sends it as it chooses: its `status`, its `contentType`, its `body`, and the request headers it depends on (`vary`), as it depends on the A177 revision in a DVB-I User-Agent (A177r8 clause 4.6.2). [examples/registry.ts](https://github.com/paulhiggs/dvb-i-tools/blob/main/examples/registry.ts), which the tests of the repository type check and run against the packed packages, answers `/query` with `node:http`, and [examples/reference-data.ts](https://github.com/paulhiggs/dvb-i-tools/blob/main/examples/reference-data.ts) gives a registry the reference data that the validator uses too.

## The registry

- `new SLEPR(mode, options)`: `mode` is how the registry document is pruned, one of `SLR_Processing_Modes`: `default` leaves out a service list with no `ServiceListURI` for the A177 revision of the User-Agent, and `italy` leaves out each `ServiceListURI` of another revision. `options` (`SLEPROptions`) say how the reference data is loaded (`useURLs`, `async`, `verbose`), or give it already loaded (`languages`, `countries`, `genres`, from the loaders of [dvb-i-common](https://www.npmjs.com/package/dvb-i-common)), which is then not loaded again.
- `loadServiceListRegistry(filename)`: reads the registry document from a file or an http(s) URL, and resolves to whether it was read. A document that cannot be read is reported, and queries are then answered from an empty registry. Only the last load started is kept.
- `useServiceListRegistry(document, name?)`: uses the registry document given as a string.
- `loaded`: whether a registry document has been read or given.
- `processServiceListRequest(query, userAgent)`: answers a query (`RegistryQuery`), the parameters of A177 clause 5.1.3.2 as `URLSearchParams` or Express give them (`TargetCountry`, `regulatorListFlag`, `Delivery`, `Language`, `Genre`, `ProviderName`, `inlineImages` and `image_variant`): a parameter given more than once is an array of strings. It returns a `RegistryResponse`.
- `stats()`: the number of queries answered, the registry document and the reference data loaded.

Each `SLEPR` has its own registry document, so a process can answer from several.

## Exports

- `dvb-i-slepr`: the `SLEPR` class (its default export), `DEFAULT_PROCESSING` and `SLR_Processing_Modes`, the types `RegistryQuery`, `RegistryResponse` and `SLEPROptions`, and `setProblemReporter()`, where the problems of loading the reference data and the registry document are reported (the console by default). Each is described in the declarations (`dist/*.d.ts`).
- `dvb-i-slepr/internal/*.ts`: the modules of `lib/`, for the server and the testsuite of dvb-i-tools only. They are not an API: a version of this package can change any of them, whatever its semantic version.

In the repository, the packages are run from their TypeScript sources with `node --conditions=source` (the `source` condition of `exports`). What is published is built from them: `dist/` has the JavaScript, the declarations and the source maps (`npm run build`), which a project that installs the package uses without any condition.
