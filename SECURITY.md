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

## What to expect

dvb-i-tools validates documents that it is given or that it retrieves, and treats them, and every request, as untrusted. [ASSURANCE.md](ASSURANCE.md) gives the threat model, the trust boundaries and how the common weaknesses are countered.

**You can expect:**
- **Pages:** a value from a document or a request is never shown as markup in a page, and the pages run only the server's own scripts.
- **Retrievals:** the server retrieves only http(s) URLs, within a size limit, a timeout and the limits of a traversal. It refuses private, loopback and link-local addresses unless the deployment allows them, whether a URL gives the address, a host name resolves to it, or a redirect leads to it.
- **Files:** the server writes only to its log and archive folders, with names it makes.
- **Releases:** the archives, the image and the npm packages are built by CI from the repository, with attestations and provenance that can be verified.

**You cannot expect:**
- **Access control:** the server has no user accounts or authentication. Anyone who can reach it can use every endpoint, including `/reload`. A deployment limits that itself, for example with a reverse proxy.
- **Encryption:** without a key and certificate, or a reverse proxy, the server serves HTTP only.
- **Every internal service protected:** only private, loopback and link-local addresses are refused. A service on a public address that trusts the server's address is reached like any other (see ASSURANCE.md). Block the server's outgoing connections to services that must not be reached.
- **A security assessment:** a validation reports whether a document follows DVB-I. The signature and TLS checks report what they find; they do not make a document or a server trustworthy.

## Running a deployment securely

- Keep `fetch.allowPrivateAddresses` off (the default), so that a client cannot use the server to reach the private addresses of its network, and block its outgoing connections to services that must not be reached (see [What to expect](#what-to-expect)).
- Keep traversal (`traversal.allowed`) off unless it is needed, as it lets one request make many retrievals.
- Put the server behind a reverse proxy that terminates TLS, or give it a key and certificate of its own, and turn on the spam blocker (`spamBlocker.enabled`) on a public address.
- Run the Docker image as published: as a user that is not root, with a read-only root file system and no capabilities ([docker-compose.yml](docker-compose.yml)).
