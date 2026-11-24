#!/usr/bin/env bash
# Sobe um Postgres temporário, aplica stubs + migrações e roda os testes de RLS.
set -euo pipefail
DIR=$(cd "$(dirname "$0")" && pwd)
PGBIN=${PGBIN:-/usr/lib/postgresql/16/bin}
TMP=$(mktemp -d)
trap '"$PGBIN/pg_ctl" -D "$TMP/data" stop -m immediate >/dev/null 2>&1 || true; rm -rf "$TMP"' EXIT
RUNAS=""
if [ "$(id -u)" = "0" ]; then chown -R postgres "$TMP"; RUNAS="sudo -u postgres"; fi
$RUNAS "$PGBIN/initdb" -D "$TMP/data" -A trust -U postgres >/dev/null
$RUNAS "$PGBIN/pg_ctl" -D "$TMP/data" -o "-k $TMP -p 54329 -c listen_addresses=''" -l "$TMP/log" start >/dev/null
sleep 1
PSQL="psql -h $TMP -p 54329 -U postgres -v ON_ERROR_STOP=1 -q"
$PSQL -c "create database p15"
$PSQL -d p15 -f "$DIR/stub_supabase.sql"
for f in "$DIR"/../migrations/*.sql; do $PSQL -d p15 -f "$f"; done
$PSQL -d p15 -f "$DIR/rls_test.sql"
