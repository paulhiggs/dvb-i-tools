# dvb-i-common

## 0.2.0

### Minor Changes

- [#352](https://github.com/paulhiggs/dvb-i-tools/pull/352) [`69fc157`](https://github.com/paulhiggs/dvb-i-tools/commit/69fc157b812537093e509845a1430676ffeefde6) Thanks [@paulhiggs](https://github.com/paulhiggs)! - The global type names `XmlElement`, `XmlDocument` and `XmlAttribute` are removed: the declarations import them from `libxml2-wasm`, so the packages add no global names but the methods of `String`. A project that used them imports them from `libxml2-wasm`.

## 0.1.0

The first version (#313): the definitions, the A177 and TV-Anytime revisions, the languages, countries and genres (with their data), and the helpers that dvb-i-validator and dvb-i-slepr share, from dvb-i-tools 1.15.0.
