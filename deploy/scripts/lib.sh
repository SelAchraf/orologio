# Shared helpers for the OROLOGIO operations scripts (D-048). Sourced, not run.

# Where the production settings live; the same file is linked into each release as server/.env.
OROLOGIO_ROOT="${OROLOGIO_ROOT:-/srv/orologio}"
OROLOGIO_ENV_FILE="${OROLOGIO_ENV_FILE:-$OROLOGIO_ROOT/shared/server.env}"

die() {
  echo "error: $*" >&2
  exit 1
}

# Reads one KEY=value line from the env file without executing the file.
env_value() {
  local key="$1"
  [ -r "$OROLOGIO_ENV_FILE" ] || die "cannot read $OROLOGIO_ENV_FILE"
  grep -E "^${key}=" "$OROLOGIO_ENV_FILE" | tail -n 1 | cut -d= -f2- | sed -e 's/^"//' -e 's/"$//' -e "s/^'//" -e "s/'$//"
}

# Exports PGHOST, PGPORT, PGUSER, PGPASSWORD, PGDATABASE (and PGSSLMODE) from a postgresql:// URL,
# so the password is passed in the environment, never on a command line visible in `ps`.
# Prisma-only parameters such as `schema` are ignored.
pg_env_from_url() {
  local url="$1"
  eval "$(
    python3 - "$url" <<'PY'
import shlex, sys
from urllib.parse import urlsplit, unquote, parse_qs
u = urlsplit(sys.argv[1])
if u.scheme not in ("postgresql", "postgres"):
    sys.exit("not a postgresql:// URL")
q = parse_qs(u.query)
out = {
    "PGHOST": u.hostname or "localhost",
    "PGPORT": str(u.port or 5432),
    "PGUSER": unquote(u.username or ""),
    "PGPASSWORD": unquote(u.password or ""),
    "PGDATABASE": unquote(u.path.lstrip("/")),
}
if "sslmode" in q:
    out["PGSSLMODE"] = q["sslmode"][0]
for k, v in out.items():
    print(f"export {k}={shlex.quote(v)}")
PY
  )" || die "invalid database URL"
}

# Waits for the API readiness endpoint (database reachable) on the local port.
wait_ready() {
  local port="${1:-4000}" tries="${2:-30}"
  for _ in $(seq "$tries"); do
    if curl -fsS "http://127.0.0.1:${port}/api/v1/health/ready" >/dev/null 2>&1; then
      return 0
    fi
    sleep 1
  done
  return 1
}
