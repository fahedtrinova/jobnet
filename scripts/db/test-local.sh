#!/usr/bin/env bash
# LOCAL ONLY: rebuild a scratch database from the migrations on a plain
# Postgres (no Docker), then run the pgTAP tests. CI uses `supabase test db`.
#
# Needs psql on PATH (or PSQL=...) and a server with pgvector and pgTAP.
# Usage: scripts/db/test-local.sh [--seed]
set -euo pipefail

cd "$(dirname "$0")/../.."
PSQL="${PSQL:-psql}"
PGHOST="${PGHOST:-localhost}" PGPORT="${PGPORT:-54329}" PGUSER="${PGUSER:-postgres}"
export PGHOST PGPORT PGUSER
DB="${JOBNET_TEST_DB:-jobnet_test}"

run() { "$PSQL" -X -q -v ON_ERROR_STOP=1 "$@"; }

run -d postgres -c "drop database if exists $DB with (force)" -c "create database $DB"
run -d "$DB" -c "alter database $DB set search_path = \"\$user\", public, extensions"
run -d "$DB" -f scripts/db/local-shim.sql

for f in supabase/migrations/*.sql; do
  echo "migrate: $f"
  run -d "$DB" -f "$f"
done

if [[ "${1:-}" == "--seed" ]]; then
  echo "seed: supabase/seed.sql"
  start=$(date +%s)
  run -d "$DB" -f supabase/seed.sql
  echo "seed took $(( $(date +%s) - start ))s"
fi

failed=0
for f in supabase/tests/*.sql; do
  out=$("$PSQL" -X -q -At -v ON_ERROR_STOP=1 -d "$DB" -f "$f" 2>&1) || failed=1
  if grep -qE '^not ok|ERROR|Looks like' <<<"$out"; then failed=1; fi
  echo "$out" | grep -E '^(not ok|# |ERROR|psql)' || true
  echo "$f: $(grep -c '^ok' <<<"$out") ok, $(grep -c '^not ok' <<<"$out") not ok"
done
exit $failed
