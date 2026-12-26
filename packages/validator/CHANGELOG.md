# dvb-i-validator

## 0.1.1

### Patch Changes

- [#351](https://github.com/paulhiggs/dvb-i-tools/pull/351) [`c5d959a`](https://github.com/paulhiggs/dvb-i-tools/commit/c5d959a4f447564e4ed0e0e934cdac533068f8a9) Thanks [@paulhiggs](https://github.com/paulhiggs)! - A summary `ErrorList` counts a finding whose code is `__proto__` like any other.

- [#352](https://github.com/paulhiggs/dvb-i-tools/pull/352) [`69fc157`](https://github.com/paulhiggs/dvb-i-tools/commit/69fc157b812537093e509845a1430676ffeefde6) Thanks [@paulhiggs](https://github.com/paulhiggs)! - The global type names `XmlElement`, `XmlDocument` and `XmlAttribute` are removed: the declarations import them from `libxml2-wasm`, so the packages add no global names but the methods of `String`. A project that used them imports them from `libxml2-wasm`.
- Updated dependencies [[`69fc157`](https://github.com/paulhiggs/dvb-i-tools/commit/69fc157b812537093e509845a1430676ffeefde6)]:
  - dvb-i-common@0.2.0

## 0.1.0

The first version (#313): `createValidator()`, the checkers of service lists, content guides, playlists, service list registry responses, XML AITs and images, with the XSD schemas, the classification schemes and the markets, from dvb-i-tools 1.15.0.
