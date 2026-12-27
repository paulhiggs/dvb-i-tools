#!/bin/sh
#
# archive.sh
#
#  DVB-I-tools
#  Copyright (c) 2026, Paul Higgs
#  BSD-2-Clause license, see LICENSE.txt file
#
# Makes the archives of a release (issue #297): sh tools/release/archive.sh <folder>
#
# The archives hold the files that the server needs, which are those that .dockerignore copies into the image, and the
# README and EXAMPLE_USE documents, and dvb-i-tools.service for systemd. They are made with git archive from the commit that is checked out, so nothing that is
# not committed (local settings files, specification drafts, logs, keys) can be in them, and the testsuite submodule is not.
# Each archive has the folder dvb-i-tools-<version>/, and <folder>/SHA256SUMS gives the checksum of each.
set -eu

OUT=${1:?usage: archive.sh <folder>}
cd "$(git rev-parse --show-toplevel)"

VERSION=$(node -p "require('./package.json').version")
NAME="dvb-i-tools-$VERSION"

# the paths that .dockerignore allows (its lines "!<path>"), then the documentation
paths=$(sed -n 's/^!\(.*\)$/\1/p' .dockerignore | sed 's,/$,,')
[ -n "$paths" ] || {
	echo "no paths are allowed in .dockerignore" >&2
	exit 1
}
paths="$paths README.md EXAMPLE_USE.md dvb-i-tools.service"

mkdir -p "$OUT"
# shellcheck disable=SC2086 # the paths are split into arguments on purpose
git archive --format=tar.gz --prefix="$NAME/" -o "$OUT/$NAME.tar.gz" HEAD -- $paths
# shellcheck disable=SC2086
git archive --format=zip --prefix="$NAME/" -o "$OUT/$NAME.zip" HEAD -- $paths

(cd "$OUT" && sha256sum "$NAME.tar.gz" "$NAME.zip" >SHA256SUMS)
echo "$OUT/$NAME.tar.gz"
echo "$OUT/$NAME.zip"
