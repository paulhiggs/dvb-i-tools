#!/bin/sh
#
# check.sh
#
#  DVB-I-tools
#  Copyright (c) 2026, Paul Higgs
#  BSD-2-Clause license, see LICENSE.txt file
#
# checks that each commit of a pull request is signed off by its author: that its message has a Signed-off-by: trailer
# with the author's email address, which certifies the Developer Certificate of Origin (DCO.txt, CONTRIBUTING.md). Merge
# commits are not checked. Run by the DCO workflow (.github/workflows/dco.yml), and locally before a push:
#
#   tools/dco/check.sh origin/main HEAD
#
set -eu

[ $# -eq 2 ] || {
	echo "usage: $0 <base> <head>" >&2
	exit 2
}
base=$1
head=$2

lower() { tr '[:upper:]' '[:lower:]'; }

unsigned=0
checked=0
for commit in $(git rev-list --no-merges "$base..$head"); do
	checked=$((checked + 1))
	email=$(git show -s --format=%ae "$commit" | lower)
	signoffs=$(git show -s --format='%(trailers:key=Signed-off-by,valueonly)' "$commit" | lower)
	case "$signoffs" in
	*"<$email>"*) ;;
	*)
		unsigned=$((unsigned + 1))
		echo "::error::commit $(git show -s --format='%h "%s"' "$commit") is not signed off by its author <$email>: add Signed-off-by with git commit -s (see CONTRIBUTING.md)"
		;;
	esac
done

if [ $unsigned -gt 0 ]; then
	echo "$unsigned of $checked commits are not signed off: git rebase --signoff $base signs them off, then push again"
	exit 1
fi
echo "$checked of $checked commits are signed off by their authors"
