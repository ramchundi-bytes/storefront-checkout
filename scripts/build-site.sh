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
node -e 'const [sha, message] = process.argv.slice(1); process.stdout.write(JSON.stringify({ sha, message: message.split("\n")[0].slice(0, 120), deployedAt: new Date().toISOString() }))' "$short" "$message" > _site/version.json
echo "Built _site for $short"
