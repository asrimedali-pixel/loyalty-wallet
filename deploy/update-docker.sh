#!/usr/bin/env bash
# Puts the latest version from GitHub online, on a VPS where Yamouri runs in Docker behind Traefik.
#
#   bash /docker/yamouri/deploy/update-docker.sh
#
# Flow: the PC pushes to GitHub (branch main) -> this script pulls main, builds the image, restarts the container.
# Never edit the code on the VPS itself: the next pull would refuse to run (or lose the change).
set -euo pipefail

APP_DIR="${APP_DIR:-/docker/yamouri}"
BRANCH="${BRANCH:-main}"
CONTAINER="yamouri_app"

cd "$APP_DIR"

if [ ! -f .env.local ]; then
  echo "Missing $APP_DIR/.env.local (copy .env.example and fill it in, see deploy/VPS.md)." >&2
  exit 1
fi

if [ -n "$(git status --porcelain --untracked-files=no)" ]; then
  echo "Someone changed files on the VPS. Stopping so nothing is lost:" >&2
  git status --short --untracked-files=no >&2
  exit 1
fi

echo "1/3 Getting the latest version from GitHub ($BRANCH)..."
git fetch origin "$BRANCH"
git checkout "$BRANCH"
git merge --ff-only "origin/$BRANCH"
git log --oneline -1

echo "2/3 Building (a few minutes; the site stays online meanwhile)..."
docker compose -f deploy/docker-compose.yml build

echo "3/3 Restarting the site..."
docker compose -f deploy/docker-compose.yml up -d

# Wait until the app answers (the home page, or a redirect from it).
for _ in $(seq 1 30); do
  if docker exec "$CONTAINER" node -e \
    "fetch('http://localhost:3000/',{redirect:'manual'}).then(r=>process.exit(r.status<400?0:1)).catch(()=>process.exit(1))" \
    2>/dev/null; then
    echo "Done: the site is online."
    exit 0
  fi
  sleep 2
done

echo "The site did not answer after the restart. Last logs:" >&2
docker logs "$CONTAINER" --tail 50 >&2
exit 1
