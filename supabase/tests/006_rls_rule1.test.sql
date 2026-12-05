-- M1 RLS rule 1: a seeker selects and updates only their own rows, and
-- consent comes before any profile data. Also: what anon and a fresh
-- account see (nothing but live jobs and their own account row), and
-- UPDATE/DELETE on others' rows touching nothing (review N2).
begin;
select * from no_plan();
select tests.fixture();

-- Seeker A sees only their own rows ------------------------------------------
select tests.login('seeker_a');
select set_eq('select user_id from public.profiles_users', array[tests.id('seeker_a')], 'profiles_users: own row only');
select set_eq('select id from public.candidate_profiles', array[tests.id('profile_a')], 'candidate_profiles: own only');
select set_eq('select id from public.experiences', array[tests.id('exp_a')], 'experiences: own only');
select set_eq('select id from public.educations', array[tests.id('edu_a')], 'educations: own only');
select set_eq('select id from public.profile_skills', array[tests.id('skill_a')], 'profile_skills: own only');
select set_eq('select id from public.cv_files', array[tests.id('cv_a')], 'cv_files: own only');
select set_eq('select id from public.alerts', array[tests.id('alert_a')], 'alerts: own only');
select set_eq('select id from public.consents', array[tests.id('consent_a')], 'consents: own only');
select set_eq('select id from public.data_requests', array[tests.id('dr_a')], 'data_requests: own only');
select is_empty('select 1 from public.applications', 'applications: no direct read (my_applications instead)');
select is_empty('select 1 from public.employers', 'employers: none');
select is_empty('select 1 from public.employer_members', 'employer_members: none');
select is_empty('select 1 from public.profile_views', 'profile_views: none');
select is_empty('select 1 from public.events', 'events: none');
select is_empty('select 1 from public.reports', 'reports: none');
select is_empty('select 1 from public.group_tags', 'group_tags: none');

-- ...updates their own...
select is(tests.affected($$update public.profiles_users set full_name = 'A' where user_id = tests.id('seeker_a')$$), 1::bigint, 'update own account row');
select is(tests.affected($$update public.candidate_profiles set headline = 'A' where id = tests.id('profile_a')$$), 1::bigint, 'update own profile');
select is(tests.affected($$update public.experiences set title = 'A' where id = tests.id('exp_a')$$), 1::bigint, 'update own experience');
select is(tests.affected($$update public.educations set degree = 'A' where id = tests.id('edu_a')$$), 1::bigint, 'update own education');
select is(tests.affected($$update public.profile_skills set level = 'good' where id = tests.id('skill_a')$$), 1::bigint, 'update own skill');
select is(tests.affected($$update public.alerts set frequency = 'weekly' where id = tests.id('alert_a')$$), 1::bigint, 'update own alert');

-- ...but cannot touch anyone else's (N2: zero rows, no error)...
select is(tests.affected($$update public.profiles_users set full_name = 'x' where user_id = tests.id('seeker_b')$$), 0::bigint, 'update other account row: 0 rows');
select is(tests.affected($$update public.candidate_profiles set headline = 'x' where id = tests.id('profile_b')$$), 0::bigint, 'update other profile: 0 rows');
select is(tests.affected($$update public.experiences set title = 'x' where id = tests.id('exp_b')$$), 0::bigint, 'update other experience: 0 rows');
select is(tests.affected($$update public.educations set degree = 'x' where id = tests.id('edu_b')$$), 0::bigint, 'update other education: 0 rows');
select is(tests.affected($$update public.profile_skills set level = 'good' where id = tests.id('skill_b')$$), 0::bigint, 'update other skill: 0 rows');
select is(tests.affected($$update public.alerts set active = false where id = tests.id('alert_b')$$), 0::bigint, 'update other alert: 0 rows');
select is(tests.affected($$update public.consents set withdrawn_at = now() where id = tests.id('consent_b')$$), 0::bigint, 'withdraw other consent: 0 rows');
select is(tests.affected($$update public.applications set stage = 'hired' where id = tests.id('app_a1')$$), 0::bigint, 'update own application stage: 0 rows');

-- ...and server-written rows are read-only, own or not.
select is(tests.affected($$update public.cv_files set mime_type = 'x' where id = tests.id('cv_a')$$), 0::bigint, 'update own cv_files: 0 rows');
select is(tests.affected($$update public.data_requests set status = 'completed' where id = tests.id('dr_a')$$), 0::bigint, 'update own data_request: 0 rows');

