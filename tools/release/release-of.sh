#!/bin/sh
#
# release-of.sh
#
#  DVB-I-tools
#  Copyright (c) 2026, Paul Higgs
#  BSD-2-Clause license, see LICENSE.txt file
#
# Says what the commit that is checked out releases, from its versions and the tags of the repository: sh tools/release/release-of.sh
#
# It prints two lines, for $GITHUB_OUTPUT:
#   server=true|false    a release of the server (v<version>, made by docker-publish.yml)
#   packages=true|false  a release of one or more npm packages (<name>@<version>, made by packages.yml)
# A version is released by this commit when its tag does not exist yet, or is this commit: the tag of a package can be made
# while docker-publish.yml runs, and a workflow can be run again.
set -eu

cd "$(git rev-parse --show-toplevel)"
head=$(git rev-parse HEAD)
# read once, so that a failure to read the tags stops here, and is not taken for a tag that does not exist
tags=$(git ls-remote --tags origin)

released_here() {
	commit=$(printf '%s\n' "$tags" | awk -v ref="refs/tags/$1" '$2 == ref { print $1 }')
	[ -z "$commit" ] || [ "$commit" = "$head" ]
}

server=false
if released_here "v$(node -p "require('./package.json').version")"; then server=true; fi

packages=false
for file in packages/*/package.json; do
	if released_here "$(node -p "const p = require('./$file'); p.name + '@' + p.version")"; then packages=true; fi
done

echo "server=$server"
echo "packages=$packages"
