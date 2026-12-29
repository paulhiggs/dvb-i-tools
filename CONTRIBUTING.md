# Contributing to dvb-i-tools

Thank you for helping. dvb-i-tools validates DVB-I documents (DVB Bluebook A177) and runs a service list registry. Reports and changes are welcome in English.

Everyone who takes part follows the [code of conduct](CODE_OF_CONDUCT.md). [GOVERNANCE.md](GOVERNANCE.md) says who decides, [ROADMAP.md](ROADMAP.md) where the project is going, and [ARCHITECTURE.md](ARCHITECTURE.md) how it is built.

## Reporting a problem or asking for a feature

- **Bugs and feature requests:** open an [issue](https://github.com/paulhiggs/dvb-i-tools/issues). For a finding that you think is wrong, say:
  - which document, or a cut-down part of it, and its A177 revision
  - the endpoint or the `/check` choices you used
  - the code of the finding
  - the clause of the specification you read differently

  Every issue and its discussion stay public and searchable, and the project's decisions are recorded there.
- **Vulnerabilities:** do not open a public issue. Report them privately, as [SECURITY.md](SECURITY.md) explains.
- **Problems in a test document:** open the issue in this repository, even though the documents are in the [testsuite](https://github.com/paulhiggs/dvb-i-tools.testsuite).

## Making a change

Changes are made by pull request to `main`:
1. Fork the repository, or make a branch.
2. Make the change, with its tests.
3. Open a pull request that names the issue it is for.

The maintainer reviews every pull request, and merges it once its checks pass. The ruleset of `main` requires them.

### Sign your work

Every commit of a pull request is signed off by its author, to certify the [Developer Certificate of Origin](DCO.txt) (DCO). The DCO says that you have the right to submit the change under the project's licence: that you wrote it, or that it is based on work whose licence allows it. The sign-off is a line at the end of the commit message, with the name and email address of the commit's author:

```text
Signed-off-by: Your Name <your.email@example.com>
```

- **Adding it:** `git commit -s` adds the line, with the name and email address of your git configuration.
- **Forgotten:** `git commit --amend -s` adds it to the last commit, and `git rebase --signoff origin/main` to every commit of the branch. Push again afterwards (with `--force-with-lease`).
- **The check:** the DCO check of each pull request refuses a commit without it. `tools/dco/check.sh origin/main HEAD` makes the same check before you push.
- **Who signs:** a commit made with the help of a tool, including an AI assistant, is signed off by the person who submits it, who makes the certification.

### Getting the code

```sh
git clone --recurse-submodules https://github.com/paulhiggs/dvb-i-tools.git
cd dvb-i-tools
npm install
npm start
```

You need Node.js 26.9 or later. Node runs the TypeScript sources directly, so there is no build step. `testsuite/` is a git submodule: run `git submodule update --init` if you cloned without `--recurse-submodules`.

### What a change needs

Run these before you push. Continuous integration runs the same checks on every push and pull request:

```sh
npm run lint            # ESLint, and the boundaries of the packages
npm run format:check    # Prettier (npm run format fixes it)
npm run typecheck       # tsc --noEmit
npm run knip            # unused files, exports and dependencies
npm test                # the whole test suite
```

Run `npm run test-ui` for a change to the web pages, and `npm run test-packages` for a change to one of the packages (`packages/`).

- **Tests come with every change.** The test suite is used for regression testing, so a new or changed rule, or a new or changed finding code, needs at least two test documents in the testsuite:
  - an invalid document, which expects the code
  - a legitimate document, which shows the value accepted

  A rule with a limit has a document on each side of it. A rule that depends on the A177 revision has one at the last revision of the old behaviour and one at the first of the new.
- **Test documents:**
  - Each test document has a `<!-- dvb-i-tools.description: … -->` comment that says what it tests and the clause it tests.
  - Its expected findings are given in `dvb-i-tools.expect` comments, or in an `.expect.json` file beside it.
  - Make the testsuite change as a pull request to [dvb-i-tools.testsuite](https://github.com/paulhiggs/dvb-i-tools.testsuite), and regenerate its index with `npm run tests-index`.
- **Findings cite their source.** A finding about a document gives the clause of the specification it checks (for example `A177r8 clause 6.10.7, table 51`). A finding is reported with `errs.addError()`, with a short prefixed code (`SL005`). Never renumber an existing code, as the tests and the users rely on it. A change that adds a code, or changes the clause a finding cites, regenerates [COVERAGE.md](COVERAGE.md) (`npm run coverage`).
- **Code style:**
  - Prettier formats the code: tabs, double quotes, no semicolons.
  - Source files are TypeScript ES modules (`.ts`), and an import gives the `.ts` extension.
  - Each file starts with the standard header comment: its name, the copyright and BSD-2-Clause.
  - Use the names in the `*_definitions.ts` files, not string literals, for elements and attributes.
  - Build page markup with the `html` template of `lib/HTML.ts`, which escapes what it is given.
  - Retrieve a URL only through `safe_fetch.ts`.
- **Documentation:** a changed command-line option or endpoint is documented in [README.md](README.md) and [EXAMPLE_USE.md](EXAMPLE_USE.md). [CLAUDE.md](CLAUDE.md) describes the architecture and the conventions in more detail.
- **Packages:** a change to a package in `packages/` adds a changeset (`npx changeset`), as [.changeset/README.md](.changeset/README.md) explains.
- **Versions:** a pull request does not change the version of the server. Releases are pull requests of their own.
- **Commits:** write short commit messages in the imperative, signed off (see [Sign your work](#sign-your-work)).

## Licence

dvb-i-tools is under the [BSD 2-Clause licence](LICENSE.txt). By contributing, you agree that your contribution is released under it.
