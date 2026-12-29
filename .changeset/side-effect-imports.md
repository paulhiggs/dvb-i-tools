---
"dvb-i-common": patch
"dvb-i-validator": patch
---

Load the modules that add the extensions of `libxml2-wasm` and `String` in the published packages too. They were imported as `import {} from "…"`, which `tsc` leaves out of the build, so `createValidator()` failed (`attrAnyNs is not a function`) in a project that had not loaded dvb-i-slepr first.
