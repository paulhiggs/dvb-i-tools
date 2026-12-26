# dvb-i-validator

Validators for the DVB-I documents of DVB BlueBook A177 (revisions r0 to r8): service lists, content guide (TV-Anytime) fragments, playlists, service list registry responses, and the XML AIT documents (ETSI TS 102 809) they refer to, and the images they refer to.

It is part of [dvb-i-tools](https://github.com/paulhiggs/dvb-i-tools), and is published on npm and on GitHub Packages (as `@paulhiggs/dvb-i-validator`) from its folder, [packages/validator](https://github.com/paulhiggs/dvb-i-tools/tree/main/packages/validator) ([#313](https://github.com/paulhiggs/dvb-i-tools/issues/313)). Its changes are in [CHANGELOG.md](https://github.com/paulhiggs/dvb-i-tools/blob/main/packages/validator/CHANGELOG.md). It uses [dvb-i-common](https://www.npmjs.com/package/dvb-i-common), and has the XSD schemas, the classification schemes and the markets (`markets.json`) that the checkers load.

## Use

```js
import { createValidator, ErrorList } from "dvb-i-validator"

const validator = createValidator() // loads the reference data, the schemas and the markets, once
const errs = new ErrorList()
await validator.serviceList.doValidateServiceList(bytes, errs, { market: "DE", traverse: true })
console.log(errs.errors.length, errs.warnings.length)
```

A document is given as its bytes, which are decoded in the encoding that XML gives it.

## Exports

- `dvb-i-validator`: `createValidator(options)` creates the checkers, connected so that they traverse into each other's documents, and what an application needs besides them: `ErrorList`, the list that a validation adds its findings to, `configureFetchPolicy()`, the retrievals of the process, and `setProblemReporter()`, where the problems of loading the reference data are reported (the console by default).
- `dvb-i-validator/internal/*.ts`: the modules of `lib/`, for the server and the testsuite of dvb-i-tools only. They are not an API: a version of this package can change any of them, whatever its semantic version.

In the repository, the packages are run from their TypeScript sources with `node --conditions=source` (the `source` condition of `exports`). What is published is built from them: `dist/` has the JavaScript, the declarations and the source maps (`npm run build`), which a project that installs the package uses without any condition.
