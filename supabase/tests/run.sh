#!/usr/bin/env bash
# Applies the migration + seed to a throwaway local Postgres (with a minimal Supabase stub)
# and runs the row-level-security test script. Usage: PGHOST=... PGPORT=... PGUSER=postgres ./supabase/tests/run.sh
set -euo pipefail
cd "$(dirname "$0")/../.."
DB=rls_test_$$
psql -v ON_ERROR_STOP=1 -q -c "create database $DB"
trap 'psql -q -c "drop database if exists $DB"' EXIT
psql -v ON_ERROR_STOP=1 -q -d $DB -f supabase/tests/00_supabase_stub.sql
psql -v ON_ERROR_STOP=1 -q -d $DB -f supabase/migrations/0001_schema.sql
psql -v ON_ERROR_STOP=1 -q -d $DB -f supabase/seed.sql
psql -q -d $DB -f supabase/tests/rls_test.sql
