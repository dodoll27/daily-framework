#!/bin/sh
# Applies supabase/migrations/*.sql in order, each exactly once
# (tracked in local_migrations.applied), then tells PostgREST to reload its schema.
set -eu
export PGHOST=db PGUSER=postgres PGDATABASE=postgres   # PGPASSWORD comes from compose

psql -v ON_ERROR_STOP=1 -q -c "
  create schema if not exists local_migrations;
  create table if not exists local_migrations.applied (
    name text primary key,
    applied_at timestamptz not null default now()
  );"

for f in /migrations/*.sql; do
  name=$(basename "$f")
  if [ -n "$(psql -tAc "select 1 from local_migrations.applied where name = '$name'")" ]; then
    echo "skip   $name"
    continue
  fi
  echo "apply  $name"
  # file + bookkeeping in ONE transaction: a failing migration leaves no trace
  psql -v ON_ERROR_STOP=1 -q --single-transaction \
    -f "$f" \
    -c "insert into local_migrations.applied (name) values ('$name')"
done

psql -q -c "notify pgrst, 'reload schema'"
echo "migrations done"
