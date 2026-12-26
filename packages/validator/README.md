# dvb-i-validator

Validators for the DVB-I documents of DVB BlueBook A177 (revisions r0 to r8): service lists, content guide (TV-Anytime) fragments, playlists, service list registry responses, and the XML AIT documents (ETSI TS 102 809) they refer to, and the images they refer to.

It is part of [dvb-i-tools](https://github.com/paulhiggs/dvb-i-tools), and is not published yet ([#313](https://github.com/paulhiggs/dvb-i-tools/issues/313)). It uses [dvb-i-common](../common), and has the XSD schemas, the classification schemes and the markets (`markets.json`) that the checkers load.

## Exports

- `dvb-i-validator`: `createValidator(options)` creates the checkers, connected so that they traverse into each other's documents.
- `dvb-i-validator/internal/*.ts`: the modules of `lib/`, for the server and the testsuite of dvb-i-tools only. They are not an API: a version of this package can change any of them, whatever its semantic version.

In the repository, the packages are run from their TypeScript sources with `node --conditions=source` (the `source` condition of `exports`).
