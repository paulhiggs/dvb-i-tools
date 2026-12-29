# Governance

dvb-i-tools is a project with a single maintainer. This page says who decides what, and how.

## Roles and responsibilities

- **Maintainer:** Paul Higgs ([@paulhiggs](https://github.com/paulhiggs)). The maintainer:
  - decides what the project does, and accepts or declines each change
  - reviews and merges the pull requests
  - makes the releases of the server and of the npm packages
  - handles the vulnerability reports ([SECURITY.md](SECURITY.md))
  - enforces the [code of conduct](CODE_OF_CONDUCT.md)
  - owns the project's accounts: the GitHub repository and its testsuite, the npm packages (`dvb-i-common`, `dvb-i-validator`, `dvb-i-slepr`), the Docker image on GHCR, and the OpenSSF Best Practices entry
- **Contributors:** anyone who opens an issue, comments, or offers a pull request, as [CONTRIBUTING.md](CONTRIBUTING.md) explains. A contributor signs off each commit, which certifies the [Developer Certificate of Origin](DCO.txt). A contributor's change is accepted once the maintainer has reviewed it and the required checks pass.
- **Users:** those who run the validator or the registry, or use the packages. Their reports and questions are made as issues, and their vulnerability reports privately.
- **AI assistance:** the maintainer develops the project with Claude (see the README's Acknowledgements). Claude proposes and makes changes, and records the work in the issues. The decisions, and the acceptance of every change, stay with the maintainer.

## How decisions are made

- **Where:** decisions are made in the open, in the GitHub issues and pull requests. An issue records the problem, the alternatives considered and the reasons for the choice, so that the record explains why the project is the way it is.
- **The specifications:**
  - The validator follows the DVB specifications (DVB Bluebook A177 and the documents it refers to), and the profiles of the markets.
  - Where a specification is unclear or wrong, the project raises it with DVB, and the issue is labelled "awaiting DVB" until it is settled.
  - The validator does not invent rules of its own: a finding cites the clause it checks.
- **Changes:** every change reaches `main` through a pull request whose checks pass. The ruleset of `main` enforces this, for the maintainer too.
- **Releases:** a release is decided by the work merged since the previous one, not made for every change, and versioned by Semantic Versioning.

## Continuity

- **Today:** the project has one maintainer, who holds all of its accounts.
- **Forking:** the code, the tests, the documentation and the record of decisions are public and under the BSD 2-Clause licence, so anyone can fork the project and continue it.
- **Another maintainer:** a second person with access to the accounts would remove the dependence on one person. Anyone interested in maintaining the project is welcome to say so in an issue.

## Changes to this page

This page is changed by a pull request, like any other.
