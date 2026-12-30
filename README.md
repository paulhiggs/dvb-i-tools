# dvb-i-tools

[![OpenSSF Scorecard](https://api.scorecard.dev/projects/github.com/paulhiggs/dvb-i-tools/badge)](https://scorecard.dev/viewer/?uri=github.com/paulhiggs/dvb-i-tools)
[![OpenSSF Best Practices](https://www.bestpractices.dev/projects/18637/badge)](https://www.bestpractices.dev/projects/18637)

Validators for the documents of DVB-I, the delivery of television services over the internet: service lists, content guide (TV-Anytime) responses, playlists, service list registry responses and the XML AITs they refer to, as defined by DVB Bluebook A177 (revisions r0 to r8). A document is checked against its schema and against the rules of the specification that a schema cannot express, and each finding cites the clause it checks. The validators are used from a web page (`/check`) or by HTTP endpoints that answer in HTML or JSON, and `csr.ts` is a service list registry that answers queries.

- Install it: [On Linux, from a release](#on-linux-from-a-release), or the [Docker image](#docker)
- Use it: [Use](#use), and the examples of [EXAMPLE_USE.md](EXAMPLE_USE.md)
- Report a problem or ask for a feature: [issues](https://github.com/paulhiggs/dvb-i-tools/issues), and [CONTRIBUTING.md](CONTRIBUTING.md) to make a change
- Report a vulnerability privately: [SECURITY.md](SECURITY.md), and the security it gives in [ASSURANCE.md](ASSURANCE.md)
- How the project is run: [GOVERNANCE.md](GOVERNANCE.md), [ROADMAP.md](ROADMAP.md), [ARCHITECTURE.md](ARCHITECTURE.md) and the [code of conduct](CODE_OF_CONDUCT.md)

## csr.ts - a DVB-I CSR / SLR

### Description

This server application implements a Service List Registry as defined by the [DVB-I Service Discovery and Content Metadata specification - A177r6](https://dvb.org/wp-content/uploads/2023/07/A177r6_Service-Discovery-and-Programme-Metadata-for-DVB-I_Draft_TS-103-770-v121_February-2024.pdf) in clause 5.1.3.2.

The application works by reading in a reference/master XML document and then pruning out any provider and service offerings that do not match the specified query parameters. Per A177r2, the allowed query parameters added to the /query are

- TargetCountry
- regulatorListFlag
- Delivery
- Language
- Genre
- ProviderName
- _inlineImages_ default is "false"
- image_variant: one of the image variants of A177r8 clause 5.2.8.2.1 (table 8), such as `16x9_colour_dark`. It is accepted, and the response is the same as without it, as the registry has no images of other variants. Another value, or more than one, is answered with 400

These parameter names are case sensitive. Several values of one parameter are alternatives, an offering with no value for a parameter matches it, and a parameter that is not in the query does not filter. `TargetCountry` and `Language` are compared without regard to case (so "AUT" matches "aut"), and `Genre` (the `@href` of a `<Genre>`), `ProviderName` and the other values exactly. The same matching (`packages/common/lib/slr_query.ts`) checks a registry response against its query when it is validated (`REQ010`-`REQ012`, see [GET and POST](#get-and-post)).

### Installation

`csr.ts` is in each release of dvb-i-tools, with `all-in-one.ts`: install it as in [On Linux, from a release](#on-linux-from-a-release), then run `node csr.ts` in its folder, or as the service of that section, with `csr.ts` in place of `all-in-one.ts` (its settings in `csr.local.json`). It is also in the [Docker image](#docker). To work on it, see [From the repository](#from-the-repository-for-development).

### Logging

If a subdirectory named `./logs` exists (`files.logs` of the configuration file, in the program's folder), then enhanced HTTP server logging will be directed there (in addition to the NodeJS console) 

### Operation

1. Give it the Service List Entry Points document it answers from: `registries/slepr-main.xml` of the release is an example. A deployment keeps its own outside the release (for example `/etc/dvb-i-tools/slepr.xml`), and names it with `--CSRfile` or the setting `slr.file`
1. run it - `node csr.ts [--port 3000] [--sport 3001] [--CSRfile /etc/dvb-i-tools/slepr.xml] [--CORSmode library]`

The server reads an updated registry document again when it is asked for `/reload`, i.e. `http://localhost:3000/reload`

#### Server arguments

- `--port [-p] <port>` set the HTTP listening port (default: 3000)
- `--sport [-s] <port>` set the HTTPS listening port (default: 3001)
- `--urls [-u]` load configation from network locations (default: use local files)
- `--CSRfile [-f] <filename>` name of the registry file to use, can be an http(s) URL (default: ./registries/slepr-main.xml)
- `--CORSmode [-c] <mode>` select the type of CORS handling
  - `"library"` - default mode - use the Express CORS library
  - `"manual"` - do code based CORS header insertion (not fully implemented or tested)
  - `"none"` - dont do any CORS handling
- `--workers [-w] <number>` the number of worker threads (default: 0, one for each CPU; at most the number of CPUs)
- `--SLRmode <mode>` select the type of processing for the SLR response
  - `"default"` - default mode - according to A177 specification
  - `"italy"` - process the SLR response accirding to Italian method
- `--spam_blocker [-b]` enable the [spam blocker](#spam-blocker), which bans the hosts of network scanners (default: false)
- `--help [-h]` server and client command help

Every option, and the User-Agent, timeout, TLS files, log folder and spam blocker settings, can also be set in `csr.json` in the program's folder, or in `csr.local.json` over it (see [Configuration files](#configuration-files)).

If you want to start an HTTPS server, make sure you have `selfsigned.crt` and `selfsigned.key` files in the same directory (or set `server.tls` of the [configuration file](#configuration-files)). These can be generated (on Linux) with `sudo openssl req -x509 -nodes -days 365 -newkey rsa:2048 -keyout ./selfsigned.key -out selfsigned.crt`

## all-in-one.ts

Implements csr.ts along with service list registry, service list and content guide document validation.

### Description

Validates the syntax and semantic value space of DVB-I service list registry, service list, playlist and content guide metadata according to DVB Bluebook A177, and of the XML AIT documents (ETSI TS 102 809) that they refer to

#### Supported A177 revisions

- the original A177 [:2019 schema](http://dvb.org/wp-content/uploads/2019/11/A177_DVB-I_Nov_2019.pdf)
- the A177r1 [:2020 schema](https://dvb.org/wp-content/uploads/2019/11/A177r1_Service-Discovery-and-Programme-Metadata-for-DVB-I_July-2020.pdf) with its classification scheme updates
- the A177r2 [:2021 schema](https://dvb.org/wp-content/uploads/2020/11/A177r2_Service-Discovery-and-Programme-Metadata-for-DVB-I_ts_103-770-v120_June-2021.pdf) with its classification scheme updates
- the A177r3 [:2022 schema](https://dvb.org/wp-content/uploads/2021/06/A177r3_Service-Discovery-and-Programme-Metadata-for-DVB-I_January-2022.pdf)
- the A177r4 [:2022b schema](https://dvb.org/wp-content/uploads/2022/01/A177r4_Service-Discovery-and-Programme-Metadata-for-DVB-I_Interim-Draft_TS-103-770-v121_September-2022.pdf)
- the A177r5 [:2023 schema](https://dvb.org/wp-content/uploads/2022/09/A177r5_Service-Discovery-and-Programme-Metadata-for-DVB-I_Interim-Draft_TS-103-770-v121_July-2023.pdf)
- the A177r6 [:2024 schema](https://dvb.org/wp-content/uploads/2023/07/A177r6_Service-Discovery-and-Programme-Metadata-for-DVB-I_Draft_TS-103-770-v121_February-2024.pdf)
- the A177r7 [:2025 schema](https://dvb.org/wp-content/uploads/2024/09/A177r7_Service-Discovery-and-Programme-Metadata-for-DVB-I_Interim-Draft_TS-103-770-v131_July-2025.pdf)
- the A177r8 [:2026 schema](https://dvb.org/wp-content/uploads/2025/12/A177r8_Service-Discovery-and-Programme-Metadata-for-DVB-I_Draft_TS-103-770-v131_June-2026.pdf) ([latest details](https://dvb.org/?standard=service-discovery-and-programme-metadata-for-dvb-i))

### Installation

#### On Linux, from a release

Each release of the server has a [GitHub Release](https://github.com/paulhiggs/dvb-i-tools/releases) `v<version>` (issue #297), made once its Docker image is published. A release is made when the work merged since the previous one is worth it, not for every change, and its notes list the pull requests merged since the previous one. Its archive, `dvb-i-tools-<version>.tar.gz` (or `.zip`), has the files that the server needs, with the packages it runs (`dvb-i-common`, `dvb-i-validator` and `dvb-i-slepr`, issue #313) in `packages/`, and `dvb-i-tools.service` for systemd. It has none of the testsuite or development files, and no key, certificate or local settings. The releases of the packages themselves (`dvb-i-validator@<version>` and the others) are for applications that use the checkers as a library, from npm: they are never marked as the latest release, so the latest release is always the server's.

The steps below install the latest release in `/opt`, check it, and run it from the command line or as a systemd service. They are tested on every pull request (`tools/release/archive-test.sh` and `tools/release/service-test.sh`, on Ubuntu). They need `curl`, `tar`, and `openssl` for a self-signed certificate.

##### 1. Node.js

The server needs Node.js 26.9 or later, with npm. On Debian or Ubuntu, for example from [NodeSource](https://github.com/nodesource/distributions):

```sh
curl -fsSL https://deb.nodesource.com/setup_26.x | sudo -E bash -
sudo apt-get install -y nodejs
node --version
```

Other ways are on [nodejs.org](https://nodejs.org/en/download). The service below expects `node` at `/usr/bin/node`, which is where NodeSource puts it (see step 5 for another place).

##### 2. Download the latest release, and check it

```sh
VERSION=$(curl -fsSL https://api.github.com/repos/paulhiggs/dvb-i-tools/releases/latest | sed -n 's/.*"tag_name": *"v\([^"]*\)".*/\1/p')
echo "$VERSION"
cd /tmp
curl -fLO "https://github.com/paulhiggs/dvb-i-tools/releases/download/v$VERSION/dvb-i-tools-$VERSION.tar.gz"
curl -fLO "https://github.com/paulhiggs/dvb-i-tools/releases/download/v$VERSION/SHA256SUMS"
sha256sum --check --ignore-missing SHA256SUMS
```

With the [GitHub CLI](https://cli.github.com/), `gh release download -R paulhiggs/dvb-i-tools -p "dvb-i-tools-*.tar.gz" -p SHA256SUMS` downloads the same files, and `gh attestation verify dvb-i-tools-$VERSION.tar.gz -R paulhiggs/dvb-i-tools` shows that the archive was built from this repository by its workflow. The same provenance is attached to the release as `dvb-i-tools-<version>.intoto.jsonl`, to verify it without GitHub's attestation store (`--bundle dvb-i-tools-$VERSION.intoto.jsonl`).

##### 3. Install it

Each release is unpacked in a folder of its own, `/opt/dvb-i-tools-<version>`, with its runtime dependencies, and `/opt/dvb-i-tools` is a link to the one in use, so that an update can be undone:

```sh
sudo tar -xzf "dvb-i-tools-$VERSION.tar.gz" -C /opt
cd "/opt/dvb-i-tools-$VERSION"
sudo npm ci --omit=dev --no-audit --no-fund
sudo ln -sfn "/opt/dvb-i-tools-$VERSION" /opt/dvb-i-tools
```

`npm ci` installs the versions of `package-lock.json`, and links the packages of `packages/`. Nothing is built: the server runs the TypeScript sources of the packages, which their `exports` give under the condition `source`. `all-in-one.ts` and `csr.ts` add that condition themselves (since 1.16.1), so `node all-in-one.ts` runs them, and `node --conditions=source all-in-one.ts`, as `npm start` and the service run it, does the same. Before 1.16.1, `node` without the option stopped with `ERR_MODULE_NOT_FOUND` for `node_modules/dvb-i-common/dist/globals.js`.

##### 4. Run it from the command line

```sh
cd /opt/dvb-i-tools
node all-in-one.ts --port 3030
```

or `npm start` (the same with the default ports). It answers on `http://localhost:3030/check`. `csr.ts`, the service list registry on its own, is in the same release: `node csr.ts`. See [Command Line Arguments](#command-line-arguments) for the options, and `--help`. Ctrl-C stops it (see [Stopping](#stopping)).

Run like this, the server reads its settings, the key and certificate of HTTPS (`selfsigned.key` and `selfsigned.crt`), the request log (`logs/`) and the archive (`arch/`) in its own folder, when they exist. A deployment that runs it as a service keeps them outside the release instead, as below.

##### 5. Run it as a service

`dvb-i-tools.service` runs `/opt/dvb-i-tools/all-in-one.ts` as the system user `dvb-i-tools`, which can write only to `/var/lib/dvb-i-tools` (with its `logs/` and `arch/`, which systemd makes), with the other protections of systemd. The deployment's settings are in `/etc/dvb-i-tools/all-in-one.local.json`, linked into the release.

```sh
# the user that the server runs as
sudo useradd --system --home-dir /var/lib/dvb-i-tools --shell /usr/sbin/nologin dvb-i-tools

# a key and certificate for HTTPS: a self-signed one here, or the deployment's own (leave them out to serve only HTTP)
sudo mkdir -p /etc/dvb-i-tools/tls
sudo openssl req -x509 -nodes -days 365 -newkey rsa:2048 -subj "/CN=$(hostname)" \
  -keyout /etc/dvb-i-tools/tls/server.key -out /etc/dvb-i-tools/tls/server.crt
sudo chgrp dvb-i-tools /etc/dvb-i-tools/tls/server.key
sudo chmod 640 /etc/dvb-i-tools/tls/server.key

# the deployment's settings: only those that differ from all-in-one.json
sudo tee /etc/dvb-i-tools/all-in-one.local.json >/dev/null <<'JSON'
{
	"server": { "tls": { "key": "/etc/dvb-i-tools/tls/server.key", "certificate": "/etc/dvb-i-tools/tls/server.crt" } },
	"files": { "logs": "/var/lib/dvb-i-tools/logs", "archive": "/var/lib/dvb-i-tools/arch" }
}
JSON
sudo ln -sfn /etc/dvb-i-tools/all-in-one.local.json /opt/dvb-i-tools/all-in-one.local.json

# the service
sudo cp /opt/dvb-i-tools/dvb-i-tools.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now dvb-i-tools
systemctl status dvb-i-tools
```

It answers on `https://<host>:3031/check`, and `http://<host>:3030` redirects to it (without a key and certificate, it serves HTTP on 3030 only). `journalctl -u dvb-i-tools -f` shows its output, and `/var/lib/dvb-i-tools/logs/access.log` its requests. `sudo systemctl stop dvb-i-tools` stops it gracefully, and systemd restarts it if it fails. Other settings (such as `server.motd`, `traversal` or `markets`, see [Configuration files](#configuration-files)) go in the same local file, followed by `sudo systemctl restart dvb-i-tools`.

The unit file is kept as it is released. Changes go in a drop-in, `sudo systemctl edit dvb-i-tools`, such as another place of `node` (`command -v node`), command line options, or `csr.ts` instead of `all-in-one.ts` (with its settings in `csr.local.json`):

```ini
[Service]
ExecStart=
ExecStart=/usr/local/bin/node --conditions=source /opt/dvb-i-tools/all-in-one.ts --workers 4
```

Behind a reverse proxy that terminates TLS, leave the key and certificate out, so that the server serves only HTTP on 3030.

##### Updating

A new release is installed beside the one in use, with the same local settings, and the link is moved to it:

```sh
VERSION=<the new version>
cd /tmp   # download and check it as in step 2
sudo tar -xzf "dvb-i-tools-$VERSION.tar.gz" -C /opt
cd "/opt/dvb-i-tools-$VERSION" && sudo npm ci --omit=dev --no-audit --no-fund
sudo ln -sfn /etc/dvb-i-tools/all-in-one.local.json "/opt/dvb-i-tools-$VERSION/all-in-one.local.json"
sudo ln -sfn "/opt/dvb-i-tools-$VERSION" /opt/dvb-i-tools
sudo cp /opt/dvb-i-tools/dvb-i-tools.service /etc/systemd/system/ && sudo systemctl daemon-reload   # in case it changed
sudo systemctl restart dvb-i-tools
```

To go back, link `/opt/dvb-i-tools` to the previous folder and restart. Once the new release works, the folder of the old one can be removed. The logs and the archive in `/var/lib/dvb-i-tools` are kept.

Occasionally, the language-subtag-registry file can be updated from https://www.iana.org/assignments/language-subtag-registry/language-subtag-registry

##### Uninstalling

Stop and remove the service, then the releases:

```sh
sudo systemctl disable --now dvb-i-tools
sudo rm -rf /etc/systemd/system/dvb-i-tools.service /etc/systemd/system/dvb-i-tools.service.d
sudo systemctl daemon-reload
sudo rm -rf /opt/dvb-i-tools /opt/dvb-i-tools-*
```

The commands above keep the deployment's settings, key and certificate (`/etc/dvb-i-tools`), and its logs and archive (`/var/lib/dvb-i-tools`). Remove those too, and the user, only when they are no longer wanted:

```sh
sudo rm -rf /etc/dvb-i-tools /var/lib/dvb-i-tools
sudo userdel dvb-i-tools
```

Run from the command line only (step 4), it has nothing outside its folder: remove the folder. Node.js, if it was installed for dvb-i-tools only, is removed as it was installed.

#### From the repository (for development)

To work on dvb-i-tools, or to run a commit that is not released yet:

1. Clone this repository, with its testsuite: `git clone --recurse-submodules https://github.com/paulhiggs/dvb-i-tools.git`
1. Install the dependencies, development ones included: `npm install`
1. Run it: `npm start`, or `node all-in-one.ts [--urls] [--port 3030] [--sport 3031]`

The validator, the service list registry and the modules they share are packages in `packages/` (`dvb-i-validator`, `dvb-i-slepr` and `dvb-i-common`, npm workspaces, issue #313), which `npm install` links. They are run from their TypeScript sources with the condition `source`, which `all-in-one.ts` and `csr.ts` add themselves (`lib/source_condition.ts`), and the scripts of `package.json`, the tests and the Docker image give with `--conditions=source`. They are built for publishing with `npm run build` (each package's `dist/`), which running dvb-i-tools does not need, and `npm run test-packages` packs them, installs them in an empty project and uses them as an application would.

If you want to start an HTTPS server, make sure you have `selfsigned.crt` and `selfsigned.key` files in the same directory (or set `server.tls` of the [configuration file](#configuration-files)). These can be generated (on Linux) with `openssl req -x509 -nodes -days 365 -newkey rsa:2048 -keyout ./selfsigned.key -out selfsigned.crt`

#### Docker

A published image (issue #297), for `linux/amd64` and `linux/arm64`:

```sh
docker run -d --name dvb-i-tools -p 3030:3030 -p 3031:3031 -v dvb-i-tools-data:/data \
  --read-only --tmpfs /tmp --cap-drop ALL --security-opt no-new-privileges \
  ghcr.io/paulhiggs/dvb-i-tools/dvb-i-tools:<version>
```

`<version>` is a release (such as `1.13.108`), its major and minor version (such as `1.13`, the newest release of those), or `latest`, the newest release. Images are only published with a release. Each is also tagged `sha-<commit>` and `main` (the newest image), and one published with a release of only the npm packages, between releases of the server, has just these two tags. Each image is published once the image of each platform has passed `docker/smoke-test.sh` and a vulnerability scan (Trivy: no critical or high vulnerability that has a fix), and the Dockerfile has passed hadolint. The published image is scanned again every week. Its vulnerabilities that have a fix are in the repository's code scanning (those with no fix, in packages of the base image that the server does not use, are left out).

Each published image has build provenance and an SBOM, and a GitHub artifact attestation, which shows that it was built from this repository by its workflow:

```sh
gh attestation verify oci://ghcr.io/paulhiggs/dvb-i-tools/dvb-i-tools:<version> -R paulhiggs/dvb-i-tools
docker buildx imagetools inspect ghcr.io/paulhiggs/dvb-i-tools/dvb-i-tools:<version> --format '{{ json .SBOM }}'
```

[docker-compose.yml](docker-compose.yml) runs the published image with the same settings as the command above (`docker compose up -d`), and has the mounts below as comments. To build the image yourself, clone this repository, and replace its `image:` with `build: .`.

The image:
- installs only the runtime dependencies (`npm ci --omit=dev`, `NODE_ENV=production`) on `node:26-slim`, then removes npm, which the server does not run, and copies only the files that the server needs ([.dockerignore](.dockerignore))
- runs as the user `node` (uid 1000), not root, and can run with a read-only root file system
- keeps the data of a container in the volume `/data`: the request log (`/data/logs`), the archive (`/data/arch`) and the key and certificate of the HTTPS server (`/data/tls/selfsigned.key` and `selfsigned.crt`). A folder bind-mounted as `/data` must be writable by uid 1000
- has no key or certificate of its own. Give the container one by mounting the two files read-only in `/data/tls`. Without them, the container makes a self-signed certificate (for `localhost`) when it starts, and makes it again when it expires within 7 days. With `-e SELF_SIGNED_TLS=false` it makes none, and serves only HTTP on 3030, for a reverse proxy that terminates TLS
- reads a deployment's own settings from `all-in-one.local.json`, mounted read-only as `/usr/src/app/all-in-one.local.json` (see [Configuration files](#configuration-files))
- has a `HEALTHCHECK` that asks `/healthz` over HTTPS on 3031 when the server has a key and certificate, and over HTTP on 3030 otherwise. It assumes the image's ports
- runs `csr.ts` instead with `docker run --no-healthcheck -p 3000:3000 -p 3001:3001 … ghcr.io/paulhiggs/dvb-i-tools/dvb-i-tools:<version> node csr.ts`: the HEALTHCHECK asks the ports of `all-in-one.ts`, so it is turned off

##### Deploying the image

- **Settings:** mount a deployment's own `all-in-one.local.json` read-only as `/usr/src/app/all-in-one.local.json`. It only needs the settings that differ from [all-in-one.json](all-in-one.json) (see [Configuration files](#configuration-files)), for example:

  ```json
  {
  	"server": { "motd": "<p>The validator of Example TV</p>" },
  	"traversal": { "allowed": true },
  	"markets": { "allowed": ["DE"], "default": "DE" }
  }
  ```
- **Command line options** follow the image: `docker run … ghcr.io/paulhiggs/dvb-i-tools/dvb-i-tools:<version> node all-in-one.ts --workers 4`. In Compose, they are its `command:`.
- **The service list registry** answered by `/query` is `registries/slepr-main.xml` of the image. A deployment with its own mounts its file read-only as `/usr/src/app/registries/slepr-main.xml`, or mounts it elsewhere and sets `slr.file`. `/reload` reads it again.
- **Behind a reverse proxy** that terminates TLS, run with `-e SELF_SIGNED_TLS=false` and publish only 3030. The server takes the client's address from the first proxy (`X-Forwarded-For`), for the request log and the spam blocker.
- **Updating:** a version tag (such as `1.13.108`) is only given to a release, and never changes, so a deployment stays on it until it chooses another. `1.13` moves to the newest 1.13 release, and `latest` to the newest of all. `main` is the image of the newest release of the server or of the npm packages. Pull the new image, then recreate the container (`docker compose pull && docker compose up -d`). The data in `/data` is kept.
- **Removing:** `docker rm -f dvb-i-tools` (or `docker compose down`) removes the container, and `docker image rm ghcr.io/paulhiggs/dvb-i-tools/dvb-i-tools:<version>` the image. The volume, with the logs, the archive and the certificate, is kept until `docker volume rm dvb-i-tools-data`.
- **Old images:** every release is kept. `sha-<commit>` tags, and images left without a tag (such as an earlier `main`), are deleted after 30 days (`cleanup-images.yml`), so use a version tag, not a `sha-` tag, to stay on an image.

#### Stopping

On `SIGTERM` (for example `docker stop`) or `SIGINT` (Ctrl-C), the server shuts down gracefully:
- `/healthz` reports `stopping`
- it stops accepting connections
- the validations in progress are stopped, and their requests are answered with the results so far
- it exits when the connections have closed, or after 8 seconds (less than the 10 seconds `docker stop` waits)

With `--workers`, the primary passes the signal on to the workers and does not restart them. A second signal stops the process at once.

### Command Line Arguments

- `--urls [-u]` forces the classification scheme, country and language values, and the CMCD custom keys registered by the SVTA, to be read from the internet. Default is to load values from local files. The files of this repository are read at a release tag, not from `main`: those of each package at the tag of its version (`dvb-i-validator@<version>`), and the registry document at the server's (`v<version>` in `package.json`), so a version reads the files it was released with; a file added since the last release is only read once it is released.
- `--port [-p] <port>` set the HTTP listening port (default: 3030)
- `--sport [-s] <port>` set the HTTPS listening port (default: 3031)
- `--nocsr` flag to disable SLR operation (default: false)
- `--nocg` flag to disable Content Guide validation (default: false)
- `--nosl` flag to disable Service List validation (default: false)
- `--nopl` flag to disable Playlist validation (default: false)
- `--noslr` flag to disable Service List Registry validation (default: false)
- `--noait` flag to disable XML AIT validation (default: false)
- `--noimage` flag to disable the validation of single images, `/validate_image` (default: false)
- `--CORSmode [-c] <mode>` select the type of CORS handling
  - `"library"` - default mode - use the Express CORS library
  - `"manual"` - do code based CORS header insertion (not fully implemented or tested)
  - `"none"` - dont do any CORS handling
- `--CSRfile [-f] <filename>` file to use for SLR responses (default: `./registries/slepr-main.xml`)
- `--SLRmode <mode>` select the type of processing for the SLR response
  - `"default"` - default mode - according to A177 specification
- `--allow_traversal [-t]` flag to allow document-to-document traversal <span style="color:red">(experimental, takes much time)</span>	
- `--fetch_concurrency <number>` maximum number of documents retrieved at the same time (default: 16). It is shared by all the validations the server runs at once. During traversal, referenced documents are downloaded ahead while earlier ones are validated; results are still reported in the order the documents are referenced. Use `1` to make one request at a time.
- `--fetch_per_host <number>` maximum number of documents retrieved at the same time from any one host (default: 8), within `--fetch_concurrency`. On the BMT Germany testbed, 8 was 39% faster than 4 without slowing its servers, while 16 slowed them (issue #156). This stops a single server, such as an image server referenced by every programme, being sent more requests at once than it can answer within the timeout.
- `--allow_private_fetch <true|false>` allow documents to be retrieved from `localhost` and private network addresses (default: false, issue #276). Set it to `true` only for a deployment that validates documents on its own network, or a developer's copy (`"fetch": { "allowPrivateAddresses": true }` in `all-in-one.local.json`): otherwise a client could use the server to reach the addresses of its network. A URL whose host is written as a private address or `localhost` is refused at once. A host name is refused when it is connected to, if any of the addresses it resolves to is private, and each redirect is checked in the same way (issue #364). A service on a public address that trusts the server's address is still reached: block the server's outgoing connections to services that must not be reached.
- `--workers [-w] <number>` the number of cluster workers (default: 0, a single process)
- `--spam_blocker [-b]` enable the [spam blocker](#spam-blocker), which bans the hosts of network scanners (default: false)
- `--help [-h]` server and client command help

Documents retrieved for validation (by URL or by traversal) must use `http:` or `https:`, are limited to 10 MB and a 3 second timeout. A single validation traverses at most 10 levels deep. These limits, and the others that have no option, are settings of the [configuration file](#configuration-files).

### Configuration files

Each server has two configuration files in the program's folder (the folder of `all-in-one.ts` and `csr.ts`): the repository's, **`all-in-one.json`** for `all-in-one.ts` and **`csr.json`** for `csr.ts`, and a deployment's own, **`all-in-one.local.json`** and **`csr.local.json`** (issue #190). They set every command line option, and the settings that have no option, such as the User-Agent, the timeouts and the size limits. The copies in the repository have the values coded in the validator, so a server started without changing them behaves as it did before the files existed.

A server's options come from, in this order, each one over the ones before:
1. the values coded in the validator
2. the repository's file (`all-in-one.json` or `csr.json`), when it exists
3. the deployment's local file (`all-in-one.local.json` or `csr.local.json`), when it exists. It only needs the settings that differ.
4. the options given on the command line

A relative file or folder name in a configuration file (such as `slr.file` or `server.tls.key`) is relative to the folder of that configuration file. Each file read is shown at start-up (`reading configuration from …`).

The **Application** table of `/stats` gives the version of the server, then those of the packages it runs (`dvb-i-common`, `dvb-i-validator`, `dvb-i-slepr`) and of each npm package that they use at run time, as installed. The running configuration is shown in the **Configuration** table of `/stats`: each setting, by its name in the file, with the value in effect (from the coded values, both files and the command line together), and the configuration files that were read. `/stats` is public, so some values are not shown: the User-Agent, the names of files and folders, the spam blocker's endpoints, and the Message Of The Day (which every page shows) are shown only as `(default)`, when they have the value coded in the validator, or `(set)`.

A file is checked when the server starts. A file that cannot be read or is not JSON, an unknown setting (including a setting of the other server's file), and a value of the wrong type or out of range are all reported together, and the server does not start.

A setting that should not be in the repository, such as a User-Agent given to a deployment by the operator of a service list, goes in the local file, which git ignores (`*.local.json`), so updating the checkout does not change it. There is no other configuration file: a deployment that wants to try other settings changes its local file.

For example, a deployment's `all-in-one.local.json`:

```json
{
	"server": { "motd": "<p>This validator is updated on Mondays.</p>" },
	"fetch": { "userAgent": "Example validator/1.0 (operations@example.com)", "dvbiUserAgent": { "revision": "none" } },
	"traversal": { "allowed": true, "maxDocuments": 500 },
	"spamBlocker": { "enabled": true, "banDays": 14 }
}
```

**The default market** is `markets.default`, for a deployment for one market, e.g. `"markets": { "default": "DE" }` in its `all-in-one.local.json` (issue #209). It is set in the configuration files only; there is no command line option. The id can be in any case, and `""` (the default) and `"none"` are no market. A market that is not defined stops the start-up. See [Markets](#markets) for how a request uses it.

**The markets offered** are `markets.allowed` (issue #213): a list of the ids of the markets this validator offers, in any case, e.g. `"markets": { "allowed": ["IT"] }`, or `""` (or `[]`) for none, so that only A177 itself is validated. Without it, every market of `markets.json` is offered. `all-in-one.json` lists every market of `markets.json` (`["DE", "IT", "NZ"]`), and a new market is added to it: a deployment hides a market by setting `markets.allowed` in its `all-in-one.local.json`. It is set in the configuration files only; there is no command line option. A market that is not defined, or a `markets.default` that is not offered, stops the start-up. A market that is not offered is not on the /check form or the `/markets` page, and a request for it is answered with `400`. `"none"` is always offered.

**The Message Of The Day** is `server.motd`: the HTML shown at the top of each page, or none when it is empty (the default). It is set in the configuration files only; there is no command line option, and the validator no longer reads `motd.html`. The content security policy of the pages refuses inline scripts, `<style>` elements and `style` attributes, so the message can only use plain markup and the validator's own classes.

The settings (the default of a file or folder is in the program's folder):

| Setting | Command line | Default | all-in-one.json | csr.json | Meaning |
|---|---|---|---|---|---|
| `server.httpPort` | `--port` | `3030` (csr.ts: `3000`) | yes | yes | the HTTP port to listen on |
| `server.httpsPort` | `--sport` | `3031` (csr.ts: `3001`) | yes | yes | the HTTPS port to listen on, when the key and certificate exist |
| `server.tls.key` |  | `"selfsigned.key"` | yes | yes | the private key of the HTTPS server |
| `server.tls.certificate` |  | `"selfsigned.crt"` | yes | yes | the certificate of the HTTPS server |
| `server.workers` | `--workers` | `0` | yes | yes | the number of cluster workers, or 0 for a single process |
| `server.corsMode` | `--CORSmode` | `"library"` | yes | yes | the CORS handling (`manual`, `library`, `none`) |
| `server.shutdownGraceMs` |  | `8000` | yes | yes | how long a shutdown waits for the requests in progress (ms) |
| `fetch.userAgent` |  | `"DVB-I validator"` | yes | yes | the plain [User-Agent](#user-agent), followed by the Node.js version: of the requests for reference data, and of a validation with the revision `"none"` |
| `fetch.timeoutMs` |  | `3000` | yes | yes | the timeout of a retrieval (ms) |
| `slr.file` | `--CSRfile` | `"registries/slepr-main.xml"` | yes | yes | the master SLEPR document |
| `slr.mode` | `--SLRmode` | `"default"` | yes | yes | the processing of the SLR response (`default`, `italy`) |
| `referenceData.useURLs` | `--urls` | `false` | yes | yes | load the reference data from the network |
| `files.logs` |  | `"logs"` | yes | yes | the folder of the request log, used when it exists |
| `spamBlocker.enabled` | `--spam_blocker` | `false` | yes | yes | enable the [spam blocker](#spam-blocker) |
| `spamBlocker.endpoints` |  | the coded probe list (not in the files) | yes | yes | the paths that ban the host that asks for one, each a path or a prefix ending with `*` (issue #198) |
| `spamBlocker.additionalEndpoints` |  | `[]` | yes | yes | paths added to `spamBlocker.endpoints`, in the same form |
| `spamBlocker.banDays` |  | `7` | yes | yes | how many days a host that asked for one of the paths is banned for |
| `server.motd` |  | `""` | yes |  | the HTML of the Message Of The Day, shown at the top of each page (none when empty) |
| `server.maxDocumentBytes` |  | `10485760` | yes |  | the largest document that can be sent to be validated |
| `features.sl` | `--nosl` (the opposite) | `true` | yes |  | offer Service List validation |
| `features.pl` | `--nopl` (the opposite) | `true` | yes |  | offer Playlist validation |
| `features.cg` | `--nocg` (the opposite) | `true` | yes |  | offer Content Guide validation |
| `features.slr` | `--noslr` (the opposite) | `true` | yes |  | offer Service List Registry validation |
| `features.ait` | `--noait` (the opposite) | `true` | yes |  | offer XML AIT validation |
| `features.image` | `--noimage` (the opposite) | `true` | yes |  | offer the validation of single images |
| `features.csr` | `--nocsr` (the opposite) | `true` | yes |  | offer the SLR function (/query) |
| `fetch.dvbiUserAgent.revision` |  | `""` | yes |  | the A177 revision in the [User-Agent](#user-agent) of a validation (`"r0"` to `"r8"`), when neither the request nor its market gives one, `"none"` for the plain User-Agent, or `""` for the latest (issue #208) |
| `fetch.dvbiUserAgent.vendorName` |  | `"PaulHiggs"` | yes |  | the vendor name in it |
| `fetch.dvbiUserAgent.modelName` |  | `"DVB-I-Validator"` | yes |  | the model name in it |
| `fetch.dvbiUserAgent.familyName` |  | `"DVB-I Tools"` | yes |  | the family name in it |
| `fetch.dvbiUserAgent.hardwareVersion` |  | the CPU architecture and operating system, e.g. `"x64 Linux"` | yes |  | the hardware version in it. The repository's file does not give it, as it depends on the server |
| `fetch.imageTimeoutMs` |  | `10000` | yes |  | the timeout of the retrieval of an image (ms): images can be large, and do not hold up the traversal (issue #192) |
| `fetch.maxResponseBytes` |  | `10485760` | yes |  | the largest response that is retrieved |
| `fetch.concurrency` | `--fetch_concurrency` | `16` | yes |  | the most documents retrieved at the same time |
| `fetch.perHost` | `--fetch_per_host` | `8` | yes |  | the most documents retrieved at the same time from one host |
| `fetch.allowPrivateAddresses` | `--allow_private_fetch` | `false` | yes |  | allow retrievals from localhost and private network addresses |
| `traversal.allowed` | `--allow_traversal` | `false` | yes |  | allow validations to traverse into referenced documents |
| `traversal.maxDocuments` |  | `100` | yes |  | the most documents a validation traverses, unless it sets its own limit: a positive whole number, or `"unlimited"` (issue #194) |
| `traversal.maxDepth` |  | `10` | yes |  | the deepest level a validation traverses into: a positive whole number, never `"unlimited"`, as a traversal goes at most about 6 levels deep (a registry response, a service list, a Box Set Categories, Lists and Contents, a programme and its XML AIT) |
| `markets.allowed` |  | not set (every market) | yes (`["DE", "IT", "NZ"]`) |  | the [markets](#markets) this validator offers: a list of their ids, or `""` (or `[]`) for none, A177 itself (issue #213) |
| `markets.default` |  | `""` | yes |  | the [market](#markets) of a validation whose request names none: the id of a market, or `""` or `"none"` for no market, A177 itself (issue #209) |
| `files.archive` |  | `"arch"` | yes |  | the folder the documents validated are archived in, used when it exists |

`server.workers` of `csr.json` is 0 for one worker for each CPU (the most is the number of CPUs).

`spamBlocker.protocol` and `spamBlocker.redirections` were removed in issue #198: a file that still has them is refused at start-up, with a message that says so.

### Spam blocker

Network scanners crawl the Internet for vulnerable systems, asking each host for paths such as `/wp-login.php`, `/.env` or `/api/route`. The ones seen on the deployments come back about once a day, and try several paths on each visit. With `spamBlocker.enabled` (or `--spam_blocker`), both servers ban a host that asks for one of the `spamBlocker.endpoints` (issue #198):
- **On its first probe.** The connection is closed without a response, and so is every connection from that host, for any path, while it is banned. To a scanner the server looks like a host that does not answer.
- **For `spamBlocker.banDays`** (7 by default), so that the scanner's next visit is refused too.
- **The paths:** each endpoint is a path (`/api`), or a prefix when it ends with `*` (`/wp-*` blocks `/wp-login.php` and `/wp-admin/`). They are compared without case. The default is a list of the paths most probed, coded in the validator (`DEFAULT_SPAM_ENDPOINTS` in `lib/spam_disruptions.ts`, not copied in the repository's files), including `/api`, `/api/*`, `/app`, `/app/*` and `/_next/*`. A deployment adds its own paths to the list with `spamBlocker.additionalEndpoints`, e.g. `"additionalEndpoints": ["/here", "/there*"]` in its local file. Setting `spamBlocker.endpoints` replaces the coded list, so `"endpoints": []` with `additionalEndpoints` uses only the additional paths. An endpoint that matches a path of the validator (`/check`, `/validate_sl`, `/query`, `/stats`, `/robots.txt`, `/ui/…`), or one that legitimate clients ask for (`/sitemap.xml`, `/apple-touch-icon.png`, `/.well-known/…`), is refused at start-up.
- **The host** is the client's address, `req.ip`: behind a reverse proxy it is the client the proxy gives in `X-Forwarded-For` (the first proxy is trusted). A server that is not behind a proxy should not accept `X-Forwarded-For` from clients, as it would let a scanner choose the address it is banned under. The server's own addresses (`127.x.x.x`, `::1`) are never banned.
- **The bans are kept** in `spam-bans.json` in the log folder (`files.logs`), when it exists, so that they are shared by the workers (`--workers`) and kept across a restart. Without the folder, each process keeps its own bans until it stops.
- The blocker is the first thing a request meets, so a blocked or refused request is not in the request log (`access.log`).
- **`/stats`** shows the blocked and refused requests of the process that answers, the hosts banned now, and the paths most probed.

Each blocked request and each refused one is written, one line each, to `spam-blocker.log` in the log folder (and to the console):

```
2026-12-04T10:15:00.000Z spam-blocker BLOCKED host=192.0.2.7 path=/wp-login.php
2026-12-04T10:15:01.000Z spam-blocker REFUSED host=192.0.2.7 path=/.env
```

A deployment can also ban the hosts at its firewall, which stops them before they reach the server, with [fail2ban](https://github.com/fail2ban/fail2ban). The filter, `/etc/fail2ban/filter.d/dvb-i-spam.conf`:

```ini
[Definition]
failregex = spam-blocker (?:BLOCKED|REFUSED) host=<HOST> path=
datepattern = {^LN-BEG}ISO8601
```

and the jail, in `/etc/fail2ban/jail.local` (with the log folder of the deployment):

```ini
[dvb-i-spam]
enabled  = true
filter   = dvb-i-spam
logpath  = /root/dvb-i-tools/logs/spam-blocker.log
port     = http,https
maxretry = 1
findtime = 1d
bantime  = 7d
```

`spam-blocker.log` is not rotated by the validator: rotate it with `logrotate` (`copytruncate`) when it grows.

### Document with findings marked

The HTML results end with the document that was validated, with each finding below its line. Long lines are wrapped, and the line numbers stay those of the document. Clear **Wrap long lines** to show each line on one row: the document then scrolls in its own box, so its horizontal scrollbar is always within reach.

### Traversal

When **Traverse referenced documents** is selected on the `/check` form, **Maximum documents** sets the most documents the validation traverses: a positive whole number (default 100, or `traversal.maxDocuments` of the configuration file), or `unlimited`. Unlimited can make a traversal of a large service list take hours. **Maximum depth** sets how many levels deep the validation traverses: a positive whole number, up to the server's limit of 10 (`traversal.maxDepth`: a larger value is lowered to it). Traversal is only available when the server is started with `--allow_traversal`.

Each URL is validated only once during a validation. When the same URL is referenced again, it is not retrieved or reported again: the "references" column of the traversed documents table shows how many times it was referenced.

While a validation with traversal runs, the `/check` page shows its progress:
- the results of the document itself, as soon as its own rules have been checked
- the traversed documents, added to a table in the order they are referenced as each is validated
- counts that are updated every second: documents validated, waiting and skipped, the time taken, and the retrievals made

When the validation finishes, the full results replace the progress. Findings that need retrievals for the document itself (images, signature policies, traversal limits), and the document with its findings marked, appear only in the full results. The progress view needs scripting. Without it, the results are shown when the validation finishes, as before.

If the browser leaves the page, or the connection is lost, before the results are sent, the validation stops. Retrievals already in progress are completed, but nothing more is retrieved or validated.

For clients other than the form: a `POST` to `/check` with `Accept: application/x-ndjson` returns the progress as one JSON object per line:
- `{"event":"root","html":…,"market":{"id":…,"name":…}}`: the document's own results, and the market of the validation, if any
- `{"event":"progress","counts":{…},"documents":[…]}`: every second, the counts so far and the traversed documents that have started or finished since the last event

These are followed by the line `{"event":"results"}` and then the HTML of the results.

A referenced document that is not traversed is reported with a warning:
- `TRAV001` the URL has already been validated during this validation (repeats are normally counted in the "references" column instead)
- `TRAV002` the maximum traversal depth has been reached
- `TRAV003` the maximum number of traversed documents has been reached
- `TRAV000` the traversal was requested outside a validation (an internal error)

### Content digests

An `@integrity` attribute gives content digests of a referenced resource (A177r8 clause 7.5), in the syntax of the `Content-Digest` header of IETF RFC 9530: the name of the algorithm (`sha-1`, `sha-256` or `sm3`) and the digest in base64, such as `sha-256=:eI+riHAwp71mjGLr/RqEtYKVvli4+L/muwSoZjW65oY=:`. Several are separated by commas, and each is compared with the resource. The digest of an inline (`data:`) image is that of its data, without the header.

Each code follows the code of the reference, such as `SL040-10-6` for a service list logo:
- `a` (warning) the algorithm is not one of these, so the digest is not compared
- `b` the value is not a digest of the algorithm in base64
- `c`, `d`, `g` the `sha-1`, `sha-256` or `sm3` digest does not match the resource
- `f` (warning) the digest is in the form that the validator used before issue #285 (`sha1` or `sha256`, or a hexadecimal value). It is compared, and the message gives the form to use
- `h` (warning) a digest of an inline image gives no protection
- `i`, `u` (information) an inline or a retrieved resource could not be read, so its digests are not compared

### Image checks

Unless **Image checking** is **No** (see below), every validation made through the server retrieves the images referenced in `<RelatedMaterial><MediaLocator><MediaUri>` (service list, service, content guide source and service banner logos, and promotional still images) and checks them against A177r8 clause 5.2.8. Inline (`data:`) images are decoded and checked in the same way, without any retrieval. Each image URL is retrieved and reported only once per validation, including traversed documents, so a logo shared by many services is checked once. The content digest check (`@integrity`) uses the same retrieval. Images do not count towards the maximum number of documents to traverse, but they share the `--fetch_concurrency` and `--fetch_per_host` limits. A referenced resource is retrieved as soon as the rule that refers to it is checked, so retrievals proceed while the rest of the document is validated.

**Image checking** on the form chooses how images are checked:
- **No**: no image is checked, neither a retrieved nor an inline (`data:`) image. Their URLs and `@contentType` are still checked, and so is a content digest (`@integrity`): a referenced image with a digest is still retrieved to compare it, but the image itself is not checked.
- **Yes** (the default): each image is retrieved once and checked as below.
- **Yes and scaled**: each image is also requested at half its width with `?w=<width>` to check that the server scales it (A177r8 clause 5.2.8.2.2). This doubles the image requests.
- **Yes with colour checks**, and **Yes with scaling and colour checks**: as **Yes** and **Yes and scaled**, and each image, retrieved or inline, is also decoded (with [sharp](https://sharp.pixelplumbing.com/), issue #179): an image whose pixels cannot be decoded is `IMG016`, and an image checked against an image variant has its transparency and colours checked (see [Image variants](#image-variants)). The image is reduced to at most 256 pixels a side for the measures, which adds no noticeable time: on the BMT Germany testbed (500 documents, 254 images), 73.9 s and 11.2 s of CPU with the colour checks, against 82.4 s and 11.4 s without.

For the `/validate_*` endpoints, add `images=no`, `images=yes`, `images=scaled`, `images=colour` or `images=scaled-colour` to the query of the request, for a `GET` or a `POST` (see [GET and POST](#get-and-post)). Without it, images are checked (`yes`).

Referenced resources that are not images (applications, program URLs...) have their signature policy (`@verificationPolicy`) and content digest (`@integrity`) checked, with the same single retrieval.

- `IMG001` the image could not be retrieved (a network error or a refused URL)
- `IMG014` (warning) the image did not arrive within `fetch.imageTimeoutMs` (10 s by default). It may be very slow rather than missing (issue #192)
- `IMG015` (information) the image arrived, but took longer than `fetch.timeoutMs` (3 s by default), the time a document may take: a client would show it late
- `IMG016` the pixels of the image cannot be decoded (with the colour checks: the image data, not only its header, is not a readable image)
- `IMG002` the image request did not return a `2xx` status
- `IMG003` (warning) the response `Content-Type` is not the signalled `@contentType`
- `IMG004` the resource is not a readable image, or has no pixels
- `IMG005` the image format is not the one signalled in `@contentType`
- `IMG006` the image is in a format that is not permitted (GIF, BMP or SVG)
- `IMG007` the pixel aspect ratio is not 1:1
- `IMG008` (warning) the image does not have 8 bits per colour component
- `IMG009` (warning) the image uses a CMYK colour space, not sRGB
- `IMG010` the scaled image is not the requested width
- `IMG011` (warning) the scaled image could not be retrieved, or the server answered `400 Bad Request` (an unsupported width)
- `IMG012` the scaled image does not keep the aspect ratio of the original (it is cropped or stretched)
- `IMG013` the scaled image is not a readable image, or is in a different format from the original

An image can also be validated on its own, see [Image validation endpoints](#image-validation-endpoints), which has the codes `IMG017`, `IMG022` and `IMG023`.

#### Image details

The results can include the details of each image that was checked, whether or not there is a finding about it (issue #203): the response, and the format, dimensions, aspect ratio and file size of the image.
- The **JSON** results always have them, as `images`, when images are checked.
- The **HTML** results have them in an **Images** table when **Include image details** is selected on the form, or with `image_details=true` for the `/validate_*` endpoints.

Each image URL is there once, at its first reference, including the images of traversed documents. Only these details are kept, not the content of an image. Each entry of `images` has:
- `url`, or `inline`: true for an inline (`data:`) image, or `file`: the name of an uploaded image
- `line`, the line of the element that refers to the image, in the listing of the HTML results, and `document`, the URL of the document that refers to it, when that is a traversed document
- `response`: `status`, `statusText`, `contentType`, `finalUrl` (after any redirects), `expires`, `cacheControl` and `elapsedMs`, or `error` (and `timedOut`) when there was no response
- `image`: `format`, `width`, `height`, `aspectRatio` (width divided by height), `shape` (`16:9`, `1:1`, `4:3` or `2:3`, when it is within 1% of one), `size` (bytes), `bitsPerComponent`, `pixelAspect`, `transparency`, `cmyk`, and `problem` when it cannot be read. A property that the format or the image does not give is left out
- `pixels`, with the colour checks: `transparentShare`, `whiteShare`, `luminance`, `contrastWithBlack` and `contrastWithWhite`
- `scaled`, with the scaling check: the `requestedWidth`, and the `url`, `response` and `image` of the scaled image

### Image variants

A DVB-I client can ask for the images of one **variant** (shape and colour scheme) by adding `image_variant=<variant>` to its request for a service list registry response, a service list or a content guide response (A177r8 clause 5.2.8.2.1, issue #153). The server then gives the image URLs of that variant in the response. The parameter is for the request for the document, not for the image: only `?w=` is added to an image URL (see [Image checks](#image-checks)).

To validate a document with a variant, give its URL with the `image_variant`, as a client requests it: the URL on the /check form, or the `url=` of a `GET` to `/validate_sl`, `/validate_cg` or `/validate_slr` (and their `_json` endpoints). For example `/validate_sl?url=https%3A%2F%2Fexample.com%2Fsl.xml%3Fimage_variant%3D16x9_colour_dark`. A document sent in the body of a `POST`, or uploaded as a file, has no URL, so it has no variant.

The value must be one of table 8: `16x9_colour`, `square_colour`, `4x3_colour`, `2x3_colour`, `16x9_white`, `square_white`, `2x3_white`, `16x9_colour_light`, `square_colour_light`, `2x3_colour_light`, `16x9_colour_dark`, `square_colour_dark` and `2x3_colour_dark` (in lower case). A URL with another value is refused with `400` (or an error on the form), and the document is not requested. The variant only applies to service lists, registry responses and content guides: the URL of a playlist or an XML AIT is requested as it is.

The variant is added to every request that the validation makes when it traverses: the service lists of a registry response, the now/next and timestamp filtered schedules, box set categories, programme information, more episodes, box set lists and box set contents, and the next pages of paginated responses whose links do not have it. It is added at the end of the query. Images, XML AITs and other referenced resources are requested as they are.

With the images checked (**Image checking** Yes, `images=yes|scaled`), each image in the documents of the validation is also checked against the variant, from its header:
- its shape: its width and height have the aspect ratio of the variant (16:9, 1:1, 4:3 or 2:3), within 1%
- for a variant "on transparent" (`*_white`, `*_colour_light`, `*_colour_dark`): the image can have transparent pixels (a PNG with an alpha channel or a `tRNS` transparent colour, or a WebP image with alpha). A JPEG image has no transparency

The colours (white, light or dark) are not checked, as the pixels are not decoded. A177 lets a server give an image of another format when an item has none of the variant ("the endpoint may substitute an alternative format at its discretion"), so these are warnings.

The variant is named in the results: in the heading of the HTML results ("with image variant 16x9_colour_dark"), as `imageVariant` in the JSON results, and in the archived marked-up document.

- `IMV001` a request with a valid variant was answered with `400 Bad Request`, and the same request without the variant succeeds. A177 says that every endpoint accepts the values of table 8 ("If a valid value from this list is used, the response shall not error"), even when it has no images of that variant. A request that is also refused without the variant is reported as any other failure, such as `VCG002`
- `IMV002` (information) the variant is not defined in the A177 revision of the validated document, e.g. a `2x3_*` variant (from A177r8) for an A177r6 service list, so a server of that revision may refuse it
- `IMV003` (information) the link to the next page of a paginated response does not have the variant of the request, or has a different one. A link without it is requested with it, and one with a different variant is followed as it is
- `IMV004` (warning) an image does not have the shape of the variant
- `IMV005` (warning) an image of a variant "on transparent" has no transparency

With the colour checks (**Yes with colour checks**, `images=colour` or `scaled-colour`), the pixels of each image are also checked against the variant, weighted by their opacity. A177 describes the variants but gives no numbers, so the limits are the validator's, and the findings are warnings:
- `IMV006` an image of a variant "on transparent" has less than 1% of its pixels transparent (it may have an alpha channel that is never used)
- `IMV007` a `*_white` image has less than 90% of its visible pixels near-white
- `IMV008` a `*_colour_light` image ("a light coloured image for use on a dark background") has a WCAG 2 contrast with black below 4.5, or not more than with white
- `IMV009` a `*_colour_dark` image ("a dark coloured image for use on a light background") has a contrast with white below 4.5, or not more than with black
- `IMV010` a service's logos in the `*_colour_light` and `*_colour_dark` variants of the same shape are the same image (by URL or content), when a market requires both (`imageVariants.required`)

Every colour has a contrast of at least 4.58 with black or with white, so a mid grey is always one or the other. The logos of the variants a market requires are checked the same way, inline ones included.

A market can also require that every service logo is available in some variants (`imageVariants.required`, see [The markets file](#the-markets-file)). The German market requires `16x9_colour_light` and `16x9_colour_dark`: a service list validated for `DE` is also requested with each of them, and compared with the service list itself (`MKT014` to `MKT016`).

### User-Agent

The requests of a validation, for the document, the documents it traverses into, images and XML AITs, identify the validator as a DVB-I client (A177r8 clause 4.6.2, issue #208):

```
DVB-I/A177r8 (; PaulHiggs; DVB-I-Validator; 1.13.46; x64 Linux; DVB-I Tools;) Node.js/26
```

The fields are the capabilities (empty: reserved), the vendor name, model name, software version (always the validator's: the version of the package `dvb-i-validator`, not of dvb-i-tools), hardware version, family name, and a last one that is also reserved. The major version of Node.js follows. The exact versions of Node.js and of the operating system are not sent.

A server can adapt its response to the **A177 revision**, as a service list registry does. It is the first of these that is given:
1. the request: `ua_revision=r6` in the query of a `/validate_*` endpoint, for a `GET` or a `POST` (`X-ua-revision` for a `POST` also), or **User-Agent** on the /check form. It is `r0` to `r8`, in any case
2. the market: its parameter `userAgent.revision` (see [The markets file](#the-markets-file))
3. the configuration: `fetch.dvbiUserAgent.revision`. When the market does not permit it, the highest revision the market permits is used
4. the latest revision

With the revision **`none`**, the validator does not identify itself as a DVB-I client: it sends the plain `fetch.userAgent` and the version of Node.js, `DVB-I validator Node.js/26`. The requests for reference data (`--urls`), of both servers, always do.

**A deployment that has its own `fetch.userAgent`**, such as one given by the operator of a service list, sends it for validations only with the revision `none`: it sets `"dvbiUserAgent": { "revision": "none" }` in the `fetch` of its `all-in-one.local.json`. The version of Node.js still follows it.

A revision that is not one of A177, or that the market of the request does not permit, is answered with `400` and a `parseErr`, and nothing is requested. `none` is always permitted.

The names are those of the configuration (`fetch.dvbiUserAgent`), and each is replaced by the one of the market's `userAgent` parameter when it has one. A name is printable ASCII text that is not empty, without `;`, `(` or `)`: another stops the start-up.

On the /check form, the market applies only to service lists, service list registries and images. A content guide, playlist or XML AIT is validated there for no market, but its requests have the User-Agent of the **default market** of the deployment (`markets.default`): its names, its default revision and the revisions it permits, as a server may refuse a User-Agent that it does not support.

The User-Agent is in the results when the validation made any requests: in the heading of the HTML results ("requested as …"), and as `userAgent` (`{ "revision", "value" }`) in the JSON results. The links to each traversed document in the HTML results have its `ua_revision`.

### Signature policy checks

A `@verificationPolicy` names a signature policy (A177r8 clause 7.6). Policies are defined in the `<SignaturePolicies>` of a service list or a service list registry. A content guide document reached by traversal uses the policies of the service list it was reached from. A service list reached from a registry uses its own policies.

For each reference with a defined policy, every validation made through the server makes two separate checks:
- **the certificate chain of the HTTPS connection**: once for each `host:port` in a validation, including the host a redirect leads to.
- **the `X-JWS-Signature` of the response** (A177r8 clause 7.7.1.2), for each response the policy applies to:
  - every response from an endpoint whose `<URI>` carries the policy (e.g. the schedules returned by a `ScheduleInfoEndpoint` when traversing)
  - the response of a referenced resource, such as a logo

The connection is also checked for endpoints that are not traversed.

Either check can be turned off for a validation. **Signature policy checks** on the form chooses **Both** (the default), **Certificates only** (the connection), **Signatures only** (the `X-JWS-Signature`) or **None**. For the `/validate_*` endpoints, add `connection_certificates=false` and/or `response_signatures=false` to the query of the request, for a `GET` or a `POST`. A request can only turn a check off: neither check runs when the server does not make it.

Findings are errors when the policy's `Enforcement` is `required`, warnings for `warn`, and information for `vendor`.

Connection (`TLS`):
- `TLS001` a `CAFingerprint` of the policy is not in the server's certificate chain. **All** of the policy's fingerprints must be present. Servers usually do not send their root certificate, so a root CA fingerprint is only found when the server sends it or it is in the validator's trust store.
- `TLS002` the server's certificate chain could not be obtained (connection or handshake failure, timeout, or a URL the fetch policy refuses)
- `TLS003` a certificate in the chain is expired or not yet valid, is not issued by the next one, or the server's certificate is not valid for the host
- `TLS004` the host is not one of the policy's `SubjectConstraint/CN` values (`*.example.com` matches one level)

Response signature (`JWS`):
- `JWS001` there is no `X-JWS-Signature` (or the response could not be retrieved, so the signature could not be checked)
- `JWS002` the header is not a compact detached JWS
- `JWS003` the protected header does not have an `alg` from A177r8 clause 7.7.2, `crit` including `b64`, and `b64` set to `false`
- `JWS004` (information) the JWS has no certificate chain (`x5c`), so the signature and trust anchor cannot be checked
- `JWS005` the signature does not verify over the response body
- `JWS006` the signing key does not suit `alg` (RS256/RS512 need a 4096-bit RSA key; ES256 P-256; ES512 P-521; Ed25519)
- `JWS007` no certificate in the signing chain matches a `CAFingerprint` of the policy. **At least one** must match.
- `JWS008` a certificate in the signing chain is expired or not yet valid, or is not issued by the next one
- `JWS009` the host the response came from, after any redirects, is not one of the policy's `SubjectConstraint/CN` values
- `JWS010` (information) there is no `Reporting-Endpoints` header with a `dvbi-signature-validation` endpoint (A177r8 clause 7.6.2.5)

### Markets

A validation can be made for a **market**: the settings of a market deployment of DVB-I, which differ from A177 itself (issue #119). The markets are defined in [markets.json](packages/validator/markets.json), which is loaded at start-up (from the repository with `--urls`, like the other reference data). A file that is not valid stops the start-up, with a message for each problem. Three markets are defined:

| Id | Name | Settings |
|---|---|---|
| `DE` | Germany | **A177r6** and later (r6, r7 and r8) are permitted, as the DTVP profile is based on "at least" A177r6: a document of an earlier revision is reported with `MKT001` and not validated. The programme guide needs today and the 7 days after (a missing day is an error, as `SL202` is raised to an error), and should have the 7 days before (`SL201`, a warning), instead of 28 either side. Service lists and service list registries of A177r6 are validated against the `-(DE)` schemas (later ones against those of A177), which make `@networkID` optional, allow any number of `NetworkID` elements, and add `@directTuningAvailable` to `OrbitalPosition`. From the DTVP DVB-I Implementation Profile v1.1.0 (issue #139): service logos are 320 pixels wide and at most 64000 bytes, promotional still images (EPG images) 640 pixels wide and at most 100000 bytes, postcodes have 5 digits, every DVB-S service instance has its direct tuning parameters, an Icecast service instance is `audio/mpeg` or `audio/aac`, and a linked application that controls the presentation of the service is an XML AIT with an HbbTV application. From its IT-6 table, every service has a service logo, an out-of-service banner, a `ServiceType`, a content guide source and a service instance, every service instance has a `DisplayName`, and every LCN table has an `LCNRange`, and every service logo is also available in the image variants `16x9_colour_light` and `16x9_colour_dark`. An XML AIT in the old `urn:dvb:mhp:2009` namespace is not a warning: `AIT006a` is suppressed |
| `IT` | Italy | Only **A177r7** is permitted, the revision that the HD Forum Italia [UHD Book 2.2](https://www.hdforumitalia.it/wp-content/uploads/2026/03/UHD-Book-2.2-Final.pdf) refers to (issue #143): a document of another revision is reported with `MKT001` and not validated. Channel numbers are 1 to 999 (`SL264`, `SL266`, `SL267`). Service logos should be 16:9 (`IMG024`), the `original_network_id` of a DVB-T service instance should be `0x217C` (`MKT017`), and a satellite or cable service instance is a warning (`MKT018`), as DVB-I is used with terrestrial broadcast only |
| `NZ` | New Zealand | Every revision of A177 is permitted, as Freeview's DVB-I addendum to its specification is still a draft (issue #263). From the [Freeview Specification 2022 v1.5](https://freeviewnz.tv/Media/o4pp5qwe/freeview-specification-2022-v15.pdf): channel numbers are 1 to 799 (`SL264`, `SL266`, `SL267`, clause 5.16.2), and the `original_network_id` of a DVB-T service instance is `0x222A` (`MKT017`, raised to an error, as clause 5.14.1 says "shall"). A `DVBTriplet` without `@tsId` is expected for DVB-T, as a service is identified by its `original_network_id` and `service_id` only |

#### The /markets page

`<server>/markets` describes each market that the deployment offers (`markets.allowed`): its description, references and notes, the A177 revisions it permits, what its codes mean (with a link to the clause each comes from), and for each range of revisions what it changes from A177: the values of its parameters beside A177's, its schemas, image sizes, rules (with their codes) and severities. Everything but the description, references, notes and meanings of the codes is made from the settings, so the page says what the validator does for the market. `/markets?format=json` (or `Accept: application/json`) gives the same as JSON. The default market of the deployment is marked (`"default": true` in the JSON).

The Market choice of the /check form links to each market's section (`/markets#DE`), and so does the market named in the results of a validation.

**Flags** (issue #265): the pages show each market with its flag (`flag` in `markets.json`): on the /check form, the flag and the market's id, with its name as the image's text and tooltip, and in the results, the live view and on `/markets`, the flag before its name. The flags are from [flag-icons](https://github.com/lipis/flag-icons) (MIT, see [icon/flags/LICENSE](icon/flags/LICENSE)), and are served at `/ui/flags/<name>.svg`. A new market adds its flag there in the same pull request. **The DVB-I logo** shows the choice of no market (`None (A177 baseline)`) when the deployment supplies it as `icon/dvb-i-logo.svg` (served at `/ui/dvb-i-logo.svg`). The logo is a trademark of DVB, licensed to DVB Trademark Authorised Users through DVB Services, so it is not in the repository (`.gitignore` leaves it out): without it, the choice is shown by its name. A market changes its settings, description, references or notes in `markets.json`, in a pull request: the file cannot be replaced when the server is started (decision 30 of issue #119).

A validation is made for one market, or none (A177 itself). It applies to every document the validation traverses into. The market is chosen with:
- **Market** on the /check form (for service lists, service list registries and images), where the deployment's default market is selected first, and **None (A177 baseline)** is no market
- `market=<id>` in the query of a `GET` or a `POST` to a `/validate_*` endpoint. The id can be in any case
- `market=none` (in any case) for no market, whatever the default market of the deployment. No market can have the id `none`
- `variants=<id>` / `X-variants: <id>`, the earlier names, which are **deprecated** but still accepted. When both are given, `market` is used

A request to a `/validate_*` endpoint with no `market`, or an empty one, is for the **default market** of the deployment (`markets.default`, see [Configuration files](#configuration-files)), which is no market unless the deployment sets one (issue #209). A client that needs the same results from every deployment always gives `market`, as the links to each traversed document in the HTML results do (`&market=none` included).

A market that is not defined, or that the deployment does not offer (`markets.allowed`, issue #213), is answered with `400` and a `parseErr` naming the markets that are offered, and `none`, since the validation cannot be made for it. (Before markets, an unknown `variants=` value was ignored.)

#### The markets file

`markets.json` is a JSON array of markets. Each market has:
- `id`: letters, digits, `-` or `_`, unique in any case
- `name`, and an optional `description`: what the market is, in a sentence or two
- `flag` (optional): the image that shows the market in the pages (issue #265), the name of an SVG file of [icon/flags](icon/flags) without `.svg`, such as `"de"`. A name that is not a file there stops the start-up. A market without a flag is shown by its name
- `references` (optional): the documents its settings come from, each `{ "title", "url" }` with an http(s) URL, and an optional `id` for `findings` to refer to it
- `notes` (optional): the considerations behind the settings, which the settings do not say themselves, as a list of paragraphs
- `findings` (optional): what a code means for the market, and where its references say so. Each is the code with `{ "reference", "clause", "page", "description" }`: the `id` of one of the `references`, the clause in it, the page (optional, added to the URL as `#page=` to open a PDF there), and a description. They are shown under **What the codes mean** in the HTML results, for a finding that has no description of its own, and are in `errs.errorDescriptions` (`code`, `description`, `clause`, `url`) of the JSON results with `results=all`. The German market gives one for each `MKT` code it can report, from the DTVP profile, and the Italian market for its codes, from the UHD Book

  These, and a description of the settings themselves, are shown on the [`/markets` page](#the-markets-page).
- `permitted` (optional): the A177 revisions the market permits, e.g. `["r6", "r7"]`. A new revision of A177 is not permitted until it is added. Without it every revision is permitted. A service list, service list registry response or playlist of another revision is reported with `MKT001` (an error) and is not validated: no XSD validation and no other rules. This applies to traversed documents too. A content guide document validated on its own is permitted when a permitted A177 revision uses its TV-Anytime revision (for `DE`, TV-Anytime 2024, which A177r6 and r7 use, and TV-Anytime 2027, which A177r8 uses). A document of the newest revision that the market permits is not reported as out of date (`SL005:a`, `SR005:a`, `PL005:a`, `CG003aa`), as the market has no newer one: for `IT`, A177r7. `MKT001` cannot be changed with `severity`, and a revision range that includes no permitted revision is refused
- `revisions`: a list of ranges of A177 revisions, each with `from` and `to` (`r0` to `r8`, or `latest`), and the settings for the documents of those revisions:
  - `schemas`: the XSD file (in `packages/validator/schemas/`) used instead of A177's, for `serviceList` and `serviceListRegistry` documents
  - `parameters`: values that differ from A177's:

    | Parameter | Meaning | A177 |
    |---|---|---|
    | `schedule.daysBefore`, `schedule.daysAfter` | whole numbers (0 or more): the days of programme guide needed before and after today. Today itself is always needed. The days before today are reported with `SL201`, and today and the days after with `SL202`, both warnings in A177: a market that needs one side more strongly raises its code with `severity` | 28, 28 |
    | `lcn.min`, `lcn.max` | positive whole numbers: the range of channel numbers in an `LCNTable`: `LCN@channelNumber` (`SL264`), `LCNRange@start` (`SL266`) and `LCNRange@end` (`SL267`). `min` must not be above `max` | 1, 9999 |
    | `postcode.digits` | a positive whole number: the number of digits of the postcodes of the service list's regions (`MKT003`, an error): a `Postcode` and the `@from` and `@to` of a `PostcodeRange` have exactly that many digits (and `@from` is not after `@to`), and a `WildcardPostcode` has fewer digits beside its single `*`, which stands for at least one digit | none |
    | `icecast.contentTypes` | a list of media types, such as `["audio/mpeg", "audio/aac"]`: an Icecast service instance (an `IdentifierBasedDeliveryParameters` whose identifier starts `urn:dvb:icecast:v1`, A177r8 annex K) has a `@contentType`, and it is one of them, in any case (`MKT005`, an error) | none |
    | `dvbt.originalNetworkIds` | a list of whole numbers up to 65535, each once, such as `[8572]` (`0x217C`): the values the market recommends or requires for the `original_network_id` of a DVB-T service instance (`DVBTDeliveryParameters`, `DVBTriplet@origNetId`). Another value is `MKT017`, a warning, which a market that requires the value raises to an error with its `severity` (`NZ`). `@origNetId` is optional, and is only checked when it is given | none |
    | `userAgent.vendorName`, `userAgent.modelName`, `userAgent.familyName`, `userAgent.hardwareVersion` | the names in the [User-Agent](#user-agent) of a validation for the market, instead of the configuration's. As the revision of a document is not known before it is requested, they are those of the revision in the User-Agent | as configured |
    | `userAgent.revision` | the A177 revision in the User-Agent of a validation for the market, unless the request asks for another: one that the market permits, or `"none"`. When ranges give different ones, the one of the highest revision is used | as configured |
    | `imageVariants.required` | a list of image variants of A177r8 clause 5.2.8.2.1 (table 8), each once, such as `["16x9_colour_light", "16x9_colour_dark"]`: every service logo of a service list is also available in each of them. The service list is also requested with each variant (`image_variant=`, see [Image variants](#image-variants)), and a service with a service logo in its `Service` must have one in each (`MKT014`, an error). A variant that cannot be retrieved or is not a service list is `MKT015` (an error). With images checked, the service logos of each variant are retrieved and checked against it (`IMV004`, `IMV005`), and one that cannot be retrieved is `MKT016` (an error). This needs the URL of the service list: a service list that is POSTed or uploaded without its URL, and has a service logo, has this in its `checksNotMade` instead (see [GET and POST](#get-and-post)). The variant the service list was requested with is not requested again | none |
  - `severity`: the severity of codes for the market, instead of A177's: `"error"`, `"warning"`, `"information"`, `"suppressed"` for findings that are shown but not counted, or `"off"` for findings that do not apply to the market. A key is a code (`"SL264"`), or a prefix of codes followed by `*` (`"SI020-1-*"`, `"SL24*"`), which has at least the letters and one digit. A code's own entry wins, and otherwise the longest prefix that it starts with. The code itself is never changed
  - `images`: what the market stipulates for each kind of image: `serviceListLogo`, `serviceLogo`, `contentGuideSourceLogo` and `promotionalStillImage` (by their `HowRelated`). Each has an optional `width`, which the image must match exactly, with an optional `height` that it must also match (without it, any height and aspect ratio is accepted), an optional `maxBytes`, the largest file size the market recommends, and an optional `aspect`, the aspect ratio it recommends, such as `"16:9"` (not with a `height`). The others are positive whole numbers, and a `width`, `maxBytes` or `aspect` is needed. A later range replaces what an earlier one gives for a kind. A177 itself stipulates no sizes. They are checked only when images are checked (**Image checking** Yes, `images=yes|scaled`), for the image at the signalled URL (not one scaled with `?w=`) and for inline (`data:`) images:
    - `IMG020` (error): the image is not the size the market requires
    - `IMG021` (warning): the file is larger than `maxBytes` (for an inline image, its decoded data)
    - `IMG024` (warning): the image does not have the `aspect` ratio: neither its width nor its height is what the other gives, rounded to whole pixels
  - `rules`: the rules the market enables, each `true` or `false` (a later range can turn one off). They are:
    - `serviceLogoRequired`: every `Service` must have a service logo (`HowRelated` `…:1001.2`) in its own `RelatedMaterial`. A logo only in a `ServiceInstance` does not satisfy it (`MKT002`, an error)
    - `dvbsDirectTuning`: every `DVBSDeliveryParameters` has the parameters for direct tuning (A177 clause 5.2.12): `OrbitalPosition`, `Frequency`, `Polarization` and `SymbolRate` (`MKT004`, an error)
    - `hbbtvInControl`: a linked application that controls the presentation of the service (`HowRelated` `…:LinkedApplicationCS:2019:1.2`) is referenced as an XML AIT, with `MediaUri@contentType` `application/vnd.dvb.ait+xml` (`MKT006`, an error). When the XML AITs are checked (**XML AITs**, `aits=true`), that AIT has an HbbTV application, `OtherApp` `application/vnd.hbbtv.xhtml+xml` (`MKT007`, an error, in the results of the AIT)
    - `outOfServiceBannerRequired`: every `Service` has an out-of-service banner (`HowRelated` `…:1000.1`) in its own `RelatedMaterial` (`MKT008`, an error)
    - `serviceTypeRequired`: every `Service` has a `ServiceType` (`MKT009`, an error)
    - `displayNameRequired`: every `ServiceInstance` has a `DisplayName` (`MKT010`, an error)
    - `contentGuideSourceRequired`: every `Service` has a content guide source: its own `ContentGuideSource` or `ContentGuideSourceRef`, or the `ContentGuideSource` of the `ServiceList`, which is the default (`MKT011`, an error)
    - `serviceInstanceRequired`: every `Service` has at least one `ServiceInstance` (`MKT012`, an error)
    - `lcnRangeRequired`: every `LCNTable` has at least one `LCNRange`, with any `@serviceOrigin` (`MKT013`, an error)
    - `terrestrialBroadcastOnly`: no `ServiceInstance` is delivered by satellite or cable, with `DVBSDeliveryParameters` or `DVBCDeliveryParameters` (`MKT018`, a warning)

The settings for a document are those of the ranges that include its A177 revision, in the order they are listed: a later range wins for the same setting. A content guide document has the revision of the service list that refers to it, or when it is validated on its own, the latest A177 revision that uses its TV-Anytime revision. An XML AIT has the revision of the document that refers to it, or the latest that the market permits. Unknown properties, parameters and revisions, values that are not valid, and missing schema files are refused. So is a severity for a fatal or XSD finding (`SL001`, `SR001`, `CG001`, `PL001`, `AIT001`, `SL005`, `SR005`, `CG003`, `PL005`, `AIT005`, and the codes made from them, such as `SL005:8`), whose findings all have one code: a market relaxes a schema rule with its own schema instead. `MKT001` cannot be changed either. The loader does not check that a code exists, as many codes are made when they are reported (`BE005`, `SE005`).

The results of a validation made for a market name it: the heading of the HTML results ("for the market Germany (DE)"), the progress view of `/check` as soon as the document's own rules are checked, `market` (`{ "id", "name" }`) in the JSON results, and a `<!-- market: … -->` line in the archived marked-up document.

A finding whose severity a market changes says so at the end of its message, e.g. `(an error in A177, a warning for the market DE)`. A finding that a market turns `off` is not reported at all: not in the HTML or JSON results, the archive or the progress view.

A finding that a market sets to `suppressed` is still shown, but is not an error, warning or information: it is not counted in them, and does not make a document's result worse. Its message ends with its type in A177, e.g. `(a warning in A177, suppressed for the market DE)`. It is in its own list, `suppressed`:
- the HTML results have a **suppressed by the market** count (only when there are any) and a **Suppressed by the market** table, and the marked-up listing shows it as `Suppressed`
- in the traversed documents table and the progress view, its code is shown in grey
- the JSON results have a `suppressed` count (with the other counts, in `totals` and in each tree node), `suppressed` codes in `codes`, and with `results=all` a `suppressed` array
- the archive has it as `(S)`

For example, the German market (without its description):

```json
{
	"id": "DE",
	"name": "Germany",
	"permitted": [
		"r6",
		"r7",
		"r8"
	],
	"revisions": [
		{
			"from": "r6",
			"to": "latest",
			"parameters": {
				"schedule": {
					"daysBefore": 7,
					"daysAfter": 7
				},
				"postcode": {
					"digits": 5
				},
				"icecast": {
					"contentTypes": [
						"audio/mpeg",
						"audio/aac"
					]
				},
				"imageVariants": {
					"required": [
						"16x9_colour_light",
						"16x9_colour_dark"
					]
				}
			},
			"images": {
				"serviceLogo": {
					"width": 320,
					"maxBytes": 64000
				},
				"promotionalStillImage": {
					"width": 640,
					"maxBytes": 100000
				}
			},
			"severity": {
				"AIT006a": "suppressed",
				"SL202": "error"
			},
			"rules": {
				"dvbsDirectTuning": true,
				"hbbtvInControl": true,
				"serviceLogoRequired": true,
				"outOfServiceBannerRequired": true,
				"serviceTypeRequired": true,
				"displayNameRequired": true,
				"contentGuideSourceRequired": true,
				"serviceInstanceRequired": true,
				"lcnRangeRequired": true
			}
		},
		{
			"from": "r6",
			"to": "r6",
			"schemas": {
				"serviceList": "dvbi_v6.0+hls+hbbtv-(DE).xsd",
				"serviceListRegistry": "dvbi_service_list_discovery_v1.6+hls-(DE).xsd"
			}
		}
	]
}
```

### Logging

If a subdirectory named `./arch` exists (`files.archive` of the [configuration file](#configuration-files), in the program's folder), then any XML document for validation will be copied there. There will be the original document with the suffix "`.txt`" and a second document with the suffix "`.mkup.txt`" containing line based validation results as XML comments 

If a subdirectory named `./logs` exists (`files.logs` of the configuration file, in the program's folder), then enhanced HTTP server logging will be directed there (in addition to the NodeJS console) 

### Use

[EXAMPLE_USE.md](EXAMPLE_USE.md) has annotated examples of each endpoint, by `GET` and by `POST`, with what comes back.

`<server>/check` gives a basic/primitive UI. Select the valildation type (Service List or Content Guide) and provide either a URL or local file. Press "Validate!" button. Await results!

An uploaded file can be up to 10 MB, the same limit as a document sent in the body of a `POST` to the `/validate_*` endpoints. A larger file is answered with `413`. The form does not use cookies or sessions: it shows the choices just submitted with the results, and the defaults when it is opened again.

**Theme** (issue #275): every page has a **Theme** choice in its masthead: **System** (the default) follows the light or dark setting of the browser, and **Light** or **Dark** keeps that theme. The choice is kept in the browser (`localStorage`), not sent to the validator, and applies to every page of the validator. The theme script (`/ui/theme.js`) is loaded at the top of each page, so the chosen theme is set before the page is drawn. Without JavaScript the choice is not shown, and the pages follow the system setting.

**Narrow screens** (issue #275): on a screen up to 720 pixels wide, such as a phone, the /check form shows the document type, the document, the market (and for an image, its kind) and **Validate**, with the other options folded under **More options**. The choices are larger to touch, and the findings of the results are a list instead of a table. On a wider screen the options are always shown.

#### GET and POST

Each `/validate_*` endpoint takes the document in one of two ways, with the same query string (issue #163). `/validate_image` is the exception: it is only a `GET` (see [Image validation endpoints](#image-validation-endpoints)).

- **`GET`**: `url=` is the URL of the document, which the validator retrieves.
- **`POST`**: the document is the body of the request (`Content-Type: application/xml`), and `url=`, if given, is the URL it was requested with. That URL is **not retrieved**: it is the request the document is the response to, which some rules depend on.

Every other choice is a query parameter, for both: `type` (`/validate_cg`), `role` (`/validate_ait`), `market`, `ua_revision` (see [User-Agent](#user-agent)), `images`, `image_details`, `aits`, `traverse`, `max_traversal`, `max_depth`, `connection_certificates`, `response_signatures`, and `results`, `nested` and `depth` for the JSON results. For example:

```sh
# validate a published service list
curl "<server>/validate_sl_json?url=https%3A%2F%2Fexample.com%2Fsl.xml%3Fimage_variant%3D16x9_colour_dark&market=DE"
# validate the same service list from a file, saying where it was requested from
curl -X POST -H "Content-Type: application/xml" --data-binary @sl.xml      "<server>/validate_sl_json?url=https%3A%2F%2Fexample.com%2Fsl.xml%3Fimage_variant%3D16x9_colour_dark&market=DE"
```

The URL of a `POST` must be an http(s) URL, or the request is answered with `400`. It gives the same as the URL of a `GET`:
- the image variant of its `image_variant` (see [Image variants](#image-variants)), refused with `400` when it is not one of table 8
- for a Box Set Contents request, the `format`, refused with `400` when it is not `paginated` or `grouped`, and `paginated` when there is none (see [The format of a Box Set Contents request](#the-format-of-a-box-set-contents-request))
- for a paginated content guide request, its `page_size` (see [The size of a page](#the-size-of-a-page))
- for a service list, the URL from which the image variants that a market requires are requested (`MKT014`)

A `POST` without `url=` has no request, so these rules are not checked: there is no image variant, the format of a Box Set Contents request is not known, and a page has the limit of 30 results. When one of these applies to the document, the results say which checks were not made (issue #271). This describes the validation, not the document, so it is not a finding and is not counted: it is shown above the counts of the HTML results, and is `checksNotMade` in the JSON results, a list that is only there when a check was not made. The checks are:
- the service list in the image variants a market requires (for a service list with service logos)
- the format of a Box Set Contents request (for a response with more than one `GroupInformation`)
- the `page_size` of a paginated request (for a page of more than 30 results)
- the checks of a content guide response against its request (`REQ003`-`REQ009`, below) that apply to it
- the checks of a service list registry response against its query (`REQ010`, `REQ011`, below) that apply to it

For example, the JSON results of a grouped Box Set Contents response sent without `url=` have:

```json
"checksNotMade": [
	"the format of the Box Set Contents request, of which a paginated response has only one <GroupInformation> (GIC113)",
	"the box set and the type of the request (REQ007, REQ009)"
]
```

`REQ001`, the information finding that said this before, is no longer reported.

With the URL, the content guide request type (`type`) is compared with it, as a type that contradicts the URL may be the wrong one:
- `REQ002` (warning) the request type does not match the URL: `NowNext` needs `now_next=true`, `Window` `now_next=window`, `Time` both `start` and `end` (and no `now_next`), `ProgInfo` and `MoreEpisodes` a `pid`, `bsCategories` a path that ends with `categories`, `bsLists` a `groupId` and a path that does not end with `categories` or `contents`, and `bsContents` a `groupId` and a path that ends with `contents`. Only the document given is checked, not those it traverses into.

With the URL, a content guide response is also checked against the parameters of its request (issue #173), whether it is the document given or one the validator traversed into. Each is an error, as A177 says what the response "shall" contain, except `REQ005`. A response with empty tables (the answer to an unknown `sid` or `pid`) has none of them:
- `REQ003` the `Schedule@serviceIDRef` of a schedule (`Time`, `NowNext`, `Window`) is not the `sid` (A177r8bis clause 6.5.2.2, 6.5.3)
- `REQ004` an event of a timestamp filtered schedule (`Time`) does not have `PublishedStartTime` ≥ `start` and < `end`. With `inclusive=true`, an event that overlaps the window is also accepted, as a server need not support it (A177r8bis clause 6.5.2.1)
- `REQ005` (warning, for the document given only) the `start` and `end` of the request are not on a 3-hour boundary, not 6 or 12 hours apart, or more than 28 days before or after today, so a server should have answered it with `400` (A177r8bis clause 6.5.2.1)
- `REQ006` the `ProgramInformation@programId` of a Programme Information response is not the `pid` (A177r8bis clause 6.6.2)
- `REQ007` the parent group of a Box Set Lists response, or the Results Group of a Box Set Contents response, is not the `groupId` (A177r8bis clause 6.8.3.3, 6.8.4.3)
- `REQ008` with `sid[]`, a box set of a Box Set Lists response is for another service (A177r8bis clause 6.8.3.2)
- `REQ009` with `type=ondemand`, a Box Set Contents response has a `BroadcastEvent`, or with `type=linear`, an `OnDemandProgram` (A177r8bis clause 6.8.4.2)

Without the URL, `checksNotMade` lists those of these checks that the document has something for.

A service list registry response is likewise checked against its query (issue #173, A177r8bis clause 5.1.3.2), with the same matching as the validator's own registry (`/query`, `packages/common/lib/slr_query.ts`). Several values of one parameter are alternatives, an offering with no value for a parameter matches it, and a parameter that is not in the query does not filter:
- `REQ010` a `ProviderOffering` that is not for the `ProviderName`, or a `ServiceListOffering` that does not match the `TargetCountry`, `regulatorListFlag` (`false` when not given), `Delivery`, `Language` or `Genre` (its `@href`) of the query. `TargetCountry` and `Language` are compared without regard to case
- `REQ011` an image given inline, as a `data:` URI, when the query does not have `inlineImages=true`
- `REQ012` (warning) the query has an undefined parameter or an invalid value, so the registry should have answered it with `400`

Without the URL, `checksNotMade` lists `REQ010` (for a response with offerings) and `REQ011` (for one with inline images).

The URL of a service list is checked for the DVB-I standard version it signals, `https://<base_URL>/v<standard_version>/servicelist` (issue #232, A177r8 clause 4.6.1.2), when it is an `http(s)` URL. This is the last path segment of the form `v` and digits:
- `REQ013` the version is not that of the namespace of the service list (table 1c: `v6` is A177r6, `v7` A177r7, `v8` A177r8)
- `REQ014` the service list has `StandardVersion` elements, and none is the version of the URL
- `REQ015` (information) the URL has no version, so a client may handle the service list as compatible with A177r6
- `REQ016` (warning) the version is not one of table 1c

A service list traversed from a registry response is compared with the `ServiceListOffering` it was found in (issue #233, A177r8 clause 5.3.5). Each is an error, reported in the results of the service list:
- `SLO001` the `ServiceList@id` is not the `ServiceListId` of the offering
- `SLO002` a `ServiceListName` of the offering is not a `Name` of the service list in the same language
- `SLO003` the namespace of the service list is not of the A177 revision of the `ServiceListURI@standardVersion` it was requested with

A web service URL of a Service List server or Content Guide server, with its parameters, has at most 2 048 characters (issue #237, A177r8 clause 6.2.2). A longer one is a warning, and the validator still requests it when it traverses:
- `URL001` (warning) a URL in a document is longer: an endpoint of a `ContentGuideSource`, or the `URI` of a `ServiceListURI` in a registry response
- `URL002` (warning) the URL a document was requested with is longer: the `url=` (or **Requested from**) of the document given, or a request the validator built when it traversed, such as a schedule request with its query, reported in the results of that document

On the /check form, an uploaded file can likewise be given the URL it was requested from (**Requested from**, below the file), which is not retrieved either.

The `X-` headers that a `POST` used before (`X-market`, `X-variants`, `X-images`, `X-aits`, `X-traverse`, `X-max-traversal`, `X-max-depth`, `X-connection-certificates`, `X-response-signatures`) are **deprecated**. They are still read for a `POST` when the query does not have the parameter, and the query wins when both are given.

#### The encoding of a document

A document is read from its bytes in the encoding that XML 1.0 (Fifth Edition) clause 4.3.3 gives it (issue #294): that of its byte order mark (UTF-8 or UTF-16), else that of its encoding declaration (such as `encoding="ISO-8859-1"`), else UTF-8. This is the same for a document given by URL, sent in the body of a `POST`, uploaded on the /check form or traversed into. A177 does not require an encoding, and its examples are in UTF-8. The `charset` of a `Content-Type` is not used. Each of these is fatal, with the code of the document type's loading (`SL001`, `SR001`, `CG001`, `PL001`, `AIT001`, and `MKT015` for a service list retrieved for its image variant) and a suffix:
- `-3` a byte is not valid in the encoding the document is read in: for example a document in ISO-8859-1 that declares UTF-8, or declares no encoding. The document is still validated, with U+FFFD in place of each sequence that is not valid
- `-4` the encoding declaration names an encoding that cannot be read, so the document is read in UTF-8
- `-5` the byte order mark and the encoding declaration give different encodings

The encodings are those of the WHATWG Encoding Standard, which reads ISO-8859-1 and US-ASCII as windows-1252 (a byte above 7F in a document declared US-ASCII is still reported).

#### The response of a document

A document given by URL (a `GET`, or a URL on the /check form) is the response to its request, and its response headers are checked, as they are for the same document reached by traversal or by reference (issue #172). A `POST`, or an uploaded file, has no response, so none of these are checked for it. The media type is compared without its parameters (such as `charset`) and without regard to case.
- `RSP001` a service list is not delivered as `application/xml` or `application/vnd.dvb.dvbisl+xml` (A177r8 clause 5.1.2). This is checked for the service list given and for each service list traversed into from a registry response.
- `RSP003` (warning) a service list registry response is not delivered as an XML media type (`application/xml`, `text/xml` or a `+xml` type) (A177r8 clause 5.1.3.2)
- `RSP002` (warning) a content guide response traversed into from a service list is not delivered with the `@contentType` of its endpoint (`ScheduleInfoEndpoint`, `ProgramInfoEndpoint`, `GroupInfoEndpoint` or `MoreEpisodesEndpoint`). A content guide document given to `/validate_cg` has no endpoint, so it is not checked.
- an XML AIT given by URL has `AIT020` and, for a Template AIT, `AIT021`, as when it is referenced (see [XML AIT validation endpoints](#xml-ait-validation-endpoints))
- `RSP004` (warning) a playlist is not delivered with the `@contentType` of the `UriBasedLocation` that refers to it, or, given by URL, as `application/vnd.dvb.dash-playlist+xml` (`application/xml` before A177r8) (A177r8bis clause 5.2.7.2, issue #174)

#### Service list validation endpoints

`<server>/validate_sl?url=<service_list_url>&market=DE` gives the validation results of the service list in the "url"-parameter as HTML, same format as the /check validation. Also accepts a POST request with the service list in the request body with content type "application/xml", where `url=` is the URL it was requested with (see [GET and POST](#get-and-post)).
The optional `market=` query parameter validates for a market (see [Markets](#markets)).

`<server>/validate_sl_json?url=<service_list_url>&market=DE` validates the list in the "url"-parameter and gives the number of fatals, errors, warnings and informationals as JSON. Also accepts a POST request with the service list in the request body (see [GET and POST](#get-and-post)).
The optional `market=` query parameter validates for a market (see [Markets](#markets)).
Example response:

```json
{
	"fatals": 0,
	"errors": 1,
	"warnings": 0,
	"informationals": 0,
	"suppressed": 0
}
```

If the document cannot be retrieved, a `parseErr` array describing the problem is included in the same JSON object, e.g.

```json
{
	"parseErr": ["error (404:Not Found) handling https://example.com/list.xml"],
	"fatals": 0,
	"errors": 0,
	"warnings": 0,
	"informationals": 0,
	"suppressed": 0
}
```

The response also includes `timing`: how long the validation took, and the retrievals it made from each host.

##### Traversal from the validation endpoints

The service list and service list registry endpoints (`/validate_sl`, `/validate_sl_json`, `/validate_slr`, `/validate_slr_json`) can traverse into the documents they reference (service lists, content guide documents and playlists), as **Traverse referenced documents** does on the form:
- `traverse=true`: in the query, for a `GET` or a `POST`.
- `max_traversal=<number|unlimited>`: the most documents to traverse (default 100). In the query. An invalid value is reported in `parseErr`, and the document is not validated.
- `max_depth=<number>`: the most levels deep to traverse, a positive whole number (default, and at most, 10: a larger value is lowered to 10). In the query. An invalid value is reported in `parseErr`, and the document is not validated.

The other limits on retrievals (concurrency, the timeout, the size limit and private addresses) are set when the server is started, and cannot be changed by a request.

Traversal is only done when the server is started with `--allow_traversal`. Otherwise the response has an informational `TRAV004`, "traversal was requested, but is not allowed on this server".

With traversal, the JSON summary has a `traversed` object:
- `documents`: how many documents were traversed into.
- `skipped`: referenced documents that were not retrieved because the depth or document limit was reached (`TRAV002`, `TRAV003`).
- `repeats`: further references to the referenced documents, whether traversed or not, which were not requested again. This is the same count as "further references to them not validated again" in the HTML report.
- `withFatals`, `withErrors`, `withWarnings`: how many traversed documents had findings of each kind.
- `totals`: the findings of all the traversed documents together.
- `traversal`: how many times each `TRAV` code was reported.

```json
{
	"fatals": 0, "errors": 345, "warnings": 39, "informationals": 0, "suppressed": 0,
	"traversed": {
		"documents": 30, "skipped": 9404, "repeats": 671,
		"withFatals": 0, "withErrors": 11, "withWarnings": 11,
		"totals": { "fatals": 0, "errors": 319, "warnings": 76, "informationals": 1581, "suppressed": 0 },
		"traversal": { "TRAV003": 9404 }
	},
	"timing": { "durationMs": 3120, "documentsTraversed": 30, "...": "..." }
}
```

###### Schedule coverage

With traversal, the schedule of each service is requested in 6 hour windows, from 28 days before today to 28 days after (7 days for the German market, `market=DE`), as A177r8 clause 6.5.2.2 allows. The requests include `inclusive=true`, so that a server that supports it also returns the events that started before each window. The events of all of a service's windows give the coverage of each UTC day:
- `full`: the programme events cover the whole day. A gap of up to 5 minutes is not counted.
- `partial`: the events cover part of the day.
- `none`: no events cover the day, including when its requests failed (the failures have their own errors, such as `VCG002`).
- `indeterminate`: a window of the day was not requested because a traversal limit was reached (`TRAV002`, `TRAV003`), and the windows that were validated do not show a gap.

A service whose schedule does not cover a day (`partial` or `none`) has a warning, with the number of days in each state and the dates: `SL201` for the days before today, and `SL202` for today and the days after. The German market needs the days ahead, so `SL202` is an error for `DE`. The number of days on each side is a market parameter (`schedule.daysBefore`, `schedule.daysAfter`). Each service needs 228 windows (60 for the German market), so with the default `max_traversal` of 100 most days are `indeterminate`: use a higher maximum, or `unlimited`, to check the coverage.

Several services can use the same service ID for their schedule (`ContentGuideServiceRef`). Their schedule is requested and reported once, with the services that use it in `services`. The HTML report has a **Schedule coverage** section, with a row of days for each schedule. The JSON summary and tree have a `scheduleCoverage` array, with an entry for each service:

```json
"scheduleCoverage": [{
	"service": "tag:example.com,2026:service-1", "services": ["tag:example.com,2026:service-1"], "daysBefore": 7, "daysAfter": 7,
	"counts": { "full": 13, "partial": 1, "none": 1, "indeterminate": 0 },
	"days": [{ "date": "2026-11-17", "state": "full", "coveredMinutes": 1440, "offset": -7 }, "..."]
}]
```

The `offset` of a day is its distance from today: `-1` is yesterday, `0` today and `1` tomorrow.

`results=tree` also gives a `document` node for the validated document, with a node in `nested` for each document it traversed into. Each node has:
- `url`, `type` and `description`
- `severity`: `none`, `debug`, `information`, `warning`, `error` or `fatal`
- `counts`
- `codes`: how many times each code was reported, for each severity
- `references`: how many times the document was referenced, when more than once
- `skipped`: `TRAV002` or `TRAV003`, for a document that was skipped because a traversal limit was reached

Two query parameters narrow the tree. Leaving documents out is counted in `omitted` on the node above them.
- `nested=problems`: only documents with fatals, errors or warnings, and the documents leading to them. Skipped documents are left out.
- `depth=<n>`: only documents up to `n` levels below the validated document.

```json
{
	"document": {
		"url": "https://example.com/sl.xml", "type": "Service List", "severity": "error",
		"counts": { "fatals": 0, "errors": 345, "warnings": 39, "informationals": 0, "suppressed": 0 },
		"codes": { "errors": { "SL263": 18, "SI112-53": 327 }, "warnings": { "SL270": 38, "SL283": 1 } },
		"nested": [
			{ "url": "https://example.com/sip?sid=1&now_next=true", "type": "NowNext", "description": "Now/Next", "severity": "error",
			  "counts": { "fatals": 0, "errors": 8, "warnings": 2, "informationals": 28, "suppressed": 0 },
			  "codes": { "errors": { "AV020": 2, "AV051-53": 6 }, "warnings": { "AV051-52a": 2 }, "informationals": { "PI021-3": 28 } },
			  "omitted": 2 }
		],
		"omitted": 9332
	}
}
```

`<server>/validate_sl_json?url=<service_list_url>&results=all` validates the list in the "url"-parameter and gives the complete validation results as JSON. The marked-up copy of the document (`markupXML`) is not included. The HTTP status is 200 whenever the request is accepted, including when the document cannot be retrieved: check for `parseErr` in the response. Also accepts a POST request with the service list in the request body (see [GET and POST](#get-and-post)). 
The optional `market=` query parameter validates for a market (see [Markets](#markets)).
Example response:

```json
{
	"errs": {
		"countsErr": [],
		"countsWarn": [],
		"countsInfo": [],
		"errors": [
			{
				"code": "SL005:6",
				"message": "Error: Element '{urn:dvb:metadata:servicediscovery:2024}Service': Missing child element(s). Expected is one of ( {urn:dvb:metadata:servicediscovery:2024}ServiceName, {urn:dvb:metadata:servicediscovery:2024}ProviderName ).\n",
				"element": "    <Service version=\"1\">",
				"line": 3
			}
		],
		"warnings": [],
		"informationals": [],
		"suppressed": [],
		"errorDescriptions": []
	}
}
```

#### Content guide validation endpoints

Type-parameter for all content guide validation requests is one of the following:

- Schedule Info (time stamp): `Time`
- Schedule Info (now/next): `NowNext`
- Schedule Info (window): `Window`
- Program Info: `ProgInfo`
- More Episodes: `MoreEpisodes`
- Box Set Categories: `bsCategories`
- Box Set Lists: `bsLists`
- Box Set Contents: `bsContents`

`<server>/validate_cg?url=<content_guide_url>&type=<type>` gives the validation results of the content guide data in the "url"-parameter as HTML, same format as the /check validation. Also accepts a POST request with the content guide data in the request body with content type "application/xml", where `url=` is the URL it was requested with (see [GET and POST](#get-and-post))

`<server>/validate_gc_json?url=<content_guide_url>&type=<type>` validates the content guide data in the "url"-parameter and gives the number of errors, warnings and informationals as JSON. Also accepts a POST request with the content guide fragment in the request body (see [GET and POST](#get-and-post)). The response is in the same format as `<server>/validate_sl__json?url=<service_list_url>` request

`<server>/validate_cg_json?url=<content_guide_url>&results=all&type=<type>` validates the content guide document in "url"-parameter and gives the complete validation results as JSON. Also accepts a POST request with the content guide fragment in the request body (see [GET and POST](#get-and-post)). The response is in the same format as `<server>/validate_sl_json?url=<service_list_url>&results=all` request

accepted valies for `<type>`

- `Time` - Content guide fragment represents a Timestamp Filtered Schedule response according to DVB A177 clause 6.5.4.3.1
- `NowNext` - Content guide fragment represents a Now/Next Filtered Schedule response according to DVB A177 clause 6.5.4.3.2
- `Window` - Content guide fragment represents a Now/Next (window) Filtered Schedule response according to DVB A177 clause 6.5.4.3.3
- `ProgInfo` - Content guide fragment contains a Detailed Program Information response according to DVD A177 clause 6.6.3
- `MoreEpisodes` - Content guide fragment contains a More episodes response according to DVB A177 clause 6.7.3
- `bsCategories` - Content guide fragment contains a Box Set Categories response according to DVB A177 clause 6.8.2.3
- `bsLists` - Content guide fragment contains a Box Set Lists response according to DVB A177 clause 6.8.3.3
- `bsContents` - Content guide fragment contains a Box Set Contents response according to DVB A177 clause 6.8.3.3

##### The format of a Box Set Contents request

A Box Set Contents request has an optional `format` parameter (A177r8bis clause 6.8.4.2): `paginated` (the default) asks for a response with a single `GroupInformation`, of which every `ProgramInformation` is a member, and `grouped` for one that may also have series groups, each a member of the Contents group (issue #162). The rules of the response depend on it, so the validator uses the format of the request:
- The URL of a Box Set Contents document given to `/validate_cg` (with `type=bsContents`) or to the /check form is requested with `format=paginated` added when it has no `format`, so that the response to the default is checked as such. A `format` that is not `paginated` or `grouped` is answered with `400` (or an error on the form), and the document is not requested.
- The Box Set Contents requests made when traversing a Box Set Lists response are `<GroupInfoEndpoint>contents?groupId=<group>&format=paginated`. A next page (A177 clause 6.9) is requested with the URL of its `next` link, and checked with the format of that URL.
- A document that is POSTed or uploaded has no URL, so its format is not known.

The findings:
- `GIC113` the request is paginated (no `format`, or `format=paginated`), and the response has more than one `GroupInformation`: once for each after the first
- `GIC116` a `ProgramInformation` is not a member of the Contents group (for any format)
- `GIC117` the response has series groups, and a `ProgramInformation` is not a member of any of them. Series groups are only allowed with `format=grouped`, so this is checked whenever they are given, even when the format is not known, but not for a paginated request (where `GIC113` reports them)
- `GIC118` the response has series groups, and a `ProgramInformation` is a member of more than one of them ("all ProgramInformation elements shall belong to both the parent and one of the second level groups", clause 6.8.4.3)

##### The size of a page

More Episodes, Box Set Categories, Box Set Lists and Box Set Contents responses can be paginated (A177r8 clause 6.9): "The DVB-I client shall be capable of handling page sizes containing up to a maximum of 30 results". The results of a page are its programmes (More Episodes, Box Set Contents), its categories (Box Set Categories) or its box sets (Box Set Lists): the groups that are members of the parent group.
- `VP031` a page has more than 30 results

A client can ask for another page size with `page_size=<number>` or `page_size=all`, which the server "should attempt" to provide. So when the URL the document was requested with has `page_size=all`, or a number above 30, that many results are allowed. A `page_size` below 30 does not lower the limit, as the server may apply its own pagination. A grouped Box Set Contents response (`format=grouped`, or with series groups when the format is not known) is not paginated, so it is not checked.

#### Service list registry validation endpoints
*todo writeup needed*

#### Playlist validation endpoints

`<server>/validate_pl?url=<playlist_url>` gives the validation results of the playlist (A177r8bis clause 5.7.1) in the "url"-parameter as HTML, and `<server>/validate_pl_json?url=<playlist_url>` as JSON, in the same format as `/validate_sl_json`. Both also accept a POST request with the playlist in the request body with content type "application/xml" (see [GET and POST](#get-and-post)). On the /check form, choose **Playlist**.

A playlist is requested by a plain GET of its URL: A177 defines no query parameters for it, and an `image_variant` does not apply. No rule depends on the request, so a POST needs no `url=`. A playlist given by URL has its `Content-Type` checked (`RSP004`, see [The response of a document](#the-response-of-a-document)).

A service list validated with traversal (`traverse=true`) also validates the playlist of each DASH service instance whose `UriBasedLocation@contentType` is `application/vnd.dvb.dash-playlist+xml` (`application/xml` before A177r8), as a traversed document (issue #174). An MPD (`application/dash+xml`) is retrieved for its parental ratings (below), and is not validated.
- `PL012` a `PlaylistEntry` is not an HTTP(S) URL
- `PL014-1` (information) a `PlaylistEntry` has a `@verificationPolicy`, but the playlist was not reached from a service list, whose signature policies it names, so it is not checked
- `PL014-2` (warning) the `@verificationPolicy` of a `PlaylistEntry` is not a signature policy of the service list that refers to the playlist; `PL014-3` (warning) a signature applies only to an https URL
- `VPL001` the playlist cannot be retrieved; `VPL002` its request does not return a `2xx` status

With traversal, the MPD of each DASH service instance of an A177r5 or later service list is also retrieved, once per validation, and the `Rating` descriptors of its Adaptation Sets (and their `ContentComponent`s, ISO/IEC 23009-1 clause 5.8.4.4) are compared with the `ParentalRating` of the service (issue #238, A177r8 clause 4.4). `ParentalRating` gives minimum ages, so it is compared with the DVB-DASH scheme `urn:dvb:iptv:rating:2014`, whose value is the minimum age encoded as in ETSI EN 300 468: the age less 3, so `12` is a minimum age of 15 (ETSI TS 103 285 clause 9.1.2.3):
- `SI241` an Adaptation Set has a `Rating`, but the service has no `ParentalRating`
- `SI242` (warning) a rating scheme other than `urn:dvb:iptv:rating:2014`, which `ParentalRating` cannot signal
- `SI243` a `MinimumAge` (for its countries, or for all) is lower than the highest minimum age of the MPD
- `SI244` (warning) the Adaptation Sets do not all signal the same rating schemes
- `SI245` (warning) a value of `urn:dvb:iptv:rating:2014` that is not a minimum age (`1` to `15`), which is not compared
- `SI246` (information) the MPD cannot be retrieved, or is not an MPD, so its ratings are not compared

`@verificationPolicy` is allowed on a `PlaylistEntry` from A177r8bis (`dvbi-types:uriWithVerificationPolicy`). The A177r8 schema the validator uses does not allow it yet, so it is also reported as an XSD error (`PL005`).

#### XML AIT validation endpoints

`<server>/validate_ait?url=<xml_ait_url>&role=<role>` gives the validation results of the XML AIT in the "url"-parameter as HTML, same format as the /check validation. `<server>/validate_ait_json?url=<xml_ait_url>&role=<role>` gives them as JSON, in the same format as `/validate_sl_json` (with `results=all` for the complete results). Both also accept a POST request with the XML AIT in the request body with content type "application/xml". On the /check form, choose **XML AIT** and how it is used.

An XML AIT in the `urn:dvb:mhp:2026` namespace (the ETSI version, also in the electronic attachments of the A177r8 second edition) or the older `urn:dvb:mhp:2009` namespace (ETSI TS 102 809 v1.2.1 and v1.3.1) is checked against its schema, in `packages/validator/schemas/ts102809/`. The rules of A177 depend on how the AIT is used, given by `<role>`:

- `linked` (the default) - the application of a service, service instance or service list, signalled in a `<RelatedMaterial>` (A177r8 clause 5.2.3)
- `deeplink` - a content deep-linked XML AIT, from `<OnDemandProgram><ProgramURL>` or a restart link (A177r8 clause 5.2.4.3)
- `template` - a Template XML AIT, from `<OnDemandProgram><AuxiliaryURL>`, a restart link or a box set (A177r8 clause 5.2.4.4)

The codes:
- `AIT001` the document is not well formed; `AIT002` the root element is not `<ServiceDiscovery>`; `AIT003` it has no namespace; `AIT004` the namespace is not supported
- `AIT005:2009`, `AIT005:2026` the document is not valid against the schema of its namespace. In `urn:dvb:mhp:2026`, which has `attributeFormDefault="qualified"`, the attributes defined by the XML AIT schema itself are namespace qualified, e.g. `<mhp:applicationLocation mhp:verificationPolicy="...">`
- `AIT006a` (warning, suppressed for the market `DE`) the AIT uses the old schema `urn:dvb:mhp:2009`, which is replaced by `urn:dvb:mhp:2026`; `AIT006b` (warning) the schema is a draft
- `AIT009` the role is not one of those above
- `AIT010` (information) an application is of a type that a DVB-I client does not run: only `application/vnd.hbbtv.xhtml+xml`, `text/html` and `application/xhtml+xml` are run (A177r8 clause 5.2.4.1, 5.2.4.2)
- `AIT011` (information) the deep link says that the content is not available to the device (`application/vnd.dvbi.non`, A177r8 clause 5.2.4.2); `AIT012` (warning) `application/vnd.dvbi.non` in an AIT that is not a deep link
- `AIT013` (warning) the AIT has no application that a DVB-I client can run, so the service or content is shown as unavailable
- `AIT014` (warning) two applications have the same type, `<mhpVersion>` and `<priority>`, so the client's choice between them is ambiguous (A177r8 clause 5.2.4.2)
- `AIT015` the applications of a deep link or template do not all have the same `<orgId>` and `<appId>` (A177r8 clause 5.2.4.3, 5.2.4.4.1)
- `AIT016` an HTTP transport's `<URLBase>` is not an HTTP or HTTPS URL; `AIT017` `<URLBase>` followed by `<applicationLocation>` is not a valid URL (A177r8 clause 5.2.4.3)
- `AIT018` (information) an application has no HTTP transport, so it cannot be launched from broadband
- `AIT019` (warning) the launch location uses a query parameter that the client appends as a contextual parameter, `regionID[]` or `lloc` (A177r8 clause 5.2.4.3, 5.2.4.4.6)
- `AIT024` (warning) an HbbTV application has no `<mhpVersion>`, so its platform profile cannot be determined (A177r8 clause 5.2.4.2); `AIT025` (warning) its version is not one of 1.1.1 to 1.8.1; `AIT026` (warning) its application profile uses bits other than `0x0001` and `0x0002` (ETSI TS 102 796 v1.8.1 clause 7.2.3.1)
- `AIT027-1` (information) the launch location has a signature policy (`<applicationLocation mhp:verificationPolicy>`, `urn:dvb:mhp:2026`), but the AIT was not reached from a service list, so it is not checked; `AIT027-2` (warning) the policy is not defined by the service list that refers to the AIT; `AIT027-3` (warning) the launch location is not an `https` URL
  When the referring service list defines the policy (with `aits`), the response of each launch location (`<URLBase>` followed by `<applicationLocation>`) is retrieved once and checked against it, as for any other reference with a signature policy (A177r8 clause 7.6.2.1): its `X-JWS-Signature` (`JWS001` to `JWS010`, when response signatures are checked) and the certificate chain of its server (when connection certificates are checked). The findings are on the `<applicationLocation>`, with the results of the AIT. The launch location is requested with the validator's own `User-Agent` and without the query parameters that a client adds (A177r8 clause 5.2.3.2.5), so a server that answers a DVB-I client differently may give a different result.

The XML AITs that service lists and content guides refer to are also validated when the request asks for it: **Validate referenced XML AITs** on the /check form (for service lists, registries and content guides), or `aits=true` in the query of a `GET` or a `POST` to the `/validate_sl`, `/validate_cg` and `/validate_slr` endpoints. It is off by default, as every On Demand programme can refer to its own AIT. The role comes from the element that refers to the AIT:

- `linked`: the `<MediaUri contentType="application/vnd.dvb.ait+xml">` of a linked application in a service list
- `deeplink`: `<OnDemandProgram><ProgramURL>`, and the `<MediaUri>` of a restart link
- `template`: `<OnDemandProgram><AuxiliaryURL>`, the `<AuxiliaryURI>` of a restart link, and the `<AuxiliaryURI>` of a box set's Template AIT

Both URLs of a restart link (A177r8 clause 6.5.5.3) are XML AITs, so when `@contentType` is omitted from its `<MediaUri>` or `<AuxiliaryURI>`, as in A177r8 figure 11, `application/vnd.dvb.ait+xml` is assumed, with the warning `RR004`. Another `@contentType` is an error, `RR005`, and that URL is not validated as an AIT.

Each AIT URL is validated once in a validation (a repeat is counted against the first reference), and counts as a traversed document against the limits of traversal. An AIT whose reference also has a content digest (`@integrity`) or a signature policy (`@verificationPolicy`) is retrieved once for all of these checks. Its results are with those of the referring document, like those of a traversed document. A referenced AIT also has the following, and so does an AIT given by URL for `AIT020` and `AIT021` (issue #172; not one that is POSTed):
- `AIT020` (warning) the response's `Content-Type` is not `application/vnd.dvb.ait+xml` (A177r8 clause 5.2.4.1)
- `AIT021` (information) a Template XML AIT has neither an `Expires` header nor `Cache-Control: max-age`, so a client assumes that it expires 24 hours after it is retrieved (A177r8 clause 5.2.4.4.5)
- `AIT029` (information) an application of a service provider (`LinkedApplicationCS:2019:3`) or service list (`4.1`, `4.2`, `4.3`) application has no `<icon>`, which it may have (A177r8 clause 5.2.3.1)
- `AIT030` the AIT cannot be retrieved; `AIT031` its request does not return a `2xx` status

#### Image validation endpoints

`<server>/validate_image?url=<image_url>` validates one image (issue #203), with the rules for the images of a document ([Image checks](#image-checks)), and gives the findings and the characteristics of the image as HTML. `<server>/validate_image_json?url=<image_url>` gives them as JSON, in the same format as `/validate_sl_json`, with the characteristics in `images` ([Image details](#image-details)). Both are only a `GET`: another method is answered with `405`. On the /check form, choose **Image**, and give the URL of the image or upload a file.

An uploaded image is only possible on the form. It has no response, so that is not checked, and it cannot be requested at another width, so the scaling is not checked (`IMG023`, information, when it is asked for). If **Requested from** is the URL the image was requested with, which is not retrieved, its `w` is checked as below (`IMG017`, `IMG010`).

The parameters, all optional except `url`:
- `url`: the http(s) URL of the image, percent-encoded
- `images`: `yes` (the default), `scaled`, `colour` or `scaled-colour`, as for a document. `no` is refused
- `contentType`: the `MediaUri@contentType` that the image is signalled with, e.g. `image/png` (`IMG003`, `IMG005`)
- `image_variant`: the image variant that the image is for, one of table 8 of A177r8 clause 5.2.8.2.1 (`IMV004` to `IMV009`, see [Image variants](#image-variants))
- `market`: the market to validate for (see [Markets](#markets)), with the settings of the latest A177 revision that it permits
- `ua_revision`: the A177 revision in the User-Agent of the request for the image (see [User-Agent](#user-agent))
- `kind`: the kind of image, `serviceListLogo`, `serviceLogo`, `contentGuideSourceLogo` or `promotionalStillImage`, for the size and aspect ratio of the market (`IMG020`, `IMG021`, `IMG024`). Sizes are only checked with a market
- `results`, `nested` and `depth`, for the JSON results

A value that is not valid, a repeated parameter or any other parameter is answered with `400`, and the image is not retrieved. A parameter of the image's URL that is not percent-encoded (`&` as `%26`) would otherwise be lost.

**The width of the URL.** `w=<width>` is the only query parameter that A177 defines for an image request (A177r8 clause 5.2.8.2.2). Any others are sent as they are. When the URL of the image has a `w`:
- `IMG017` it is not a positive whole number, or is given more than once. The image is still requested and checked
- `IMG010` the image returned does not have that width
- `IMG011` (warning) the server answered `400 Bad Request`: it does not support the width
- with `images=scaled`, the image is also requested without `w`, to check that the format and aspect ratio are kept (`IMG012`, `IMG013`). When that image cannot be retrieved, they are not checked, with `IMG011`
- the size that a market requires is not checked, as it is for the image at the URL that is signalled

Without a `w`, `images=scaled` requests the image at half its width, as for a document.

- `IMG022` (information) the dimensions and file size were not checked against the market: the market has none for the `kind` (Germany has them for `serviceLogo` and `promotionalStillImage` only), the `kind` is not given, or the URL has a `w`

#### Health

`<server>/healthz` answers `200` with `ok` when the server is ready, and `503` with `starting` until the service list registry has been read, or `stopping` while it shuts down. It is not written to the request log.

#### Crawlers

`<server>/robots.txt`, of both servers, asks crawlers not to request `/check`, `/validate_*`, `/query`, `/reload`, `/stats` and `/langs`, as following a link to one can start a validation or reload the registry. `/markets` can be indexed. Only well-behaved crawlers follow it: for the others, see [Spam blocker](#spam-blocker).

#### Security headers

Every response has the standard security headers (`helmet`), and this content security policy:

```
default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'self'; form-action 'self'; frame-ancestors 'self'; base-uri 'none'
```

The pages load their stylesheet and script from `<server>/ui/validator.css` and `<server>/ui/validator.js`, and have no inline scripts or styles. The policy has no `upgrade-insecure-requests`, so a validator served over HTTP only still works. There is no `Strict-Transport-Security` header, and `Cross-Origin-Resource-Policy` is `cross-origin`, so the endpoints can be used from other origins.

## Acknowledgements

The development of this repository is carried out with [Claude](https://claude.com/claude-code), an AI assistant by Anthropic. It began in 2026 with a code review and the fixes that came out of it: output escaping, a single fetch policy for retrieved documents, resource clean-up, schema validator reuse, TypeScript and CI checks, and Docker and server start-up fixes.

Claude now takes part in every aspect of the ongoing development:
- the analysis of the A177 specification and of related profiles, such as the DTVP DVB-I Implementation Profile for Germany
- the design and implementation of new checks, for example markets, traversal and schedule coverage, XML AIT validation, image variants and pagination
- the test suite
- the runs on real service lists, such as the DTVP/BMT test cases
- the documentation
- the records kept in the GitHub issues

The direction of the work, the decisions and the acceptance of every change remain with the maintainer.

*Copyright (c) 2021-2026, Paul Higgs*<br/>
*All rights reserved*