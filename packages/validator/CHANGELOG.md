# dvb-i-validator

## 0.2.0

### Minor Changes

- [#371](https://github.com/paulhiggs/dvb-i-tools/pull/371) [`d8f2469`](https://github.com/paulhiggs/dvb-i-tools/commit/d8f24698e4f786ac55ba7b12dc7bf25ac79f0882) Thanks [@paulhiggs](https://github.com/paulhiggs)! - Document the APIs of the packages, with example programs (`examples/` of dvb-i-tools) that the tests type check and run against the packed packages. dvb-i-common has an entry point, `dvb-i-common`: the loaders of the languages, countries and genres and the classes they return, the revisions of A177 and TV-Anytime, and `setProblemReporter()`. dvb-i-validator also exports the types of the findings (`FATAL`, `ERROR`, `WARNING` and the others), `CG_REQUEST_TYPES`, `AIT_ROLES`, `IMAGE_CHECKING` and `definedMarkets()`. The fields of the types are described in the declarations.

### Patch Changes

- [#367](https://github.com/paulhiggs/dvb-i-tools/pull/367) [`6104802`](https://github.com/paulhiggs/dvb-i-tools/commit/6104802660b1e5e4523f4afde9acaf9f9f504b81) Thanks [@paulhiggs](https://github.com/paulhiggs)! - Refuse private addresses that a retrieval reaches through a host name or a redirect, when `allowPrivateAddresses` is off ([#364](https://github.com/paulhiggs/dvb-i-tools/issues/364)). A host name is refused when any of its addresses is private, at the time it is connected to, and each redirect is checked as a URL is. It adds the dependency `undici`.

- [#371](https://github.com/paulhiggs/dvb-i-tools/pull/371) [`3c79230`](https://github.com/paulhiggs/dvb-i-tools/commit/3c79230650fa3d2f9f485889a5fc861a9682ad73) Thanks [@paulhiggs](https://github.com/paulhiggs)! - Load the modules that add the extensions of `libxml2-wasm` and `String` in the published packages too. They were imported as `import {} from "…"`, which `tsc` leaves out of the build, so `createValidator()` failed (`attrAnyNs is not a function`) in a project that had not loaded dvb-i-slepr first.
- Updated dependencies [[`d8f2469`](https://github.com/paulhiggs/dvb-i-tools/commit/d8f24698e4f786ac55ba7b12dc7bf25ac79f0882), [`3c79230`](https://github.com/paulhiggs/dvb-i-tools/commit/3c79230650fa3d2f9f485889a5fc861a9682ad73)]:
  - dvb-i-common@0.3.0

## 0.1.1

### Patch Changes

- [#351](https://github.com/paulhiggs/dvb-i-tools/pull/351) [`c5d959a`](https://github.com/paulhiggs/dvb-i-tools/commit/c5d959a4f447564e4ed0e0e934cdac533068f8a9) Thanks [@paulhiggs](https://github.com/paulhiggs)! - A summary `ErrorList` counts a finding whose code is `__proto__` like any other.

- [#352](https://github.com/paulhiggs/dvb-i-tools/pull/352) [`69fc157`](https://github.com/paulhiggs/dvb-i-tools/commit/69fc157b812537093e509845a1430676ffeefde6) Thanks [@paulhiggs](https://github.com/paulhiggs)! - The global type names `XmlElement`, `XmlDocument` and `XmlAttribute` are removed: the declarations import them from `libxml2-wasm`, so the packages add no global names but the methods of `String`. A project that used them imports them from `libxml2-wasm`.
- Updated dependencies [[`69fc157`](https://github.com/paulhiggs/dvb-i-tools/commit/69fc157b812537093e509845a1430676ffeefde6)]:
  - dvb-i-common@0.2.0

## 0.1.0

The first version (#313): `createValidator()`, the checkers of service lists, content guides, playlists, service list registry responses, XML AITs and images, with the XSD schemas, the classification schemes and the markets, from dvb-i-tools 1.15.0.
