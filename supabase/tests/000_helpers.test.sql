-- Test helpers shared by the RLS tests. Runs first and commits (no
-- rollback), so the later files can call tests.*. Test databases only: this
-- schema is never part of a migration.
create extension if not exists pgtap with schema extensions;
create schema if not exists tests;
grant usage on schema tests to anon, authenticated;

-- Stable ids for fixture rows, by name. Disjoint from the seed's ids.
create or replace function tests.id(name text)
returns uuid language sql immutable as $$
  select md5('jobnet-test:' || name)::uuid
$$;

-- Act as a signed-in user (the API's `authenticated` role with a JWT).
create or replace function tests.login(name text)
returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims',
    json_build_object('sub', tests.id(name), 'role', 'authenticated')::text, true);
  set local role authenticated;
end;
$$;

-- Act as a visitor without a session.
create or replace function tests.login_anon()
returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
  set local role anon;
end;
$$;

create or replace function tests.logout()
returns void language plpgsql as $$
begin
  reset role;
  perform set_config('request.jwt.claims', '', true);
end;
$$;

-- Rows a statement touched, as the current role. RLS hides rows from
-- UPDATE and DELETE without raising, so "0" is how a denial shows (N2).
create or replace function tests.affected(statement text)
returns bigint language plpgsql as $$
declare
  n bigint;
begin
  execute statement;
  get diagnostics n = row_count;
  return n;
end;
$$;

-- The fixture every RLS test starts from (call inside the test's
-- transaction, as postgres):
--   seeker_a, seeker_b : seekers with consent and a profile (profile_a/_b)
--   seeker_new         : signed up, no consent, no profile
--   member_1 (owner), member_1b : employer emp_1
--   member_2 (owner), member_2_suspended : employer emp_2
--   admin, admin_suspended
--   jobs job_1_live, job_1_draft (emp_1), job_2_live, job_2_draft (emp_2)
--   applications app_a1 (profile_a -> job_1_live), app_b1, app_b2
create or replace function tests.fixture()
returns void language plpgsql as $$
declare
  u text;
begin
  foreach u in array array['seeker_a', 'seeker_b', 'seeker_new', 'member_1', 'member_1b',
    'member_2', 'member_2_suspended', 'admin', 'admin_suspended']
  loop
    insert into auth.users (id, email, raw_user_meta_data)
    values (tests.id(u), u || '@fixture.test', '{"locale":"en"}');
  end loop;

  update public.profiles_users set full_name = 'Fixture ' || f.name,
      email = f.name || '@fixture.test',
      role = case when f.name like 'admin%' then 'admin'::public.user_role
                  when f.name like 'member%' then 'employer_member'::public.user_role
                  else 'seeker'::public.user_role end,
      status = case when f.name like '%suspended' then 'suspended'::public.account_status
                    else 'active'::public.account_status end
    from (select unnest(array['seeker_a', 'seeker_b', 'seeker_new', 'member_1', 'member_1b',
      'member_2', 'member_2_suspended', 'admin', 'admin_suspended']) as name) f
    where user_id = tests.id(f.name);

  insert into public.employers (id, name, country) values
    (tests.id('emp_1'), 'Fixture Employer One', 'JO'),
    (tests.id('emp_2'), 'Fixture Employer Two', 'AE');
  insert into public.employer_members (id, employer_id, user_id, role) values
    (tests.id('mem_1'), tests.id('emp_1'), tests.id('member_1'), 'owner'),
    (tests.id('mem_1b'), tests.id('emp_1'), tests.id('member_1b'), 'member'),
    (tests.id('mem_2'), tests.id('emp_2'), tests.id('member_2'), 'owner'),
    (tests.id('mem_2s'), tests.id('emp_2'), tests.id('member_2_suspended'), 'member');

  insert into public.jobs (id, employer_id, slug, title, description, country, city, job_type, status) values
    (tests.id('job_1_live'), tests.id('emp_1'), 'fixture-job-1-live', 'Fixture job', 'Fixture', 'JO', 'Amman', 'full_time', 'live'),
    (tests.id('job_1_draft'), tests.id('emp_1'), 'fixture-job-1-draft', 'Fixture job', 'Fixture', 'JO', 'Amman', 'full_time', 'draft'),
    (tests.id('job_2_live'), tests.id('emp_2'), 'fixture-job-2-live', 'Fixture job', 'Fixture', 'AE', 'Dubai', 'full_time', 'live'),
    (tests.id('job_2_draft'), tests.id('emp_2'), 'fixture-job-2-draft', 'Fixture job', 'Fixture', 'AE', 'Dubai', 'full_time', 'pending');

  insert into public.consents (id, user_id, purpose, terms_version) values
    (tests.id('consent_a'), tests.id('seeker_a'), 'terms_and_privacy', 'fixture'),
    (tests.id('consent_b'), tests.id('seeker_b'), 'terms_and_privacy', 'fixture');
  insert into public.candidate_profiles (id, user_id) values
    (tests.id('profile_a'), tests.id('seeker_a')),
    (tests.id('profile_b'), tests.id('seeker_b'));
  insert into public.experiences (id, profile_id, title) values
    (tests.id('exp_a'), tests.id('profile_a'), 'Fixture'),
    (tests.id('exp_b'), tests.id('profile_b'), 'Fixture');
  insert into public.educations (id, profile_id, degree) values
    (tests.id('edu_a'), tests.id('profile_a'), 'Fixture'),
    (tests.id('edu_b'), tests.id('profile_b'), 'Fixture');
  insert into public.profile_skills (id, profile_id, skill) values
    (tests.id('skill_a'), tests.id('profile_a'), 'fixture'),
    (tests.id('skill_b'), tests.id('profile_b'), 'fixture');
  insert into public.cv_files (id, profile_id, storage_path, mime_type, size_bytes) values
    (tests.id('cv_a'), tests.id('profile_a'), 'fixture/a.pdf', 'application/pdf', 1),
    (tests.id('cv_b'), tests.id('profile_b'), 'fixture/b.pdf', 'application/pdf', 1);

  insert into public.applications (id, job_id, profile_id, stage) values
    (tests.id('app_a1'), tests.id('job_1_live'), tests.id('profile_a'), 'interview'),
    (tests.id('app_b1'), tests.id('job_1_live'), tests.id('profile_b'), 'new'),
    (tests.id('app_b2'), tests.id('job_2_live'), tests.id('profile_b'), 'rejected');

  insert into public.alerts (id, user_id, channel) values
    (tests.id('alert_a'), tests.id('seeker_a'), 'email'),
    (tests.id('alert_b'), tests.id('seeker_b'), 'email');
  insert into public.data_requests (id, user_id, type) values
    (tests.id('dr_a'), tests.id('seeker_a'), 'export'),
    (tests.id('dr_b'), tests.id('seeker_b'), 'export');
  insert into public.profile_views (id, employer_member_id, profile_id, job_id, action) values
    (tests.id('view_1'), tests.id('mem_1'), tests.id('profile_a'), tests.id('job_1_live'), 'view');
  insert into public.events (id, type, user_id) values
    (tests.id('event_1'), 'fixture', tests.id('seeker_a'));
  insert into public.reports (id, reporter_id, job_id, reason) values
    (tests.id('report_1'), tests.id('seeker_a'), tests.id('job_2_live'), 'fixture');
  insert into public.group_tags (id, tag, label) values
    (tests.id('tag_1'), 'fixture-tag', 'Fixture');
end;
$$;

grant execute on all functions in schema tests to anon, authenticated;

select plan(1);
select pass('test helpers installed');
select * from finish();
