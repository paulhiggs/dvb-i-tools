#!/bin/sh
#
# smoke-test.sh
#
#  DVB-I-tools
#  Copyright (c) 2026, Paul Higgs
#  BSD-2-Clause license, see LICENSE.txt file
#
# Tests a built image of dvb-i-tools (issue #297), as the workflow does before it publishes one: sh docker/smoke-test.sh <image>
#
# - the image has no key or certificate of its own, and no npm
# - a container runs read-only, without capabilities, as a user that is not root, becomes healthy, and makes its own
#   self-signed certificate: /healthz over HTTPS, HTTP redirects to HTTPS, and a service list sent to /validate_sl_json is
#   validated without findings
# - with SELF_SIGNED_TLS=false, a container serves HTTP only, and becomes healthy
# - docker stop shuts the server down gracefully (exit status 0) within the 10 seconds that docker stop waits
set -eu

IMAGE=${1:?usage: smoke-test.sh <image>}
NAME=dvbi-smoke-$$
HTTP=13030
HTTPS=13031
HTTP_ONLY=13040

fail() {
	echo "FAILED: $*" >&2
	exit 1
}

cleanup() {
	for c in "$NAME" "$NAME-http"; do
		if docker inspect "$c" >/dev/null 2>&1; then
			echo "--- logs of $c" >&2
			docker logs "$c" >&2 2>&1 || true
			docker rm -f "$c" >/dev/null 2>&1 || true
		fi
	done
}
trap cleanup EXIT

# waits until the container is healthy, for at most 2 minutes
healthy() {
	i=0
	while [ $i -lt 60 ]; do
		[ "$(docker inspect -f '{{.State.Running}}' "$1")" = "true" ] || fail "the container $1 stopped"
		[ "$(docker inspect -f '{{.State.Health.Status}}' "$1")" = "healthy" ] && return 0
		i=$((i + 1))
		sleep 2
	done
	fail "the container $1 did not become healthy"
}

echo "the image has no key or certificate"
docker run --rm --entrypoint sh "$IMAGE" -c 'test ! -e /data/tls/selfsigned.key && test ! -e /data/tls/selfsigned.crt' || fail "the image has a key or certificate"

echo "the image has no npm"
docker run --rm --entrypoint sh "$IMAGE" -c 'test ! -e /usr/local/lib/node_modules/npm && ! command -v npm && ! command -v npx' >/dev/null || fail "the image has npm"

echo "a read-only container without capabilities becomes healthy"
docker run -d --name "$NAME" --read-only --tmpfs /tmp --cap-drop ALL --security-opt no-new-privileges -p "$HTTP:3030" -p "$HTTPS:3031" "$IMAGE" >/dev/null
healthy "$NAME"

echo "it runs as a user that is not root"
[ "$(docker exec "$NAME" id -u)" != "0" ] || fail "the server runs as root"

echo "it made its own self-signed certificate"
docker exec "$NAME" test -e /data/tls/.self-signed || fail "no self-signed certificate was made"

echo "/healthz over HTTPS"
[ "$(curl -sk "https://127.0.0.1:$HTTPS/healthz")" = "ok" ] || fail "/healthz over HTTPS is not ok"

echo "HTTP redirects to HTTPS"
code=$(curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:$HTTP/check")
[ "$code" = "302" ] || fail "HTTP answered $code instead of redirecting"

echo "a service list is validated"
result=$(curl -sk -X POST -H "Content-Type: application/xml" "https://127.0.0.1:$HTTPS/validate_sl_json?images=no" --data-binary \
	'<?xml version="1.0" encoding="UTF-8"?><ServiceList xmlns="urn:dvb:metadata:servicediscovery:2026" id="tag:dvb.org,2026:A177r8" version="1" xml:lang="en"><StandardVersion>urn:dvb:metadata:dvbi:standardversion:8</StandardVersion><Name>Smoke test</Name><ProviderName>Smoke test</ProviderName></ServiceList>')
case "$result" in
'{"fatals":0,"errors":0,'*) ;;
*) fail "unexpected validation result: $result" ;;
esac

echo "docker stop shuts down gracefully"
started=$(date +%s)
docker stop "$NAME" >/dev/null
took=$(($(date +%s) - started))
status=$(docker inspect -f '{{.State.ExitCode}}' "$NAME")
[ "$status" = "0" ] || fail "the server exited with $status"
[ "$took" -lt 10 ] || fail "docker stop took $took seconds"
docker rm "$NAME" >/dev/null

echo "with SELF_SIGNED_TLS=false, it serves HTTP only"
docker run -d --name "$NAME-http" --read-only --tmpfs /tmp --cap-drop ALL -e SELF_SIGNED_TLS=false -p "$HTTP_ONLY:3030" "$IMAGE" >/dev/null
healthy "$NAME-http"
[ "$(curl -s "http://127.0.0.1:$HTTP_ONLY/healthz")" = "ok" ] || fail "/healthz over HTTP is not ok"

echo "all the smoke tests passed"
