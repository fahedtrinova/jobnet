-- M1 (review S1): the API roles never need TRUNCATE, TRIGGER or REFERENCES.
-- TRUNCATE in particular ignores RLS. Revoke them on every table, and from
-- the defaults for tables created later.
--
-- Functions: Supabase grants EXECUTE on new functions in public to anon and
-- authenticated by default; that default is removed here, so each function
-- is granted to the roles that need it. PUBLIC's EXECUTE comes from the
-- global default, which a schema-level ALTER DEFAULT PRIVILEGES cannot
-- remove (and changing the global one would also hit extension functions),
-- so every function revokes it from PUBLIC itself. 003_privileges checks the
-- result against an allowlist.

do $$
declare
  t record;
begin
  for t in
    select n.nspname as schema_name, c.relname as table_name
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where c.relkind in ('r', 'p', 'v', 'm') and n.nspname in ('public', 'private')
  loop
    execute format(
      'revoke truncate, trigger, references on %I.%I from public, anon, authenticated',
      t.schema_name, t.table_name
    );
  end loop;
end;
$$;

alter default privileges for role postgres in schema public
  revoke truncate, trigger, references on tables from public, anon, authenticated;
alter default privileges for role postgres in schema private
  revoke truncate, trigger, references on tables from public, anon, authenticated;

alter default privileges for role postgres in schema public
  revoke execute on functions from anon, authenticated;

-- A trigger function, never called directly.
revoke execute on function private.set_updated_at() from public, anon, authenticated;
