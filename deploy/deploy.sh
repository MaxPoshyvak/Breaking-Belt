#!/usr/bin/env bash
# Runs on the machine as /opt/breaking-belt/deploy.sh and reads the code from stdin:
#   git archive --format=tar.gz HEAD | ssh <machine> 'sudo -u deploy /opt/breaking-belt/deploy.sh'
# A build that fails does not touch the running version. A version that does not become healthy is rolled back.
# Migrations are not rolled back; a copy of the database from before them is in backups/.
set -euo pipefail

ROOT=${ROOT:-/opt/breaking-belt}
export ENV_FILE="$ROOT/env/app.env"
KEEP_RELEASES=2
KEEP_BACKUPS=7

mkdir -p "$ROOT/releases" "$ROOT/backups"
chmod 700 "$ROOT/backups"
exec 9>"$ROOT/deploy.lock"
flock -w 900 9

TAG=$(date -u +%Y%m%d%H%M%S)
export TAG
RELEASE="$ROOT/releases/$TAG"
PREVIOUS=$(cat "$ROOT/current" 2>/dev/null || true)

mkdir "$RELEASE"
tar -xz -C "$RELEASE"
cd "$RELEASE"
compose() { docker compose -f "$RELEASE/docker-compose.prod.yml" "$@"; }

echo "Building $TAG"
docker build -q -t "breaking-belt-backend:$TAG" -f apps/backend/Dockerfile .
docker build -q -t "breaking-belt-worker:$TAG" -f apps/worker/Dockerfile .

compose up -d --wait db redis
BACKUP="$ROOT/backups/$TAG.dump"
compose exec -T db sh -c 'pg_dump -Fc -U "$POSTGRES_USER" "$POSTGRES_DB"' </dev/null >"$BACKUP.part"
mv "$BACKUP.part" "$BACKUP"
compose run --rm -T migrate </dev/null

if ! compose up -d --remove-orphans --wait --wait-timeout 180; then
    compose logs --tail 60 backend worker || true
    if [ -n "$PREVIOUS" ] && [ -d "$ROOT/releases/$PREVIOUS" ]; then
        echo "Not healthy. Going back to $PREVIOUS"
        TAG=$PREVIOUS docker compose -f "$ROOT/releases/$PREVIOUS/docker-compose.prod.yml" up -d --remove-orphans
    fi
    exit 1
fi
echo "$TAG" >"$ROOT/current"

# Only this project's own old releases, images and copies.
ls -1 "$ROOT/releases" | sort -r | tail -n +$((KEEP_RELEASES + 1)) | while read -r old; do
    rm -rf "${ROOT:?}/releases/$old"
    docker image rm "breaking-belt-backend:$old" "breaking-belt-worker:$old" >/dev/null 2>&1 || true
done
docker builder prune -f --keep-storage 5GB >/dev/null || true
ls -1 "$ROOT/backups" | grep -v '^daily-' | sort -r | tail -n +$((KEEP_BACKUPS + 1)) | while read -r old; do rm -f "$ROOT/backups/$old"; done
echo "Live: $TAG"
