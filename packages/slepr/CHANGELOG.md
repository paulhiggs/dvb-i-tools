# dvb-i-slepr

## 0.1.3

### Patch Changes

- Updated dependencies [[`67e7155`](https://github.com/paulhiggs/dvb-i-tools/commit/67e7155df77c344095f5a419e4385994ceafc6bc)]:
  - dvb-i-common@0.4.0

## 0.1.2

### Patch Changes

- [#371](https://github.com/paulhiggs/dvb-i-tools/pull/371) [`d8f2469`](https://github.com/paulhiggs/dvb-i-tools/commit/d8f24698e4f786ac55ba7b12dc7bf25ac79f0882) Thanks [@paulhiggs](https://github.com/paulhiggs)! - Document the APIs of the packages, with example programs (`examples/` of dvb-i-tools) that the tests type check and run against the packed packages. dvb-i-common has an entry point, `dvb-i-common`: the loaders of the languages, countries and genres and the classes they return, the revisions of A177 and TV-Anytime, and `setProblemReporter()`. dvb-i-validator also exports the types of the findings (`FATAL`, `ERROR`, `WARNING` and the others), `CG_REQUEST_TYPES`, `AIT_ROLES`, `IMAGE_CHECKING` and `definedMarkets()`. The fields of the types are described in the declarations.
- Updated dependencies [[`d8f2469`](https://github.com/paulhiggs/dvb-i-tools/commit/d8f24698e4f786ac55ba7b12dc7bf25ac79f0882), [`3c79230`](https://github.com/paulhiggs/dvb-i-tools/commit/3c79230650fa3d2f9f485889a5fc861a9682ad73)]:
  - dvb-i-common@0.3.0

## 0.1.1

### Patch Changes

- [#352](https://github.com/paulhiggs/dvb-i-tools/pull/352) [`69fc157`](https://github.com/paulhiggs/dvb-i-tools/commit/69fc157b812537093e509845a1430676ffeefde6) Thanks [@paulhiggs](https://github.com/paulhiggs)! - The global type names `XmlElement`, `XmlDocument` and `XmlAttribute` are removed: the declarations import them from `libxml2-wasm`, so the packages add no global names but the methods of `String`. A project that used them imports them from `libxml2-wasm`.
- Updated dependencies [[`69fc157`](https://github.com/paulhiggs/dvb-i-tools/commit/69fc157b812537093e509845a1430676ffeefde6)]:
  - dvb-i-common@0.2.0

## 0.1.0

The first version (#313): `SLEPR`, a service list registry that answers the queries of a Service List Entry Points document, from dvb-i-tools 1.15.0.
