# dvb-i-slepr

A DVB-I service list registry (DVB BlueBook A177 clause 5.1.3): `SLEPR` answers the queries of a Service List Entry Points document that it is given, pruned to the service lists that match.

It is part of [dvb-i-tools](https://github.com/paulhiggs/dvb-i-tools), and is not published yet ([#313](https://github.com/paulhiggs/dvb-i-tools/issues/313)). It uses [dvb-i-common](../common), and none of the validator.

## Exports

- `dvb-i-slepr`: the `SLEPR` class (its default export).
- `dvb-i-slepr/internal/*.ts`: the modules of `lib/`, for the server and the testsuite of dvb-i-tools only. They are not an API: a version of this package can change any of them, whatever its semantic version.

In the repository, the packages are run from their TypeScript sources with `node --conditions=source` (the `source` condition of `exports`).