-- No deletes through the API at all in M1 (N2).
select is(tests.affected($$delete from public.profiles_users where user_id = tests.id('seeker_a')$$), 0::bigint, 'delete own account row: 0 rows');
select is(tests.affected($$delete from public.candidate_profiles where id = tests.id('profile_a')$$), 0::bigint, 'delete own profile: 0 rows');
select is(tests.affected($$delete from public.experiences where id = tests.id('exp_a')$$), 0::bigint, 'delete own experience: 0 rows');
select is(tests.affected($$delete from public.consents where id = tests.id('consent_a')$$), 0::bigint, 'delete own consent: 0 rows');
select is(tests.affected($$delete from public.cv_files where id = tests.id('cv_a')$$), 0::bigint, 'delete own cv: 0 rows');
select is(tests.affected($$delete from public.alerts where id = tests.id('alert_b')$$), 0::bigint, 'delete other alert: 0 rows');
select is(tests.affected($$delete from public.applications$$), 0::bigint, 'delete applications: 0 rows');

-- Inserts for someone else are refused.
select throws_ok($$insert into public.experiences (profile_id, title) values (tests.id('profile_b'), 'x')$$, '42501', null, 'insert experience on other profile refused');
select throws_ok($$insert into public.profiles_users (user_id) values (tests.id('seeker_new'))$$, '42501', null, 'insert account row refused');
select throws_ok($$insert into public.consents (user_id, purpose, terms_version) values (tests.id('seeker_b'), 'terms_and_privacy', '2026-12-draft')$$, '42501', null, 'insert consent for other user refused');
select throws_ok($$insert into public.applications (job_id, profile_id) values (tests.id('job_2_live'), tests.id('profile_a'))$$, '42501', null, 'direct insert application refused (server action in M4)');

-- Consents: given and withdrawn by the owner; a withdrawal is final.
select is(tests.affected($$update public.consents set withdrawn_at = now() where id = tests.id('consent_a')$$), 1::bigint, 'withdraw own consent');
select is(tests.affected($$update public.consents set withdrawn_at = null where id = tests.id('consent_a')$$), 0::bigint, 'withdrawn consent cannot be undone: 0 rows');
select throws_ok($$insert into public.consents (user_id, purpose, terms_version, withdrawn_at) values (tests.id('seeker_a'), 'terms_and_privacy', '2026-12-draft', now())$$, '42501', null, 'cannot insert an already-withdrawn consent');

-- A consent is evidence (review S2): the database sets its dates, and only
-- the current terms can be agreed to.
select throws_ok($$insert into public.consents (user_id, purpose, terms_version) values (tests.id('seeker_a'), 'anything', '2026-12-draft')$$, '23514', null, 'consent purpose must be terms_and_privacy');
select throws_ok($$insert into public.consents (user_id, purpose, terms_version) values (tests.id('seeker_a'), 'terms_and_privacy', '2001-01')$$, '23514', null, 'consent must be for the current terms version');
insert into public.consents (id, user_id, purpose, terms_version, granted_at, created_at)
  values (tests.id('consent_a2'), tests.id('seeker_a'), 'terms_and_privacy', '2026-12-draft', '2001-01-01', '2001-01-01');
select is((select granted_at from public.consents where id = tests.id('consent_a2')), now(), 'backdated granted_at is replaced by now()');
select is((select created_at from public.consents where id = tests.id('consent_a2')), now(), 'backdated created_at is replaced by now()');
update public.consents set withdrawn_at = '2099-01-01' where id = tests.id('consent_a2');
select is((select withdrawn_at from public.consents where id = tests.id('consent_a2')), now(), 'withdrawn_at is stamped with now(), not the given time');

-- Consent before profile data (S1) -------------------------------------------
-- A consent to older terms does not unlock a profile.
select tests.logout();
insert into public.consents (user_id, purpose, terms_version) values (tests.id('seeker_new'), 'terms_and_privacy', '2025-old');
select tests.login('seeker_new');
select throws_ok($$insert into public.candidate_profiles (user_id) values (tests.id('seeker_new'))$$, '42501', null, 'no profile before consent (an old-terms consent does not count)');
select is(tests.affected($$insert into public.consents (user_id, purpose, terms_version) values (tests.id('seeker_new'), 'terms_and_privacy', '2026-12-draft')$$), 1::bigint, 'give consent');
select throws_ok($$insert into public.candidate_profiles (user_id) values (tests.id('seeker_b'))$$, '42501', null, 'no profile for another user');
select throws_ok($$insert into public.candidate_profiles (user_id, embedding) values (tests.id('seeker_new'), array_fill(0.1, array[1024])::extensions.vector)$$, '42501', null, 'no client-written embedding');
select is(tests.affected($$insert into public.candidate_profiles (user_id) values (tests.id('seeker_new'))$$), 1::bigint, 'profile after consent');
select throws_ok($$insert into public.candidate_profiles (user_id) values (tests.id('seeker_new'))$$, '23505', null, 'one profile per user');

