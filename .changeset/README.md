# Changesets

The packages `dvb-i-common`, `dvb-i-validator` and `dvb-i-slepr` (in `packages/`) are versioned with [Changesets](https://github.com/changesets/changesets), each with its own version (issue #313). The server, the repository's root, keeps its own version and `Release <version>` pull requests.

- **A pull request that changes a package** adds a changeset: `npx changeset` asks for the packages it changes, `patch`, `minor` or `major` for each (the rules of CLAUDE.md), and a line for the changelog, and writes it in this folder.
- **A release of the packages** is a pull request of its own, `Release packages`: `GITHUB_TOKEN=$(gh auth token) npx changeset version` bumps their versions, writes each package's `CHANGELOG.md` (linked to the pull requests, which needs the token) and removes the changesets it used.
- **Once it is on `main`,** `.github/workflows/packages.yml` publishes each version that npm does not have yet, to npm with provenance and to GitHub Packages (`@paulhiggs/<name>`), and makes its tag `<name>@<version>` and its GitHub Release.
