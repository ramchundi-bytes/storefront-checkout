#!/usr/bin/env bash
# Builds the storefront status board into _site/. Each release's code lives in its own folder,
# so an open board picks up a new release without a reload.
set -euo pipefail
sha="${1:-local}"
short="${sha:0:7}"
message="${2:-local build}"
rm -rf _site
mkdir -p "_site/app-$short"
cp index.html _site/
cp -r board _site/
cp src/*.js "_site/app-$short/"
# A merged pull request shows as its title and number ("Simplify discount rounding (#33)"), not "Merge pull request #33 from …".
node -e '
const [sha, message] = process.argv.slice(1);
const lines = message.split("\n");
const merge = lines[0].match(/^Merge pull request #(\d+) from /);
const title = merge ? `${lines.slice(1).find(l => l.trim()) ?? lines[0]} (#${merge[1]})` : lines[0];
process.stdout.write(JSON.stringify({ sha, message: title.trim().slice(0, 120), deployedAt: new Date().toISOString() }));
' "$short" "$message" > _site/version.json
echo "Built _site for $short"
