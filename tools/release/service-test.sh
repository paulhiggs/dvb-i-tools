#!/bin/sh
#
# service-test.sh
#
#  DVB-I-tools
#  Copyright (c) 2026, Paul Higgs
#  BSD-2-Clause license, see LICENSE.txt file
#
# Tests the installation of a release as a systemd service, with the steps of README.md ("On Linux, from a release"), on a
# machine with systemd where it can use sudo, such as a GitHub runner: sh tools/release/service-test.sh <archive.tar.gz>
#
# - the archive is unpacked in /opt, its runtime dependencies installed, and /opt/dvb-i-tools linked to it
# - the system user dvb-i-tools, the settings /etc/dvb-i-tools/all-in-one.local.json (linked into the release) with a
#   self-signed key and certificate, and dvb-i-tools.service of the archive
# - the service starts, /healthz is ok over HTTPS, HTTP redirects to HTTPS (as it does with a key and certificate), a
#   service list is validated, and the request log is written in /var/lib/dvb-i-tools/logs, the only folder it can write
# - systemctl stop stops it gracefully
#
# It changes the machine (a user, /opt, /etc, a service), so it is run on a runner, not on a machine in use. Node is where
# the runner has it, so a drop-in gives ExecStart its path, as the README says for a node that is not /usr/bin/node.
set -eu

ARCHIVE=$(cd "$(dirname "${1:?usage: service-test.sh <archive.tar.gz>}")" && pwd)/$(basename "$1")
NODE=$(command -v node)
NAME=$(basename "$ARCHIVE" .tar.gz)

fail() {
	echo "FAILED: $*" >&2
	sudo systemctl status dvb-i-tools --no-pager >&2 || true
	sudo journalctl -u dvb-i-tools --no-pager -n 100 >&2 || true
	exit 1
}

echo "the release is unpacked in /opt, with its runtime dependencies"
sudo tar -xzf "$ARCHIVE" -C /opt
[ -d "/opt/$NAME" ] || fail "the archive has no $NAME folder"
(cd "/opt/$NAME" && sudo env "PATH=$PATH" npm ci --omit=dev --no-audit --no-fund >/dev/null) || fail "npm ci failed"
sudo ln -sfn "/opt/$NAME" /opt/dvb-i-tools

echo "the user, the settings and the key and certificate"
sudo useradd --system --home-dir /var/lib/dvb-i-tools --shell /usr/sbin/nologin dvb-i-tools
sudo mkdir -p /etc/dvb-i-tools/tls
sudo openssl req -x509 -nodes -days 30 -newkey rsa:2048 -subj "/CN=localhost" -keyout /etc/dvb-i-tools/tls/server.key -out /etc/dvb-i-tools/tls/server.crt 2>/dev/null
sudo chgrp dvb-i-tools /etc/dvb-i-tools/tls/server.key
sudo chmod 640 /etc/dvb-i-tools/tls/server.key
sudo tee /etc/dvb-i-tools/all-in-one.local.json >/dev/null <<'JSON'
{
	"server": { "tls": { "key": "/etc/dvb-i-tools/tls/server.key", "certificate": "/etc/dvb-i-tools/tls/server.crt" } },
	"files": { "logs": "/var/lib/dvb-i-tools/logs", "archive": "/var/lib/dvb-i-tools/arch" }
}
JSON
sudo ln -sfn /etc/dvb-i-tools/all-in-one.local.json /opt/dvb-i-tools/all-in-one.local.json

echo "the service of the release, with the path of node in a drop-in"
sudo cp /opt/dvb-i-tools/dvb-i-tools.service /etc/systemd/system/
sudo mkdir -p /etc/systemd/system/dvb-i-tools.service.d
printf '[Service]\nExecStart=\nExecStart=%s --conditions=source /opt/dvb-i-tools/all-in-one.ts\n' "$NODE" | sudo tee /etc/systemd/system/dvb-i-tools.service.d/node.conf >/dev/null
sudo systemd-analyze verify /etc/systemd/system/dvb-i-tools.service || fail "systemd-analyze verify reports the unit"
sudo systemctl daemon-reload
sudo systemctl enable --now dvb-i-tools

