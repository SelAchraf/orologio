#!/usr/bin/env bash
# Deploys a version of OROLOGIO (D-048). Run on the server as the `orologio` user.
#
#   release.sh <git ref>      a tag (recommended, e.g. v1.0.0), a branch or a commit
#
# 1. fetches the ref into the mirror $OROLOGIO_ROOT/repo.git and checks it out into a new folder
#    under releases/;
# 2. links the shared settings in as server/.env, installs dependencies, builds client and API;
# 3. backs up the database (label pre-release), then applies pending migrations;
# 4. points `current` at the new folder and restarts the API;
# 5. if the API is not ready within 30 s, points `current` back and restarts the previous version.
# Keeps the five newest releases. The shop keeps running until step 4; steps 1–3 can fail safely.
set -euo pipefail
source "$(dirname "$(readlink -f "$0")")/lib.sh"

[ $# -eq 1 ] || die "usage: release.sh <git tag, branch or commit>"
ref="$1"
REPO="$OROLOGIO_ROOT/repo.git"
RELEASES="$OROLOGIO_ROOT/releases"
CURRENT="$OROLOGIO_ROOT/current"
SYSTEMCTL="${OROLOGIO_SYSTEMCTL:-sudo systemctl}"
PORT="$(env_value PORT)"
PORT="${PORT:-4000}"
KEEP=5

[ -d "$REPO" ] || die "missing $REPO (see docs/DEPLOYMENT.md, first installation)"
[ -r "$OROLOGIO_ENV_FILE" ] || die "missing $OROLOGIO_ENV_FILE"

echo "==> fetching $ref"
git -C "$REPO" fetch --quiet --prune origin '+refs/heads/*:refs/heads/*' '+refs/tags/*:refs/tags/*'
sha="$(git -C "$REPO" rev-parse --verify --quiet "${ref}^{commit}")" || die "unknown ref: $ref"
dir="$RELEASES/$(date -u +%Y%m%dT%H%M%SZ)-${sha:0:7}"
mkdir -p "$RELEASES"
git clone --quiet --no-checkout "$REPO" "$dir"
git -C "$dir" checkout --quiet --detach "$sha"
ln -s "$OROLOGIO_ENV_FILE" "$dir/server/.env"
echo "$ref $sha" >"$dir/RELEASE"

echo "==> installing and building in $dir"
(cd "$dir" && pnpm install --frozen-lockfile && pnpm build)

echo "==> backing up the database before migrating"
"$(dirname "$(readlink -f "$0")")/backup-db.sh" pre-release

echo "==> applying migrations"
(cd "$dir/server" && pnpm db:deploy)

previous="$(readlink -f "$CURRENT" 2>/dev/null || true)"
switch_to() {
  ln -sfn "$1" "$CURRENT.tmp"
  mv -Tf "$CURRENT.tmp" "$CURRENT"
  $SYSTEMCTL restart orologio-api
}

echo "==> switching to the new release"
switch_to "$dir"
if ! wait_ready "$PORT" 30; then
  if [ -n "$previous" ]; then
    echo "!! the new release is not ready; going back to $previous" >&2
    switch_to "$previous"
    wait_ready "$PORT" 30 || echo "!! the previous release is not ready either: check journalctl -u orologio-api" >&2
    # Remove the failed folder so rollback.sh, which picks the release before the current one by
    # folder name, can never land on it. The API's start errors stay in the journal.
    case "$dir" in "$RELEASES"/2*) rm -rf -- "$dir" ;; esac
  fi
  die "release $ref failed. Its migrations stay applied: see docs/DEPLOYMENT.md, Rollback."
fi
echo "$(date -u +%FT%TZ) $ref $sha $dir" >>"$OROLOGIO_ROOT/releases.log"

# Keep the newest releases; never delete the current or the previous one.
ls -1d "$RELEASES"/*/ | sort -r | tail -n +$((KEEP + 1)) | while read -r old; do
  old="${old%/}"
  case "$old" in "$RELEASES"/2*) ;; *) continue ;; esac
  [ "$old" = "$dir" ] || [ "$old" = "$previous" ] || rm -rf -- "$old"
done

echo "==> released $ref ($sha) — $dir"
