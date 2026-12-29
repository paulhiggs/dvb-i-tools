---
"dvb-i-common": minor
"dvb-i-validator": minor
---

Check language tags against the IANA Language Subtag Registry as IETF BCP 47 defines it (#375). dvb-i-common: `IANAlanguages.checkTag()` (with the types `LanguageTagCheck` and `LanguageTagFinding`) gives whether a tag is well formed and valid, and its subtags that are not registered, repeated variants and singletons, variants and extended languages without their prefixes, and deprecated tags and subtags with their preferred values. `isKnown()` uses it, so that a tag with a region (`de-AT`), in another case (`en-gb`), with private use or a grandfathered tag is no longer unknown. dvb-i-validator: a language that is not a valid tag is warned (`LANG001`), and a deprecated or grandfathered tag, or one with a preferred value, is reported as information (`LANG002`). A177 only requires the form of a language, so neither is an error.
