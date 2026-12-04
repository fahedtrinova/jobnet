-- M1 (review S1): API roles hold no TRUNCATE/TRIGGER/REFERENCES, now or on
-- tables created later, and execute only the functions granted to them.
begin;
create extension if not exists pgtap with schema extensions;
select * from no_plan();

select is_empty(
  $$select n.nspname || '.' || c.relname || ' ' || r.rolname || ' ' || p.priv
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    cross join (values ('anon'), ('authenticated')) as r (rolname)
    cross join (values ('truncate'), ('trigger'), ('references')) as p (priv)
    where c.relkind in ('r', 'p', 'v', 'm') and n.nspname in ('public', 'private')
      and has_table_privilege(r.rolname, c.oid, p.priv)$$,
  'anon and authenticated have no truncate, trigger or references on any table'
);

create table public.tmp_privilege_check (id int);
select ok(not has_table_privilege('anon', 'public.tmp_privilege_check', 'truncate'), 'new tables: anon gets no truncate');
select ok(not has_table_privilege('authenticated', 'public.tmp_privilege_check', 'truncate'), 'new tables: authenticated gets no truncate');
select ok(not has_table_privilege('authenticated', 'public.tmp_privilege_check', 'trigger'), 'new tables: authenticated gets no trigger');
select ok(not has_table_privilege('authenticated', 'public.tmp_privilege_check', 'references'), 'new tables: authenticated gets no references');
select ok(has_table_privilege('authenticated', 'public.tmp_privilege_check', 'select'), 'new tables: select is still granted (RLS restricts rows)');

create function public.tmp_privilege_fn() returns int language sql as 'select 1';
select ok(not has_function_privilege('anon', 'public.tmp_privilege_fn()', 'execute')
  or has_function_privilege('public', 'public.tmp_privilege_fn()', 'execute'),
  'new functions in public: no default grant to anon beyond PUBLIC');
select ok(not has_function_privilege('authenticated', 'public.tmp_privilege_fn()', 'execute')
  or has_function_privilege('public', 'public.tmp_privilege_fn()', 'execute'),
  'new functions in public: no default grant to authenticated beyond PUBLIC');
drop function public.tmp_privilege_fn();

-- What the API roles may execute, function by function.
select set_eq(
  $$select r.rolname || ' ' || p.oid::regprocedure::text
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    cross join (values ('anon'), ('authenticated')) as r (rolname)
    where n.nspname in ('public', 'private')
      and has_function_privilege(r.rolname, p.oid, 'execute')$$,
  $$values
    ('anon private.normalize_search_text(text)'),
    ('anon private.join_text_array(text[])'),
    ('anon private.is_admin()'),
    ('anon private.my_employer_id()'),
    ('anon private.my_profile_id()'),
    ('authenticated private.normalize_search_text(text)'),
    ('authenticated private.join_text_array(text[])'),
    ('authenticated private.is_admin()'),
    ('authenticated private.my_employer_id()'),
    ('authenticated private.my_profile_id()'),
    ('authenticated my_applications()'),
    ('authenticated my_team()')$$,
  'anon and authenticated execute only the allowlisted functions'
);

select ok(has_function_privilege('service_role', 'public.auth_rate_limit_hit(text, text, integer, interval)', 'execute'),
  'service_role executes auth_rate_limit_hit');

select * from finish();
rollback;
