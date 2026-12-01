#!/usr/bin/env bash
# Update the API on the live server (cPanel Terminal or SSH), from the repo root:
#   bash scripts/deploy/deploy-api.sh
#
# Pulls the latest code, installs PHP packages, runs new migrations and rebuilds the caches.
# The site shows a short "back soon" page while migrations run; staff can still get in with the secret link printed below.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$ROOT"
PHP="${PHP:-php}"
COMPOSER="${COMPOSER:-composer}"

echo "› Getting the latest code"
git pull --ff-only

cd backend
if [ ! -f .env ]; then
  echo "backend/.env is missing. Copy .env.example to .env and fill it in first." >&2
  exit 1
fi

SECRET="$(head -c 16 /dev/urandom | od -An -tx1 | tr -d ' \n')"
echo "› Pausing the API (staff can bypass at /$SECRET)"
$PHP artisan down --retry=30 --secret="$SECRET" || true
trap '$PHP artisan up' EXIT

echo "› Installing PHP packages"
$COMPOSER install --no-dev --optimize-autoloader --no-interaction

echo "› Updating the database"
$PHP artisan migrate --force

echo "› Rebuilding caches"
$PHP artisan optimize:clear
$PHP artisan config:cache
$PHP artisan route:cache
$PHP artisan event:cache
$PHP artisan view:cache

echo "› Restarting background workers"
$PHP artisan queue:restart

$PHP artisan up
trap - EXIT

echo "› Checking the set-up"
$PHP artisan app:launch-check || echo "Some launch checks need fixing (see the table above)."
echo "Done."
