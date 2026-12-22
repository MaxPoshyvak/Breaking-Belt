#!/usr/bin/env bash
# Copies the database once a day, started by cron on the machine. The 7 last copies stay on the machine.
# With BACKUP_UPLOAD_URL in env/backup.env (a write-only address outside the machine) each copy is also sent there.
set -euo pipefail

ROOT=${ROOT:-/opt/breaking-belt}
DIR="$ROOT/backups"
NAME="daily-$(date -u +%Y%m%d%H%M%S).dump"

trap 'rm -f "$DIR/$NAME.part"' EXIT
docker exec breaking-belt-db-1 sh -c 'pg_dump -Fc -U "$POSTGRES_USER" "$POSTGRES_DB"' >"$DIR/$NAME.part"
# A cut-off file does not have a readable list of tables.
docker exec -i breaking-belt-db-1 pg_restore -l <"$DIR/$NAME.part" >/dev/null
mv "$DIR/$NAME.part" "$DIR/$NAME"
ls -1 "$DIR" | grep '^daily-.*dump$' | sort -r | tail -n +8 | while read -r old; do rm -f "$DIR/$old"; done

if [ -f "$ROOT/env/backup.env" ]; then
    # shellcheck source=/dev/null
    . "$ROOT/env/backup.env"
    # The address is a secret, so it goes through stdin and not through the list of processes.
    printf 'url = "%s"\n' "${BACKUP_UPLOAD_URL%/}/$NAME" | curl -fsS --retry 3 -T "$DIR/$NAME" -K -
fi
echo "Saved $NAME"
