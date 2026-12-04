-- M1 task 3 (review N1): API roles may change only the columns they own.
begin;
select * from no_plan();
select tests.fixture();

-- profiles_users: identity, role and status are admin-only.
select tests.login('seeker_a');
select is(tests.affected($$update public.profiles_users set full_name = 'Changed', locale = 'ar'
  where user_id = tests.id('seeker_a')$$), 1::bigint, 'seeker changes own name and locale');
select throws_ok($$update public.profiles_users set role = 'admin' where user_id = tests.id('seeker_a')$$,
  '42501', null, 'seeker cannot change own role');
select throws_ok($$update public.profiles_users set status = 'active', role = 'employer_member'
  where user_id = tests.id('seeker_a')$$, '42501', null, 'seeker cannot make self employer');
select throws_ok($$update public.profiles_users set status = 'suspended' where user_id = tests.id('seeker_a')$$,
  '42501', null, 'seeker cannot change own status');
select throws_ok($$update public.profiles_users set email = 'x@example.test' where user_id = tests.id('seeker_a')$$,
  '42501', null, 'seeker cannot change own email');
select throws_ok($$update public.profiles_users set phone = '962790000000' where user_id = tests.id('seeker_a')$$,
  '42501', null, 'seeker cannot change own phone');
select throws_ok($$update public.profiles_users set user_id = tests.id('seeker_b') where user_id = tests.id('seeker_a')$$,
  '42501', null, 'seeker cannot change own user_id');

select tests.login('admin');
select is(tests.affected($$update public.profiles_users set role = 'employer_member'
  where user_id = tests.id('seeker_new')$$), 1::bigint, 'admin changes a role');
select is(tests.affected($$update public.profiles_users set status = 'suspended'
  where user_id = tests.id('seeker_b')$$), 1::bigint, 'admin changes a status');

select tests.login('admin_suspended');
select is(tests.affected($$update public.profiles_users set full_name = 'x'
  where user_id = tests.id('admin_suspended')$$), 1::bigint, 'suspended admin edits own name');
select throws_ok($$update public.profiles_users set status = 'active' where user_id = tests.id('admin_suspended')$$,
  '42501', null, 'suspended admin cannot reactivate self');

-- candidate_profiles: user_id and embedding never change through the API.
select tests.login('seeker_a');
select is(tests.affected($$update public.candidate_profiles set headline = 'Fixture'
  where id = tests.id('profile_a')$$), 1::bigint, 'seeker edits own profile');
select throws_ok($$update public.candidate_profiles set embedding = array_fill(0.1, array[1024])::extensions.vector
  where id = tests.id('profile_a')$$, '42501', null, 'seeker cannot write own embedding');
select throws_ok($$update public.candidate_profiles set user_id = tests.id('seeker_new')
  where id = tests.id('profile_a')$$, '42501', null, 'seeker cannot move own profile');
select tests.login('admin');
select throws_ok($$update public.candidate_profiles set embedding = null, user_id = tests.id('seeker_new')
  where id = tests.id('profile_a')$$, '42501', null, 'admin cannot move a profile either');

-- Child tables: profile_id is fixed.
select tests.login('seeker_a');
select is(tests.affected($$update public.experiences set title = 'Changed' where id = tests.id('exp_a')$$),
  1::bigint, 'seeker edits own experience');
select throws_ok($$update public.experiences set profile_id = tests.id('profile_b') where id = tests.id('exp_a')$$,
  '42501', null, 'experience cannot move to another profile');
select throws_ok($$update public.educations set profile_id = tests.id('profile_b') where id = tests.id('edu_a')$$,
  '42501', null, 'education cannot move to another profile');
select throws_ok($$update public.profile_skills set profile_id = tests.id('profile_b') where id = tests.id('skill_a')$$,
  '42501', null, 'skill cannot move to another profile');
select throws_ok($$update public.alerts set last_sent_at = now() where id = tests.id('alert_a')$$,
  '42501', null, 'seeker cannot set alert last_sent_at');
select is(tests.affected($$update public.alerts set active = false where id = tests.id('alert_a')$$),
  1::bigint, 'seeker pauses own alert');

-- applications: employers move the stage and nothing else.
select tests.login('member_1');
select is(tests.affected($$update public.applications set stage = 'viewed' where id = tests.id('app_b1')$$),
  1::bigint, 'employer changes stage');
select throws_ok($$update public.applications set note = 'x' where id = tests.id('app_b1')$$,
  '42501', null, 'employer cannot write the note');
select throws_ok($$update public.applications set match_score = 99 where id = tests.id('app_b1')$$,
  '42501', null, 'employer cannot write the match score');
select throws_ok($$update public.applications set job_id = tests.id('job_1_draft') where id = tests.id('app_b1')$$,
  '42501', null, 'employer cannot move an application');
select tests.login('admin');
select throws_ok($$update public.applications set match_score = 1 where id = tests.id('app_b1')$$,
  '42501', null, 'admin cannot write the match score through the API');

-- consents: can only be withdrawn.
select tests.login('seeker_a');
select throws_ok($$update public.consents set terms_version = 'other' where id = tests.id('consent_a')$$,
  '42501', null, 'consent terms cannot change');
select throws_ok($$update public.consents set granted_at = now() - interval '1 year' where id = tests.id('consent_a')$$,
  '42501', null, 'consent date cannot change');
select is(tests.affected($$update public.consents set withdrawn_at = now() where id = tests.id('consent_a')$$),
  1::bigint, 'seeker withdraws consent');

-- employer_members: employer and user are fixed, for admins too.
select tests.login('admin');
select throws_ok($$update public.employer_members set employer_id = tests.id('emp_2') where id = tests.id('mem_1b')$$,
  '42501', null, 'membership cannot move employer');
select is(tests.affected($$update public.employer_members set role = 'owner' where id = tests.id('mem_1b')$$),
  1::bigint, 'admin changes a member role');

-- Server code (not an API role) is not limited.
select tests.logout();
select is(tests.affected($$update public.applications set match_score = 80, note = 'server'
  where id = tests.id('app_b1')$$), 1::bigint, 'server code writes match fields');
select is(tests.affected($$update public.profiles_users set role = 'admin' where user_id = tests.id('seeker_new')$$),
  1::bigint, 'server code changes a role');

select * from finish();
rollback;
