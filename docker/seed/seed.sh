#!/bin/sh
# Dev-only seed: a demo user + two weeks of sample history.
# Safe to re-run: each step skips itself if its data already exists.
set -eu
export PGHOST=db PGUSER=postgres PGDATABASE=postgres   # PGPASSWORD comes from compose

EMAIL=demo@local.test
PASSWORD=demo1234

# 1. The user — created through GoTrue's real /signup endpoint (not raw SQL),
#    so it gets a proper password hash + identity, and our on_auth_user_created
#    trigger seeds the default blocks/templates/tasks exactly like in production.
if [ -z "$(psql -tAc "select 1 from auth.users where email = '$EMAIL'")" ]; then
  echo "create $EMAIL (via auth /signup)"
  wget -q -O /dev/null \
    --header 'Content-Type: application/json' \
    --post-data "{\"email\":\"$EMAIL\",\"password\":\"$PASSWORD\"}" \
    http://auth:9999/signup
else
  echo "skip   user $EMAIL exists"
fi

# 2. The history — only if this user has no sessions yet.
if [ -z "$(psql -tAc "select 1 from public.sessions s join auth.users u on u.id = s.user_id where u.email = '$EMAIL' limit 1")" ]; then
  echo "insert sample history"
  psql -v ON_ERROR_STOP=1 -q --single-transaction -v email="$EMAIL" -f /seed/demo-data.sql
else
  echo "skip   sample history exists"
fi

echo "seed done → log in at http://localhost:3000 as $EMAIL / $PASSWORD"