-- Staff give no consent and create no candidate profile (review N5) -------
select tests.login('member_1');
select throws_ok($$insert into public.consents (user_id, purpose, terms_version) values (tests.id('member_1'), 'terms_and_privacy', '2026-12-draft')$$, '42501', null, 'employer member: consent refused');
select tests.logout();
insert into public.consents (user_id, purpose, terms_version) values (tests.id('member_1'), 'terms_and_privacy', '2026-12-draft');
select tests.login('member_1');
select throws_ok($$insert into public.candidate_profiles (user_id) values (tests.id('member_1'))$$, '42501', null, 'employer member: no candidate profile, even with a consent');

-- A fresh account sees its own row and live jobs, nothing else ---------------
select tests.logout();
insert into auth.users (id, email) values (tests.id('stranger'), 'stranger@fixture.test');
select tests.login('stranger');
select set_eq('select user_id from public.profiles_users', array[tests.id('stranger')], 'stranger: own account row only');
select is_empty($$select 1 from public.jobs where status <> 'live'$$, 'stranger: only live jobs');
select is_empty('select 1 from public.candidate_profiles', 'stranger: no profiles');
select is_empty('select 1 from public.experiences', 'stranger: no experiences');
select is_empty('select 1 from public.educations', 'stranger: no educations');
select is_empty('select 1 from public.profile_skills', 'stranger: no skills');
select is_empty('select 1 from public.cv_files', 'stranger: no cv files');
select is_empty('select 1 from public.employers', 'stranger: no employers');
select is_empty('select 1 from public.employer_members', 'stranger: no members');
select is_empty('select 1 from public.applications', 'stranger: no applications');
select is_empty('select 1 from public.alerts', 'stranger: no alerts');
select is_empty('select 1 from public.consents', 'stranger: no consents');
select is_empty('select 1 from public.profile_views', 'stranger: no profile views');
select is_empty('select 1 from public.group_tags', 'stranger: no group tags');
select is_empty('select 1 from public.events', 'stranger: no events');
select is_empty('select 1 from public.reports', 'stranger: no reports');
select is_empty('select 1 from public.data_requests', 'stranger: no data requests');
select is_empty('select * from public.my_applications()', 'stranger: my_applications empty');
select is_empty('select * from public.my_team()', 'stranger: my_team empty');

-- Anon sees live jobs and nothing else ---------------------------------------
select tests.login_anon();
select is_empty($$select 1 from public.jobs where status <> 'live'$$, 'anon: only live jobs');
select ok((select count(*) from public.jobs where id in (tests.id('job_1_live'), tests.id('job_2_live'))) = 2, 'anon: live jobs visible');
select is_empty('select 1 from public.profiles_users', 'anon: no account rows');
select is_empty('select 1 from public.candidate_profiles', 'anon: no profiles');
select is_empty('select 1 from public.experiences', 'anon: no experiences');
select is_empty('select 1 from public.educations', 'anon: no educations');
select is_empty('select 1 from public.profile_skills', 'anon: no skills');
select is_empty('select 1 from public.cv_files', 'anon: no cv files');
select is_empty('select 1 from public.employers', 'anon: no employers');
select is_empty('select 1 from public.employer_members', 'anon: no members');
select is_empty('select 1 from public.applications', 'anon: no applications');
select is_empty('select 1 from public.alerts', 'anon: no alerts');
select is_empty('select 1 from public.consents', 'anon: no consents');
select is_empty('select 1 from public.profile_views', 'anon: no profile views');
select is_empty('select 1 from public.group_tags', 'anon: no group tags');
select is_empty('select 1 from public.events', 'anon: no events');
select is_empty('select 1 from public.reports', 'anon: no reports');
select is_empty('select 1 from public.data_requests', 'anon: no data requests');
select is(tests.affected($$update public.jobs set title = 'x'$$), 0::bigint, 'anon: update jobs 0 rows');
select is(tests.affected($$delete from public.jobs$$), 0::bigint, 'anon: delete jobs 0 rows');
select is(tests.affected($$update public.profiles_users set full_name = 'x'$$), 0::bigint, 'anon: update accounts 0 rows');
select throws_ok($$insert into public.consents (user_id, purpose, terms_version) values (tests.id('seeker_a'), 'terms_and_privacy', '2026-12-draft')$$, '42501', null, 'anon: insert consent refused');
select throws_ok('select * from public.my_applications()', '42501', null, 'anon: cannot call my_applications');
select throws_ok('select * from public.my_team()', '42501', null, 'anon: cannot call my_team');

select tests.logout();
select * from finish();
rollback;
