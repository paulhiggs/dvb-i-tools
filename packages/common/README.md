# dvb-i-common

The definitions and reference data that the DVB-I validator ([dvb-i-validator](https://www.npmjs.com/package/dvb-i-validator)) and service list registry ([dvb-i-slepr](https://www.npmjs.com/package/dvb-i-slepr)) share: the element and attribute names of DVB-I, TV-Anytime, MPEG-7 and the other specifications, the A177 and TV-Anytime revisions, the IANA languages, the ISO 3166 countries and the genres (TV-Anytime ContentCS and FormatCS, DVB-I ContentSubject), and the loaders of these.

It is part of [dvb-i-tools](https://github.com/paulhiggs/dvb-i-tools), and is published on npm and on GitHub Packages (as `@paulhiggs/dvb-i-common`) from its folder, [packages/common](https://github.com/paulhiggs/dvb-i-tools/tree/main/packages/common) ([#313](https://github.com/paulhiggs/dvb-i-tools/issues/313)). Its changes are in [CHANGELOG.md](https://github.com/paulhiggs/dvb-i-tools/blob/main/packages/common/CHANGELOG.md).

## Exports

- `dvb-i-common/internal/*.ts`: the modules of `lib/`, for the other packages of dvb-i-tools and its server only. They are not an API: a version of this package can change any of them, whatever its semantic version.

In the repository, the packages are run from their TypeScript sources with `node --conditions=source` (the `source` condition of `exports`). What is published is built from them: `dist/` has the JavaScript, the declarations and the source maps (`npm run build`), which a project that installs the package uses without any condition.
