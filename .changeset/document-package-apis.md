---
"dvb-i-common": minor
"dvb-i-validator": minor
"dvb-i-slepr": patch
---

Document the APIs of the packages, with example programs (`examples/` of dvb-i-tools) that the tests type check and run against the packed packages. dvb-i-common has an entry point, `dvb-i-common`: the loaders of the languages, countries and genres and the classes they return, the revisions of A177 and TV-Anytime, and `setProblemReporter()`. dvb-i-validator also exports the types of the findings (`FATAL`, `ERROR`, `WARNING` and the others), `CG_REQUEST_TYPES`, `AIT_ROLES`, `IMAGE_CHECKING` and `definedMarkets()`. The fields of the types are described in the declarations.
