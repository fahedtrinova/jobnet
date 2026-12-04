-- M0: RLS is on with no policies, so the API roles can read and write
-- nothing. M1 and M5 add policies and replace these with per-rule tests.
begin;
create extension if not exists pgtap with schema extensions;
select plan(40);

-- One row in every table, written as the migration owner.
insert into auth.users (id, aud, role, email, created_at, updated_at) values
  ('00000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'seeker-test@example.test', now(), now()),
  ('00000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'member-test@example.test', now(), now());

insert into public.profiles_users (user_id, role, email)
  values ('00000000-0000-4000-8000-000000000001', 'seeker', 'seeker-test@example.test');
insert into public.candidate_profiles (id, user_id, current_title, visibility, confirmed_at)
  values ('10000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000001', 'Accountant', 'searchable', now());
insert into public.experiences (profile_id, title) values ('10000000-0000-4000-8000-000000000001', 'Accountant');
insert into public.educations (profile_id, degree) values ('10000000-0000-4000-8000-000000000001', 'BSc');
insert into public.profile_skills (profile_id, skill) values ('10000000-0000-4000-8000-000000000001', 'excel');
insert into public.cv_files (profile_id, storage_path, mime_type, size_bytes)
  values ('10000000-0000-4000-8000-000000000001', 'cvs/test.pdf', 'application/pdf', 1000);
insert into public.employers (id, name, country, verified)
  values ('20000000-0000-4000-8000-000000000001', 'Test Co', 'JO', true);
insert into public.employer_members (id, employer_id, user_id, role)
  values ('30000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000002', 'owner');
insert into public.jobs (id, employer_id, slug, title, description, country, city, job_type, status)
  values ('40000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', 'test-live-job', 'Accountant', 'd', 'JO', 'Amman', 'full_time', 'live');
insert into public.applications (job_id, profile_id)
  values ('40000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001');
insert into public.alerts (user_id, channel) values ('00000000-0000-4000-8000-000000000001', 'email');
insert into public.consents (user_id, purpose, terms_version) values ('00000000-0000-4000-8000-000000000001', 'terms', 'v1');
insert into public.profile_views (employer_member_id, profile_id, action)
  values ('30000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 'view');
insert into public.group_tags (tag, label) values ('test-tag', 'Test');
insert into public.events (type, user_id) values ('test', '00000000-0000-4000-8000-000000000001');
insert into public.reports (reporter_id, job_id, reason) values ('00000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000001', 'spam');
insert into public.data_requests (user_id, type) values ('00000000-0000-4000-8000-000000000001', 'export');
insert into private.audit_log (actor_id, action, target_table) values ('00000000-0000-4000-8000-000000000002', 'test', 'jobs');

create temp table public_tables on commit drop as
  select c.relname::text as name
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind = 'r'
  order by 1;
grant select on public_tables to anon, authenticated;

select is((select count(*)::int from public_tables), 17, 'the checks below cover all 17 public tables');

-- anon ---------------------------------------------------------------------
set local role anon;
select is_empty(format('select 1 from public.%I', name), format('anon reads no rows from %s', name))
  from public_tables;
select throws_ok(
  $$insert into public.jobs (slug, title, description, country, city, job_type, status)
    values ('anon-job', 't', 'd', 'JO', 'Amman', 'full_time', 'live')$$,
  '42501', null, 'anon cannot insert a job'
);
select throws_ok($$select * from private.audit_log$$, '42501', null, 'anon cannot read audit_log');
reset role;

-- the seeker, signed in ----------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-4000-8000-000000000001", "role": "authenticated"}';
select is_empty(format('select 1 from public.%I', name), format('a signed-in seeker reads no rows from %s', name))
  from public_tables;
select throws_ok(
  $$insert into public.profiles_users (user_id, role) values ('00000000-0000-4000-8000-000000000001', 'admin')$$,
  '42501', null, 'a seeker cannot insert a profiles_users row (no self-promotion)'
);
select throws_ok($$select * from private.audit_log$$, '42501', null, 'a seeker cannot read audit_log');
reset role;

-- service_role (server code) still sees data ------------------------------
set local role service_role;
select isnt_empty('select 1 from public.jobs', 'service_role reads jobs (bypasses RLS)');
reset role;

select * from finish();
rollback;
