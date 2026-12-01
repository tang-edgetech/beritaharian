#!/usr/bin/env bash
# Build and restart the public site and/or the admin on the live server, from the repo root:
#   bash scripts/deploy/deploy-frontends.sh          # both
#   bash scripts/deploy/deploy-frontends.sh web      # only the public site
#
# Each app runs under cPanel "Setup Node.js App" with its folder (web/ or admin/) as the application
# root and server.js as the startup file. Their .env.local files must already be on the server.
# Run the cPanel "source .../activate" line first so the right Node version is on the path.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$ROOT"
APPS=("${@:-web admin}")
read -r -a APPS <<< "${APPS[*]}"

echo "› Getting the latest code"
git pull --ff-only

echo "› Installing packages"
npm ci --no-audit --no-fund

export NEXT_PUBLIC_RELEASE="${NEXT_PUBLIC_RELEASE:-$(git rev-parse --short HEAD)}"

for app in "${APPS[@]}"; do
  if [ ! -f "$app/.env.local" ]; then
    echo "$app/.env.local is missing. Copy $app/.env.example and fill it in first." >&2
    exit 1
  fi
  echo "› Building $app ($NEXT_PUBLIC_RELEASE)"
  npm run "build:$app"
  echo "› Restarting $app"
  mkdir -p "$app/tmp" && touch "$app/tmp/restart.txt"
done

echo "Done. Open the site and admin to check they load."
