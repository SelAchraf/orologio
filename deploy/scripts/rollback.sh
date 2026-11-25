#!/usr/bin/env bash
# Puts the previous OROLOGIO release back in service (D-048). Run on the server as `orologio`.
#
#   rollback.sh                the release just before the current one
#   rollback.sh <folder name>  a given folder under releases/ (see `ls /srv/orologio/releases`)
#
# Only the code goes back. The database stays as it is: migrations are never undone
# automatically. Most migrations only add things, and the previous code runs on them; when a
# release changed or removed data the old code needs, restore the pre-release backup instead
# (docs/DEPLOYMENT.md, Rollback).
set -euo pipefail
source "$(dirname "$(readlink -f "$0")")/lib.sh"

RELEASES="$OROLOGIO_ROOT/releases"
CURRENT="$OROLOGIO_ROOT/current"
SYSTEMCTL="${OROLOGIO_SYSTEMCTL:-sudo systemctl}"
PORT="$(env_value PORT)"
PORT="${PORT:-4000}"

current="$(readlink -f "$CURRENT")"
if [ $# -eq 1 ]; then
  target="$RELEASES/$1"
else
  # Folder names start with the UTC build time, so name order is release order.
  target="$(ls -1d "$RELEASES"/*/ | sed 's#/$##' | sort | grep -B1 -Fx "$current" | head -n 1)"
fi
[ -n "$target" ] && [ "$target" != "$current" ] || die "no earlier release to go back to"
[ -f "$target/server/dist/server.js" ] && [ -f "$target/client/dist/index.html" ] ||
  die "$target is not a complete build"

echo "==> rolling back from $(basename "$current") to $(basename "$target")"
ln -sfn "$target" "$CURRENT.tmp"
mv -Tf "$CURRENT.tmp" "$CURRENT"
$SYSTEMCTL restart orologio-api
wait_ready "$PORT" 30 || die "the API is not ready on $(basename "$target"): check journalctl -u orologio-api"
echo "$(date -u +%FT%TZ) rollback $(cat "$target/RELEASE" 2>/dev/null || basename "$target") $target" >>"$OROLOGIO_ROOT/releases.log"
echo "==> now serving $(basename "$target")"
