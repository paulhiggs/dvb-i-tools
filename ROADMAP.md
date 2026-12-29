# Roadmap

The aim of dvb-i-tools is to check every rule of DVB-I that a document can break. The specification is DVB Bluebook A177 and the documents it refers to, so the validator follows each new revision of it and each market that profiles it. The [issues](https://github.com/paulhiggs/dvb-i-tools/issues) are the detailed plan: this page gives its direction for the next year.

## The specification

- **New revisions:** follow each revision of A177 as DVB publishes it, so that its schemas and rules are checked. Today the validator covers r0 to r8.
- **Waiting on DVB:** these issues wait for an answer from DVB, and are labelled "awaiting DVB":
  - the digest algorithm names ([#288](https://github.com/paulhiggs/dvb-i-tools/issues/288))
  - the IPv6 address pattern ([#228](https://github.com/paulhiggs/dvb-i-tools/issues/228))
  - the editorial items of the A177r8 second edition ([#227](https://github.com/paulhiggs/dvb-i-tools/issues/227))
  - the Restart application outside the current programme ([#224](https://github.com/paulhiggs/dvb-i-tools/issues/224))
  - device targeted applications ([#132](https://github.com/paulhiggs/dvb-i-tools/issues/132))
- **Proposals to DVB:** one way to paginate content guide responses ([#167](https://github.com/paulhiggs/dvb-i-tools/issues/167)).
- **Citations:** keep [COVERAGE.md](COVERAGE.md) complete. Every finding cites its clause, and every clause that can be checked has a test.

## Markets

- **New Zealand:** complete the market from Freeview NZ's DVB-I addendum once it is published ([#263](https://github.com/paulhiggs/dvb-i-tools/issues/263)).
- **Italy:** review the market against the HD Forum Italia UHD Book 2.2 ([#143](https://github.com/paulhiggs/dvb-i-tools/issues/143)).
- **Germany:** test against the production service list once it can be retrieved ([#139](https://github.com/paulhiggs/dvb-i-tools/issues/139), [#153](https://github.com/paulhiggs/dvb-i-tools/issues/153)).
- **Other markets:** add each market whose DVB-I profile is published.

## The software

- **The packages:** keep the npm packages (`dvb-i-common`, `dvb-i-validator`, `dvb-i-slepr`) usable on their own, and move them towards a 1.0 API.
- **Dependencies:** keep them current with Renovate. Move to TypeScript 7 once typescript-eslint supports it ([#184](https://github.com/paulhiggs/dvb-i-tools/issues/184)).
- **Security and quality:** keep the OpenSSF Scorecard and Best Practices results, and the test coverage (95% of statements).

## Not planned

- **No new rules:** the validator only checks what DVB, or a market's profile, specifies. A rule that a document "should" follow without a clause is raised with DVB first.
- **No editing:** the validator reports findings; it does not change documents.
