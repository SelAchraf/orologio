#!/usr/bin/env bash
# Backs up the OROLOGIO database (D-048).
#
#   backup-db.sh [label]     label: daily (default), pre-release, manual…
#
# Writes $OROLOGIO_BACKUP_DIR/orologio-<UTC time>-<label>.dump (pg_dump custom format) and a
# .sha256 next to it, checks that pg_restore can read it, deletes backups older than
# $OROLOGIO_BACKUP_KEEP_DAYS days, and copies the new file to $OROLOGIO_BACKUP_REMOTE with rclone
# when that variable is set. Prints the path of the new backup on the last line.
set -euo pipefail
source "$(dirname "$(readlink -f "$0")")/lib.sh"

BACKUP_DIR="${OROLOGIO_BACKUP_DIR:-/var/backups/orologio}"
KEEP_DAYS="${OROLOGIO_BACKUP_KEEP_DAYS:-30}"
REMOTE="${OROLOGIO_BACKUP_REMOTE:-}"
label="${1:-daily}"
[[ "$label" =~ ^[a-z0-9-]+$ ]] || die "label must be lower-case letters, digits or dashes"

url="${DATABASE_URL:-$(env_value DATABASE_URL)}"
[ -n "$url" ] || die "DATABASE_URL is not set"
pg_env_from_url "$url"

umask 077
mkdir -p "$BACKUP_DIR"
file="$BACKUP_DIR/orologio-$(date -u +%Y%m%dT%H%M%SZ)-$label.dump"

# --no-owner/--no-acl: the dump restores under whichever role runs the restore.
pg_dump --format=custom --no-owner --no-acl --file="$file.partial"
pg_restore --list "$file.partial" >/dev/null || die "pg_restore cannot read the new dump"
mv "$file.partial" "$file"
(cd "$BACKUP_DIR" && sha256sum "$(basename "$file")" >"$(basename "$file").sha256")

find "$BACKUP_DIR" -maxdepth 1 -type f -name 'orologio-*.dump*' -mtime +"$KEEP_DAYS" -delete

if [ -n "$REMOTE" ]; then
  command -v rclone >/dev/null || die "OROLOGIO_BACKUP_REMOTE is set but rclone is not installed"
  rclone copy "$file" "$REMOTE" && rclone copy "$file.sha256" "$REMOTE"
fi

echo "backup: $(du -h "$file" | cut -f1) $file"
echo "$file"