echo "it starts, /healthz is ok over HTTPS, and HTTP redirects to HTTPS"
i=0
until [ "$(curl -sk https://127.0.0.1:3031/healthz || true)" = "ok" ]; do
	[ "$(systemctl is-active dvb-i-tools || true)" != "failed" ] || fail "the service failed"
	i=$((i + 1))
	[ $i -lt 60 ] || fail "/healthz was not ok within 2 minutes"
	sleep 2
done
redirect=$(curl -s -o /dev/null -w "%{http_code} %{redirect_url}" http://127.0.0.1:3030/healthz)
case "$redirect" in
"302 https://"*) ;;
*) fail "HTTP does not redirect to HTTPS: $redirect" ;;
esac

echo "a service list is validated"
result=$(curl -sk -X POST -H "Content-Type: application/xml" "https://127.0.0.1:3031/validate_sl_json?images=no" --data-binary \
	'<?xml version="1.0" encoding="UTF-8"?><ServiceList xmlns="urn:dvb:metadata:servicediscovery:2026" id="tag:dvb.org,2026:A177r8" version="1" xml:lang="en"><StandardVersion>urn:dvb:metadata:dvbi:standardversion:8</StandardVersion><Name>Service test</Name><ProviderName>Service test</ProviderName></ServiceList>')
case "$result" in
'{"fatals":0,"errors":0,'*) ;;
*) fail "unexpected validation result: $result" ;;
esac

echo "it runs as dvb-i-tools, and writes only to /var/lib/dvb-i-tools"
[ "$(ps -o uid= -p "$(systemctl show -p MainPID --value dvb-i-tools)" | tr -d " ")" = "$(id -u dvb-i-tools)" ] || fail "the server does not run as dvb-i-tools"
sudo test -s /var/lib/dvb-i-tools/logs/access.log || fail "the request log is not in /var/lib/dvb-i-tools/logs"
sudo -u dvb-i-tools test -w /opt/dvb-i-tools/ && fail "the user can write to the release"
[ -z "$(sudo find "/opt/$NAME" -newer /etc/dvb-i-tools/all-in-one.local.json -type f -not -path '*/node_modules/*' -print -quit)" ] || fail "the server wrote to the release"

echo "systemctl stop stops it gracefully"
sudo systemctl stop dvb-i-tools
[ "$(systemctl show -p Result --value dvb-i-tools)" = "success" ] || fail "the service did not stop cleanly"
[ "$(systemctl show -p ExecMainStatus --value dvb-i-tools)" = "0" ] || fail "the server exited with $(systemctl show -p ExecMainStatus --value dvb-i-tools)"

echo "it is uninstalled as the README says, which keeps the settings and the data"
sudo systemctl disable --now dvb-i-tools
sudo rm -rf /etc/systemd/system/dvb-i-tools.service /etc/systemd/system/dvb-i-tools.service.d
sudo systemctl daemon-reload
sudo rm -rf /opt/dvb-i-tools /opt/dvb-i-tools-*
[ "$(systemctl list-unit-files dvb-i-tools.service --no-legend | wc -l)" = "0" ] || fail "the unit is still installed"
[ -e /opt/dvb-i-tools ] && fail "the release is still in /opt"
sudo test -s /var/lib/dvb-i-tools/logs/access.log || fail "the logs were not kept"
sudo test -s /etc/dvb-i-tools/all-in-one.local.json || fail "the settings were not kept"
sudo rm -rf /etc/dvb-i-tools /var/lib/dvb-i-tools
sudo userdel dvb-i-tools
id dvb-i-tools >/dev/null 2>&1 && fail "the user is still there"

echo "all the service tests passed"
