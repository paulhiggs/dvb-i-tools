#!/bin/sh
#
# archive-test.sh
#
#  DVB-I-tools
#  Copyright (c) 2026, Paul Higgs
#  BSD-2-Clause license, see LICENSE.txt file
#
# Tests the archive of a release (issue #297) as an operator would use it: sh tools/release/archive-test.sh <archive.tar.gz>
#
# - it unpacks into one folder, dvb-i-tools-<version>/, without the testsuite or the development files
# - npm ci --omit=dev installs its runtime dependencies from its package-lock.json
# - node all-in-one.ts starts from it, without --conditions=source (all-in-one.ts adds the condition), serves HTTP only (the archive has no key or certificate), and /healthz is ok
# - a service list sent to /validate_sl_json is validated without findings
# - SIGTERM shuts the server down gracefully (exit status 0)
set -eu

ARCHIVE=$(cd "$(dirname "${1:?usage: archive-test.sh <archive.tar.gz>}")" && pwd)/$(basename "$1")
PORT=13050
WORK=$(mktemp -d)
SERVER=

fail() {
	echo "FAILED: $*" >&2
	exit 1
}

cleanup() {
	[ -n "$SERVER" ] && kill "$SERVER" 2>/dev/null || true
	[ -f "$WORK/server.log" ] && { echo "--- server log" >&2; cat "$WORK/server.log" >&2; }
	rm -rf "$WORK"
}
trap cleanup EXIT

echo "the archive unpacks into one folder"
tar -xzf "$ARCHIVE" -C "$WORK"
[ "$(ls "$WORK" | wc -l)" -eq 1 ] || fail "the archive has more than one top-level entry"
APP=$(echo "$WORK"/dvb-i-tools-*)
[ -d "$APP" ] || fail "the archive has no dvb-i-tools-<version> folder"

echo "it has what the server needs, and not the testsuite or development files"
for f in all-in-one.ts csr.ts package.json package-lock.json lib packages/common/lib packages/common/res packages/validator/lib packages/validator/schemas packages/validator/res packages/validator/markets.json registries/slepr-main.xml packages/slepr/lib LICENSE.txt README.md dvb-i-tools.service; do
	[ -e "$APP/$f" ] || fail "$f is not in the archive"
done
for f in testsuite tools .github CLAUDE.md COVERAGE.md tsconfig.json eslint.config.js; do
	[ ! -e "$APP/$f" ] || fail "$f is in the archive"
done
[ -z "$(find "$APP" -name '*.local.json' -o -name '*.key' -o -name '*.crt')" ] || fail "the archive has local settings, a key or a certificate"

echo "npm ci --omit=dev installs its dependencies"
(cd "$APP" && npm ci --omit=dev --no-audit --no-fund >"$WORK/npm.log" 2>&1) || {
	cat "$WORK/npm.log" >&2
	fail "npm ci failed"
}

echo "the server starts, and /healthz is ok"
(cd "$APP" && exec node all-in-one.ts --port "$PORT" --sport $((PORT + 1)) >"$WORK/server.log" 2>&1) &
SERVER=$!
i=0
until [ "$(curl -s "http://127.0.0.1:$PORT/healthz" || true)" = "ok" ]; do
	kill -0 "$SERVER" 2>/dev/null || fail "the server stopped"
	i=$((i + 1))
	[ $i -lt 60 ] || fail "/healthz was not ok within 2 minutes"
	sleep 2
done

echo "a service list is validated"
result=$(curl -s -X POST -H "Content-Type: application/xml" "http://127.0.0.1:$PORT/validate_sl_json?images=no" --data-binary \
	'<?xml version="1.0" encoding="UTF-8"?><ServiceList xmlns="urn:dvb:metadata:servicediscovery:2026" id="tag:dvb.org,2026:A177r8" version="1" xml:lang="en"><StandardVersion>urn:dvb:metadata:dvbi:standardversion:8</StandardVersion><Name>Release test</Name><ProviderName>Release test</ProviderName></ServiceList>')
case "$result" in
'{"fatals":0,"errors":0,'*) ;;
*) fail "unexpected validation result: $result" ;;
esac

echo "SIGTERM shuts it down gracefully"
kill -TERM "$SERVER"
status=0
wait "$SERVER" || status=$?
SERVER=
[ "$status" = "0" ] || fail "the server exited with $status"

echo "all the archive tests passed"
