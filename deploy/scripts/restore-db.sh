#!/usr/bin/env bash
# Restores an OROLOGIO backup into a database (D-048).
#
#   restore-db.sh <backup.dump> <target postgresql:// URL>
#
# The target database must exist and be empty (create it first, see docs/DEPLOYMENT.md). The
# restore runs in one transaction and stops at the first error, so a failed restore leaves the
# target empty. Afterwards it prints the row count of the main tables, and the same counts for
# the live database when the production settings are readable, so the two can be compared.
#
# Used for the monthly restore test (into a scratch database) and for disaster recovery (into a
# new production database). It refuses to write into the database the shop is using.
set -euo pipefail
source "$(dirname "$(readlink -f "$0")")/lib.sh"

[ $# -eq 2 ] || die "usage: restore-db.sh <backup.dump> <target postgresql:// URL>"
dump="$1"
target="$2"
[ -r "$dump" ] || die "cannot read $dump"

if [ -r "$dump.sha256" ]; then
  (cd "$(dirname "$dump")" && sha256sum --check --quiet "$(basename "$dump").sha256") ||
    die "checksum mismatch: $dump is damaged"
fi

TABLES="users products product_variants categories brands orders order_items stock_movements delivery_rates pages faq_items"
counts() {
  for t in $TABLES; do
    printf '%-18s %s\n' "$t" "$(psql -X -At -v ON_ERROR_STOP=1 -c "SELECT count(*) FROM \"$t\"")"
  done
}

live=""
if [ -r "$OROLOGIO_ENV_FILE" ]; then live="$(env_value DATABASE_URL)"; fi

pg_env_from_url "$target"
target_key="$PGHOST:$PGPORT/$PGDATABASE"
if [ -n "$live" ]; then
  (pg_env_from_url "$live" && [ "$PGHOST:$PGPORT/$PGDATABASE" != "$target_key" ]) ||
    die "the target is the live database; restore into a new database and switch to it instead"
fi

existing="$(psql -X -At -v ON_ERROR_STOP=1 -c "SELECT count(*) FROM pg_tables WHERE schemaname = 'public'")"
[ "$existing" = "0" ] || die "target database $PGDATABASE is not empty ($existing tables)"

pg_restore --no-owner --no-acl --exit-on-error --single-transaction --dbname="$PGDATABASE" "$dump"

echo "restored $dump into $target_key"
echo "--- rows in the restored database"
counts
if [ -n "$live" ]; then
  echo "--- rows in the live database now (it may have moved on since the backup)"
  (pg_env_from_url "$live" && counts)
fi
