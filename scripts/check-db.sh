#!/usr/bin/env bash
# Runs the database migrations + access checks against an EMPTY throwaway Postgres.
#
#   scripts/check-db.sh postgres://postgres@localhost:5432/postgres
#
# It creates a fresh database called "loyalty_checks" on that server, installs
# small stand-ins for Supabase's auth/storage pieces, applies every migration in
# supabase/migrations (in order), then runs supabase/checks/rls_checks.sql.
# NEVER point this at your real Supabase project.
set -euo pipefail

if [ $# -ne 1 ]; then
  echo "Usage: scripts/check-db.sh <postgres-url-of-a-throwaway-server>" >&2
  exit 1
fi

SERVER_URL="$1"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
DB_URL="${SERVER_URL%/*}/loyalty_checks"

psql "$SERVER_URL" -v ON_ERROR_STOP=1 -q -c "drop database if exists loyalty_checks" -c "create database loyalty_checks"
psql "$DB_URL" -v ON_ERROR_STOP=1 -q -f "$ROOT/supabase/checks/supabase_stub.sql"
for migration in "$ROOT"/supabase/migrations/*.sql; do
  echo "Applying $(basename "$migration")"
  psql "$DB_URL" -v ON_ERROR_STOP=1 -q -f "$migration"
done
psql "$DB_URL" -v ON_ERROR_STOP=1 -q -f "$ROOT/supabase/checks/rls_checks.sql" 2>&1 \
  | grep -E "PASS|FAIL|ERROR|ALL TESTS|^---" | sed 's/^psql:[^ ]* //'
