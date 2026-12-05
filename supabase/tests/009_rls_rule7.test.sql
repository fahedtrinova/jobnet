-- M1 RLS rule 7: admins act on every table through explicit policies,
-- except the server-written logs (profile_views, events), which they only
-- read. A suspended admin is an ordinary account.
begin;
select * from no_plan();
select tests.fixture();

select tests.login('admin');
select ok((select count(*) from public.profiles_users where user_id in (tests.id('seeker_a'), tests.id('member_2'), tests.id('admin_suspended'))) = 3, 'admin: reads account rows');
select ok(exists (select 1 from public.candidate_profiles where id = tests.id('profile_b')), 'admin: reads profiles');
select ok(exists (select 1 from public.experiences where id = tests.id('exp_b')), 'admin: reads experiences');
select ok(exists (select 1 from public.educations where id = tests.id('edu_b')), 'admin: reads educations');
select ok(exists (select 1 from public.profile_skills where id = tests.id('skill_b')), 'admin: reads skills');
select ok(exists (select 1 from public.cv_files where id = tests.id('cv_b')), 'admin: reads cv files');
select ok(exists (select 1 from public.employers where id = tests.id('emp_2')), 'admin: reads employers');
select ok(exists (select 1 from public.employer_members where id = tests.id('mem_2')), 'admin: reads members');
select ok(exists (select 1 from public.applications where id = tests.id('app_b2')), 'admin: reads applications');
select ok(exists (select 1 from public.alerts where id = tests.id('alert_b')), 'admin: reads alerts');
select ok(exists (select 1 from public.consents where id = tests.id('consent_b')), 'admin: reads consents');
select is(tests.affected($$update public.consents set withdrawn_at = now() where id = tests.id('consent_b')$$), 0::bigint, 'admin: cannot withdraw a consent for a user (S2)');
select is(tests.affected($$delete from public.consents where id = tests.id('consent_b')$$), 0::bigint, 'admin: cannot delete a consent (S2)');
select throws_ok($$insert into public.consents (user_id, purpose, terms_version) values (tests.id('seeker_b'), 'terms_and_privacy', '2026-12-draft')$$, '42501', null, 'admin: cannot give consent for a user (S2)');
select ok(exists (select 1 from public.group_tags where id = tests.id('tag_1')), 'admin: reads group tags');
select ok(exists (select 1 from public.reports where id = tests.id('report_1')), 'admin: reads reports');
select ok(exists (select 1 from public.data_requests where id = tests.id('dr_b')), 'admin: reads data requests');
select ok(exists (select 1 from public.profile_views where id = tests.id('view_1')), 'admin: reads profile views');
select ok(exists (select 1 from public.events where id = tests.id('event_1')), 'admin: reads events');

select is(tests.affected($$update public.employers set verified = true, verified_at = now() where id = tests.id('emp_2')$$), 1::bigint, 'admin: verifies an employer');
select is(tests.affected($$update public.jobs set status = 'live' where id = tests.id('job_2_draft')$$), 1::bigint, 'admin: approves a job');
select is(tests.affected($$update public.reports set status = 'actioned' where id = tests.id('report_1')$$), 1::bigint, 'admin: actions a report');
select is(tests.affected($$update public.data_requests set status = 'in_progress' where id = tests.id('dr_b')$$), 1::bigint, 'admin: works a data request');
select is(tests.affected($$update public.group_tags set active = false where id = tests.id('tag_1')$$), 1::bigint, 'admin: retires a group tag');
select is(tests.affected($$update public.applications set stage = 'viewed' where id = tests.id('app_b2')$$), 1::bigint, 'admin: moves an application');
select is(tests.affected($$insert into public.group_tags (tag, label) values ('fixture-admin-tag', 'x')$$), 1::bigint, 'admin: inserts a group tag');
select is(tests.affected($$insert into public.employers (name, country) values ('Fixture Admin Employer', 'JO')$$), 1::bigint, 'admin: creates an employer');
select is(tests.affected($$delete from public.jobs where id = tests.id('job_2_draft')$$), 1::bigint, 'admin: deletes a job');
select is(tests.affected($$delete from public.alerts where id = tests.id('alert_b')$$), 1::bigint, 'admin: deletes an alert');

-- Server-written logs: read only, for admins too.
select throws_ok($$insert into public.profile_views (profile_id, action) values (tests.id('profile_a'), 'view')$$, '42501', null, 'admin: cannot write profile_views');
select throws_ok($$insert into public.events (type) values ('fake')$$, '42501', null, 'admin: cannot write events');
select is(tests.affected($$update public.profile_views set action = 'download' where id = tests.id('view_1')$$), 0::bigint, 'admin: update profile_views 0 rows');
select is(tests.affected($$delete from public.profile_views where id = tests.id('view_1')$$), 0::bigint, 'admin: delete profile_views 0 rows');
select is(tests.affected($$update public.events set type = 'x' where id = tests.id('event_1')$$), 0::bigint, 'admin: update events 0 rows');
select is(tests.affected($$delete from public.events where id = tests.id('event_1')$$), 0::bigint, 'admin: delete events 0 rows');

-- A suspended admin is not an admin.
select tests.login('admin_suspended');
select set_eq('select user_id from public.profiles_users', array[tests.id('admin_suspended')], 'suspended admin: own account row only');
select is_empty('select 1 from public.employers', 'suspended admin: no employers');
select is_empty($$select 1 from public.jobs where status <> 'live'$$, 'suspended admin: live jobs only');
select is_empty('select 1 from public.events', 'suspended admin: no events');
select is(tests.affected($$update public.employers set verified = true$$), 0::bigint, 'suspended admin: update employers 0 rows');
select is(tests.affected($$update public.profiles_users set full_name = 'x' where user_id = tests.id('seeker_a')$$), 0::bigint, 'suspended admin: other account 0 rows');

select tests.logout();
select * from finish();
rollback;
