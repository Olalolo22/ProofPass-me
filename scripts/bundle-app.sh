#!/usr/bin/env bash
# Rebuilds app/vendor/cosmjs.js from the CosmJS versions locked in scripts/package-lock.json.
# Run `npm ci` in scripts/ first. Needs esbuild (npx downloads it if missing).
set -euo pipefail
cd "$(dirname "$0")/.."
NODE_PATH="$PWD/scripts/node_modules" npx -y esbuild@0.28.2 app/src/cosmjs-entry.mjs \
  --bundle --format=esm --platform=browser --minify --legal-comments=eof \
  --outfile=app/vendor/cosmjs.js --log-level=warning
sha256sum app/vendor/cosmjs.js
