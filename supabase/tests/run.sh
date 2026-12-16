#!/usr/bin/env bash
# Rebuilds a scratch database and runs the SQL test suite.
# Usage: PGHOST=/tmp/pg supabase/tests/run.sh
set -euo pipefail
cd "$(dirname "$0")/.."
DB=glossopoeia_test
psql -U postgres -qc "drop database if exists $DB" -c "create database $DB" >/dev/null
P="psql -U postgres -d $DB -v ON_ERROR_STOP=1 -q"
$P -c "create extension pgcrypto" -f tests/supabase_stub.sql
for f in migrations/*.sql; do echo "migrate $f"; $P -f "$f"; done
$P -c "grant usage on schema public to anon, authenticated;
       grant select on all tables in schema public to anon;
       grant all on all tables in schema public to authenticated;
       grant usage on all sequences in schema public to authenticated;
       grant execute on all functions in schema public to anon, authenticated;"
$P -o /dev/null -f tests/rls_test.sql
$P -o /dev/null -f tests/lexicon_test.sql
$P -o /dev/null -f tests/phase2_test.sql
$P -o /dev/null -f tests/phase3_test.sql
$P -o /dev/null -f tests/part4_test.sql
echo "ALL SQL TESTS PASSED"
