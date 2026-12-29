# dvb-i-common

The definitions and reference data that the DVB-I validator ([dvb-i-validator](https://www.npmjs.com/package/dvb-i-validator)) and service list registry ([dvb-i-slepr](https://www.npmjs.com/package/dvb-i-slepr)) share: the element and attribute names of DVB-I, TV-Anytime, MPEG-7 and the other specifications, the A177 and TV-Anytime revisions, the IANA languages, the ISO 3166 countries and the genres (TV-Anytime ContentCS and FormatCS, DVB-I ContentSubject), and the loaders of these.

It is part of [dvb-i-tools](https://github.com/paulhiggs/dvb-i-tools), and is published on npm and on GitHub Packages (as `@paulhiggs/dvb-i-common`) from its folder, [packages/common](https://github.com/paulhiggs/dvb-i-tools/tree/main/packages/common) ([#313](https://github.com/paulhiggs/dvb-i-tools/issues/313)). Its changes are in [CHANGELOG.md](https://github.com/paulhiggs/dvb-i-tools/blob/main/packages/common/CHANGELOG.md). It needs Node.js 26.9 or later. The validator and the registry depend on it, and a project that imports it itself installs it too, so that it is in its own dependencies:

```sh
npm install dvb-i-common
```

## Use

```ts
import { A177Revision, LoadCountries, LoadGenres, LoadLanguages } from "dvb-i-common"
import { createValidator } from "dvb-i-validator"
import SLEPR, { DEFAULT_PROCESSING } from "dvb-i-slepr"

const load = { useURLs: false, async: false, verbose: false } // from the files of the package, synchronously and quietly
const languages = LoadLanguages(load)
const countries = LoadCountries(load, false, true) // by their three letter codes, as DVB-I uses them
const genres = LoadGenres(load)

languages.isKnown("zh-yue") // { resp: languages.languageRedundant, pref: "yue" }
languages.checkTag("en-UK") // { wellFormed: true, valid: false, findings: [{ kind: "unregistered", type: "region", subtag: "UK" }] }
countries.isISO3166code("DEU") // true
genres.has("urn:tva:metadata:cs:ContentCS:2011:3.1.1") // true
A177Revision.r6 >= A177Revision.r5 // true

// loaded once, for the checkers and for a registry
const validator = createValidator({ languages, countries, genres })
const registry = new SLEPR(DEFAULT_PROCESSING, { languages, countries, genres })
```

[examples/reference-data.ts](https://github.com/paulhiggs/dvb-i-tools/blob/main/examples/reference-data.ts), which the tests of the repository type check and run against the packed packages, does this and shows the results.

## The reference data

- `LoadLanguages(options)` gives the `IANAlanguages` of the IANA language subtag registry:
  - `checkTag(tag)` checks a language tag as IETF BCP 47 (RFC 5646) defines it, without regard to case, and returns a `LanguageTagCheck`: whether it is well formed (clause 2.1) and valid (clause 2.2.9: each of its language, extended language, script, region and variant subtags is registered, or it is a grandfathered tag, and no variant or singleton is repeated), whether it is a grandfathered or redundant tag of the registry as a whole, and its `findings` (`LanguageTagFinding`): a subtag that is not registered, a repeated variant or singleton, an extended language or variant subtag used without one of its prefixes, a deprecated tag or subtag and its preferred value, the preferred value of an extended language, and a grandfathered tag. Extensions and private use subtags are not looked up.
  - `isKnown(language)` returns `{ resp, pref? }`, where `resp` is one of its `languageKnown` (a valid tag), `languageUnknown`, `languageRedundant` (a grandfathered or redundant tag, with its preferred value in `pref`, when the registry gives one), `languageNotSpecified` and `languageInvalidType`.
  - `isKnownSignLanguage(language)` returns `languageKnown` or `languageUnknown`.
- `LoadCountries(options, allow2char = false, allow3char = true)` gives the `ISOcountries` of ISO 3166-1: `isISO3166code(code, caseSensitive = true)` and `has(code)`.
- `LoadGenres(options)` gives the `ClassificationScheme` of TV-Anytime ContentCS and FormatCS and DVB-I ContentSubject, whose terms are their URIs: `has(term)`, `isLeaf(term)` and `hasScheme(term)`.

The options (`LoadOptions`) are `useURLs`, to load from the network locations of the data instead of the files of the package, `async`, and `verbose`, to report the progress of the loading on the console. A file or URL that cannot be read, or data that is not valid, is reported with the reporter of `setProblemReporter()` (the console by default), which dvb-i-validator and dvb-i-slepr export too: it is one reporter for the process.

## The revisions

`A177Revision` (`r0` to `r8`, the service lists, registries and playlists) and `TVARevision` (`r0` to `r3`, TV-Anytime as A177 profiles it) are the revisions of the specifications. Each revision is one object, with its `level`, its `label` (such as `A177r8`) and `known`, and for an A177 revision `tvAnytime`, the TV-Anytime revision its schema imports. They are compared with `<`, `<=`, `>`, `>=`, `==` and `!=` within one specification: TypeScript refuses a comparison of the two, or with a number. `latest` is the newest of each, and `unknown` the revision of a document whose namespace is not recognised.

## Exports

- `dvb-i-common`: `LoadLanguages()`, `LoadCountries()`, `LoadGenres()` and `LoadOptions`, the classes they return (`IANAlanguages`, with `LanguageLookupResponse`, `LanguageTagCheck` and `LanguageTagFinding`, `ISOcountries`, `ClassificationScheme`), `A177Revision` and `TVARevision`, and `setProblemReporter()` and `ProblemReporter`. Each is described in the declarations (`dist/*.d.ts`).
- `dvb-i-common/internal/*.ts`: the modules of `lib/`, for the other packages of dvb-i-tools and its server only. They are not an API: a version of this package can change any of them, whatever its semantic version.

In the repository, the packages are run from their TypeScript sources with `node --conditions=source` (the `source` condition of `exports`). What is published is built from them: `dist/` has the JavaScript, the declarations and the source maps (`npm run build`), which a project that installs the package uses without any condition.
