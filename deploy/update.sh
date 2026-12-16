#!/usr/bin/env bash
# Puts the latest version from GitHub online, on the VPS.
#
#   sudo bash /var/www/loyalty-wallet/deploy/update.sh
#
# Flow: the PC pushes to GitHub (branch main) -> this script pulls main, installs, builds, restarts.
# Never edit the code on the VPS itself: the next pull would refuse to run (or lose the change).
set -euo pipefail

APP_DIR="${APP_DIR:-/var/www/loyalty-wallet}"
APP_USER="${APP_USER:-yamouri}"
SERVICE="${SERVICE:-yamouri}"

as_app() { sudo -u "$APP_USER" -H bash -c "cd '$APP_DIR' && $*"; }

cd "$APP_DIR"

if [ ! -f .env.local ]; then
  echo "Missing $APP_DIR/.env.local (copy .env.example and fill it in, see deploy/VPS.md)." >&2
  exit 1
fi

if [ -n "$(as_app git status --porcelain --untracked-files=no)" ]; then
  echo "Someone changed files on the VPS. Stopping so nothing is lost:" >&2
  as_app git status --short --untracked-files=no >&2
  exit 1
fi

echo "1/4 Getting the latest version from GitHub (main)..."
as_app git fetch origin main
as_app git checkout main
as_app git merge --ff-only origin/main
as_app git log --oneline -1

echo "2/4 Installing libraries..."
as_app npm ci --no-audit --no-fund

echo "3/4 Building (a few minutes)..."
as_app npm run build

echo "4/4 Restarting the site..."
systemctl restart "$SERVICE"

# Wait until the app answers (the home page, or a redirect from it).
for _ in $(seq 1 30); do
  code="$(curl -s -o /dev/null -w '%{http_code}' http://localhost:3000/ || true)"
  if [[ "$code" =~ ^(200|307|308)$ ]]; then
    echo "Done: the site is online (HTTP $code)."
    exit 0
  fi
  sleep 2
done

echo "The site did not answer after the restart. Last logs:" >&2
journalctl -u "$SERVICE" -n 50 --no-pager >&2
exit 1
