# dvb-i-slepr

A DVB-I service list registry (DVB BlueBook A177 clause 5.1.3): `SLEPR` answers the queries of a Service List Entry Points document that it is given, pruned to the service lists that match.

The package holds no registry document: the caller gives its own, to `loadServiceListRegistry()` (a file or URL) or `useServiceListRegistry()` (its XML). The one the dvb-i-tools server answers with, [registries/slepr-main.xml](https://github.com/paulhiggs/dvb-i-tools/blob/main/registries/slepr-main.xml), is an example of one.

It is part of [dvb-i-tools](https://github.com/paulhiggs/dvb-i-tools), and is published on npm and on GitHub Packages (as `@paulhiggs/dvb-i-slepr`) from its folder, [packages/slepr](https://github.com/paulhiggs/dvb-i-tools/tree/main/packages/slepr) ([#313](https://github.com/paulhiggs/dvb-i-tools/issues/313)). Its changes are in [CHANGELOG.md](https://github.com/paulhiggs/dvb-i-tools/blob/main/packages/slepr/CHANGELOG.md). It uses [dvb-i-common](https://www.npmjs.com/package/dvb-i-common), and none of the validator.

## Exports

- `dvb-i-slepr`: the `SLEPR` class (its default export), and `setProblemReporter()`, where the problems of loading the reference data are reported (the console by default).
- `dvb-i-slepr/internal/*.ts`: the modules of `lib/`, for the server and the testsuite of dvb-i-tools only. They are not an API: a version of this package can change any of them, whatever its semantic version.

In the repository, the packages are run from their TypeScript sources with `node --conditions=source` (the `source` condition of `exports`). What is published is built from them: `dist/` has the JavaScript, the declarations and the source maps (`npm run build`), which a project that installs the package uses without any condition.
