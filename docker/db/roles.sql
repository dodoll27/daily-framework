-- Runs once, on first DB init. The Supabase image creates these login roles
-- without a password; auth and rest connect as them, so give them one.
\set pgpass `echo "$POSTGRES_PASSWORD"`

ALTER USER authenticator WITH PASSWORD :'pgpass';        -- used by PostgREST
ALTER USER supabase_auth_admin WITH PASSWORD :'pgpass';  -- used by GoTrue
