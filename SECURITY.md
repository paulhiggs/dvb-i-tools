# Security policy

## Reporting a vulnerability

Please report a vulnerability privately, not in a public issue: use **[Report a vulnerability](https://github.com/paulhiggs/dvb-i-tools/security/advisories/new)** on the repository's Security tab (GitHub's private vulnerability reporting). Only the maintainer sees the report.

Please include:

- what an attacker can do, and the endpoint, option or document that it involves
- the steps or a request that shows it, and the version (the release, or the commit of `main`, or the image tag)
- anything that limits it, such as a setting that must be on

You will get a reply as soon as possible. The fix is made in a private fork where that is needed, released (see [Releases](https://github.com/paulhiggs/dvb-i-tools/releases)), and the advisory is then published with credit to you, unless you prefer otherwise.

## Supported versions

Fixes are made on `main` and published in the next release, and in the Docker image `ghcr.io/paulhiggs/dvb-i-tools/dvb-i-tools` (`latest` and the new version). Earlier releases are not updated: use the newest.

## Scope

In scope: the validator server (`all-in-one.ts`), the service list registry server (`csr.ts`), the Docker image, and the release archives. That includes, for example, a way to make the server retrieve a URL that its fetch policy should refuse, to write outside its log and archive folders, to run code, or to show a value from a document or request as markup in its pages.

Out of scope: a deployment run by someone else (report it to them), the content of the documents it validates, and the findings that a validation reports about them.

## Running a deployment securely

- Keep `fetch.allowPrivateAddresses` off (the default), so that a client cannot use the server to reach the addresses of its network.
- Keep traversal (`traversal.allowed`) off unless it is needed, as it lets one request make many retrievals.
- Put the server behind a reverse proxy that terminates TLS, or give it a key and certificate of its own, and turn on the spam blocker (`spamBlocker.enabled`) on a public address.
- Run the Docker image as published: as a user that is not root, with a read-only root file system and no capabilities ([docker-compose.yml](docker-compose.yml)).
