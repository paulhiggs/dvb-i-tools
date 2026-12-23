#!/bin/sh
#
# entrypoint.sh
#
#  DVB-I-tools
#  Copyright (c) 2026, Paul Higgs
#  BSD-2-Clause license, see LICENSE.txt file
#
# The entrypoint of the Docker image (issue #297): it prepares the data folders of the container, makes a self-signed key and
# certificate for the HTTPS server when the deployment has not given one, then runs the command (by default node all-in-one.ts)
# in its place, so that node receives the stop signals.
#
# SELF_SIGNED_TLS=false  makes no key and certificate: without one given in /data/tls, the server only serves HTTP, e.g.
#                        behind a reverse proxy that terminates TLS
#
# A key and certificate made here are marked (.self-signed), and are made again when the certificate expires within 7 days. A
# key and certificate that the deployment gives are never changed.
set -eu

TLS=/data/tls
# the folders exist in the image's volume, but not in an empty folder bind-mounted as /data
mkdir -p /data/logs /data/arch "$TLS" 2>/dev/null || true

self_signed() {
	if (umask 077 && openssl req -x509 -nodes -days 365 -newkey rsa:2048 -keyout "$TLS/selfsigned.key" -out "$TLS/selfsigned.crt" \
		-subj "/CN=localhost" -addext "subjectAltName=DNS:localhost,IP:127.0.0.1" >/dev/null 2>&1); then
		touch "$TLS/.self-signed"
		echo "dvbi-entrypoint: $1 a self-signed certificate for the HTTPS server in $TLS"
	else
		echo "dvbi-entrypoint: cannot make a self-signed certificate in $TLS, so the server only serves HTTP"
	fi
}

if [ "${SELF_SIGNED_TLS:-true}" = "true" ]; then
	if [ ! -e "$TLS/selfsigned.key" ]; then
		self_signed "made"
	elif [ -e "$TLS/.self-signed" ] && ! openssl x509 -checkend 604800 -noout -in "$TLS/selfsigned.crt" >/dev/null 2>&1; then
		self_signed "renewed"
	fi
fi

exec "$@"
