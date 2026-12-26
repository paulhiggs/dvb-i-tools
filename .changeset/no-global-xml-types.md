---
"dvb-i-common": minor
"dvb-i-validator": patch
"dvb-i-slepr": patch
---

The global type names `XmlElement`, `XmlDocument` and `XmlAttribute` are removed: the declarations import them from `libxml2-wasm`, so the packages add no global names but the methods of `String`. A project that used them imports them from `libxml2-wasm`.
