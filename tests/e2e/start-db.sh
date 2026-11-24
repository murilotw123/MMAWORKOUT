#!/usr/bin/env bash
# Sobe um Postgres local (porta 54329) com stubs do Supabase + migrações, para os testes E2E.
set -euo pipefail
DIR=$(cd "$(dirname "$0")" && pwd)
PGBIN=${PGBIN:-/usr/lib/postgresql/16/bin}
DATA=${PGDATA_DIR:-/tmp/p15-e2e-pg}
RUNAS=""
[ "$(id -u)" = "0" ] && RUNAS="sudo -u postgres"
if [ -d "$DATA" ]; then $RUNAS "$PGBIN/pg_ctl" -D "$DATA" stop -m immediate >/dev/null 2>&1 || true; rm -rf "$DATA"; fi
mkdir -p "$DATA" && [ -n "$RUNAS" ] && chown postgres "$DATA"
$RUNAS "$PGBIN/initdb" -D "$DATA" -A trust -U postgres >/dev/null
$RUNAS "$PGBIN/pg_ctl" -D "$DATA" -o "-p 54329 -c listen_addresses=127.0.0.1 -k /tmp" -l "$DATA/log" start >/dev/null
sleep 1
PSQL="psql -h 127.0.0.1 -p 54329 -U postgres -v ON_ERROR_STOP=1 -q"
$PSQL -c "create database p15"
$PSQL -d p15 -f "$DIR/../../supabase/tests/stub_supabase.sql"
for f in "$DIR"/../../supabase/migrations/*.sql; do $PSQL -d p15 -f "$f"; done
echo "Postgres E2E pronto em 127.0.0.1:54329/p15"
