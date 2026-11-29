#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."
turnly_trial="$(mktemp -d /tmp/turnly-release-pg17.XXXXXX)"
initdb --version | sed -n '/ 17\./p' | grep -q .
initdb -D "$turnly_trial/data" --auth=trust --no-locale -U postgres > "$turnly_trial/initdb.log"
pg_ctl -D "$turnly_trial/data" -l "$turnly_trial/postgres.log" \
  -o "-c listen_addresses='' -k $turnly_trial -c shared_buffers=32MB" -w start
trap 'pg_ctl -D "$turnly_trial/data" -m fast -w stop >/dev/null' EXIT

export PGHOST="$turnly_trial" PGPORT=5432 PGUSER=postgres PGDATABASE=turnly_manifest
unset PGSERVICE PGHOSTADDR
createdb "$PGDATABASE"
psql -X -v ON_ERROR_STOP=1 <<'SQL'
create role anon nologin;
create role authenticated nologin;
create role service_role nologin bypassrls;
create schema auth;
create schema extensions;
create table auth.users (id uuid primary key, email text, email_confirmed_at timestamptz);
create function auth.uid() returns uuid language sql stable as
  $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
create schema graphql;
create schema graphql_public;
create function graphql.resolve(text,jsonb,text,jsonb) returns text language sql as $$ select 'fixture'::text $$;
create function graphql_public.graphql(text,text,jsonb,jsonb) returns text language sql as
  $$ select graphql.resolve($1,$3,$2,$4) $$;
grant usage on schema graphql, graphql_public to anon, authenticated, service_role;
create table public.perfiles (id uuid);
SQL
psql -X -v ON_ERROR_STOP=1 -f tests/fixtures/schema.sql

# Reproduce the reconciled base from the Git equivalents of QA migrations.
for file in supabase/migrations/*.sql; do
  name="${file##*/}"
  [[ "$name" < '20261118000100' ]] || break
  # The fixture omits plural sandbox tables and the legacy event trigger.
  [[ "$name" != *legacy_sandbox_surface_lockdown.sql ]] || continue
  psql -X -v ON_ERROR_STOP=1 -f "$file"
done
psql -X -v ON_ERROR_STOP=1 <<'SQL'
insert into auth.users(id,email,email_confirmed_at) values ('10000000-0000-4000-8000-000000000001','owner@example.test',now());
insert into public.negocio(id,owner_id,nombre,slug)
  values ('20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001','Comercio de ensayo','comercio-ensayo');
SQL
pg_dump -Fc -f "$turnly_trial/baseline.dump"
(cd "$turnly_trial" && sha256sum baseline.dump > SHA256SUMS && sha256sum -c SHA256SUMS)

for file in supabase/migrations/*.sql; do
  name="${file##*/}"
  [[ "$name" < '20261118000100' || "$name" > '20261129052459_booking_cash_permissions.sql' ]] && continue
  printf '\n-- %s\n' "$name" >> "$turnly_trial/manifest.sql"
  sed -E '/^(begin|commit);$/Id' "$file" >> "$turnly_trial/manifest.sql"
done
test "$(grep -c '^-- [0-9]\{14\}_' "$turnly_trial/manifest.sql")" -eq 10
psql -X -v ON_ERROR_STOP=1 --single-transaction -f "$turnly_trial/manifest.sql"
psql -X -v ON_ERROR_STOP=1 -f supabase/migrations/20261129054721_staff_assignments.sql
psql -X -v ON_ERROR_STOP=1 <<'SQL'
do $$
begin
  if (select count(*) from public.negocio where slug='comercio-ensayo') <> 1
    or to_regclass('turnly_private.staff_assignment') is null
    or not exists (select 1 from pg_trigger where tgrelid='public.turno'::regclass and tgname='turno_guard_cash')
    or has_function_privilege('anon','graphql_public.graphql(text,text,jsonb,jsonb)','execute')
    or has_function_privilege('authenticated','graphql.resolve(text,jsonb,text,jsonb)','execute')
    or has_function_privilege('anon','public.turnly_set_staff_assignment(uuid,uuid,text)','execute')
    or not has_function_privilege('service_role','graphql_public.graphql(text,text,jsonb,jsonb)','execute') then
    raise exception 'La candidata no preservó el dato o los permisos esperados';
  end if;
end $$;
set role service_role;
select graphql_public.graphql(null,null,null,null);
SQL

createdb turnly_manifest_restore
pg_restore --exit-on-error -d turnly_manifest_restore "$turnly_trial/baseline.dump"
psql -X -v ON_ERROR_STOP=1 -d turnly_manifest_restore <<'SQL'
do $$
begin
  if (select count(*) from public.negocio where slug='comercio-ensayo') <> 1
    or (select count(*) from auth.users) <> 1
    or to_regclass('turnly_private.staff_assignment') is not null
    or not has_function_privilege('anon','graphql_public.graphql(text,text,jsonb,jsonb)','execute') then
    raise exception 'La restauración no coincide con la base de partida';
  end if;
end $$;
SQL
printf 'PASS PostgreSQL 17: diez migraciones, asignaciones, permisos y restauración sintética. Evidencia: %s\n' "$turnly_trial"
