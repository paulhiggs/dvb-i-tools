# syntax=docker/dockerfile:1@sha256:572cebbc2b15e6f84c077742952674889cb63cd5e9b80abdffcbe587b6f19183
#
# dvb-i-tools: the DVB-I validators and service list registry (all-in-one.ts, or csr.ts)
#
# The image runs as the unprivileged user node, with the program owned by root so that the server cannot change it, and
# keeps the data of a container in the volume /data (issue #297):
#   /data/logs  the request log (files.logs)
#   /data/arch  the archive of the documents validated (files.archive)
#   /data/tls   the key and certificate of the HTTPS server (server.tls): a deployment mounts its own, or the entrypoint makes
#               a self-signed one when the container starts (never in the image, so no two containers share a key)
# The folders that the program uses by default are links to these, so a deployment's all-in-one.local.json, mounted beside
# all-in-one.json, can still choose others. Renovate pins the base image to a digest (renovate.json).
FROM node:26-slim@sha256:a74d637856659a6f5bb7e8e815a0c9c0be1901711ae0d0279c1e8a53e8d0c27e

ENV NODE_ENV=production
# the packages of packages/ are run from their TypeScript sources, the "source" condition of their exports (issue #313)
ENV NODE_OPTIONS=--conditions=source
WORKDIR /usr/src/app

# openssl, for the self-signed certificate that the entrypoint makes when no key and certificate are given
RUN apt-get update \
	&& apt-get install -y --no-install-recommends openssl \
	&& rm -rf /var/lib/apt/lists/*

# the runtime dependencies only, as package-lock.json gives them (the TypeScript sources run through Node's type stripping),
# with the packages of packages/ (npm workspaces), which are linked in node_modules, so their package.json files are needed.
# They are installed before the sources are copied, so that a change to the sources does not install them again. npm (and
# corepack, in an image that has it) is then removed, as the server never runs it: its own dependencies are not the
# validator's, and they would be vulnerabilities of the image that no update of the validator could fix
COPY package.json package-lock.json ./
COPY packages/common/package.json packages/common/
COPY packages/validator/package.json packages/validator/
COPY packages/slepr/package.json packages/slepr/
RUN --mount=type=cache,target=/root/.npm npm ci --omit=dev \
	&& rm -rf /usr/local/lib/node_modules/npm /usr/local/lib/node_modules/corepack \
	&& rm -f /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack

# the program: .dockerignore lists the files that are copied
COPY . .
COPY --chmod=0755 docker/entrypoint.sh /usr/local/bin/dvbi-entrypoint

RUN mkdir -p /data/logs /data/arch /data/tls \
	&& chown -R node:node /data \
	&& ln -s /data/logs logs \
	&& ln -s /data/arch arch \
	&& ln -s /data/tls/selfsigned.key selfsigned.key \
	&& ln -s /data/tls/selfsigned.crt selfsigned.crt
VOLUME /data

USER node

# HTTP (redirects to HTTPS when there is a key and certificate) and HTTPS
EXPOSE 3030 3031
# ready once the service list registry has been read, and not ready while shutting down (/healthz)
HEALTHCHECK --interval=30s --timeout=5s --start-period=60s --start-interval=5s CMD ["node", "docker/healthcheck.ts"]

ENTRYPOINT ["dvbi-entrypoint"]
# exec form, and the entrypoint ends with exec, so node runs as PID 1 and receives stop signals directly (SIGTERM shuts down
# gracefully)
CMD ["node", "all-in-one.ts"]
