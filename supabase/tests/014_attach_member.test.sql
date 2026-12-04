-- M1 task 10 (E1): public.admin_attach_member (service_role only).
begin;
select * from no_plan();
select tests.fixture();

select function_privs_are('public', 'admin_attach_member',
  array['uuid', 'uuid', 'member_role', 'text'],
  'anon', array[]::text[], 'anon cannot call admin_attach_member');
select function_privs_are('public', 'admin_attach_member',
  array['uuid', 'uuid', 'member_role', 'text'],
  'authenticated', array[]::text[], 'authenticated cannot call admin_attach_member');
select function_privs_are('public', 'admin_attach_member',
  array['uuid', 'uuid', 'member_role', 'text'],
  'service_role', array['EXECUTE'], 'service_role can call admin_attach_member');

-- Fresh invited accounts (the new-user trigger makes them seekers), and a
-- new employer with no team yet.
insert into auth.users (id, email) values
  (tests.id('inv_owner'), 'inv_owner@fixture.test'),
  (tests.id('inv_owner2'), 'inv_owner2@fixture.test'),
  (tests.id('inv_m1'), 'inv_m1@fixture.test'),
  (tests.id('inv_m2'), 'inv_m2@fixture.test'),
  (tests.id('inv_m3'), 'inv_m3@fixture.test');
insert into public.employers (id, name, country) values (tests.id('emp_new'), 'New Employer', 'JO');

grant usage on schema tests to service_role;
set local role service_role;

select lives_ok(
  $$select public.admin_attach_member(tests.id('inv_owner'), tests.id('emp_new'), 'owner', ' INV_Owner@Fixture.test ')$$,
  'attaches the invited owner (email case and spaces do not matter)');
reset role;
select results_eq(
  $$select role::text, email from public.profiles_users where user_id = tests.id('inv_owner')$$,
  $$values ('employer_member', 'inv_owner@fixture.test')$$,
  'the owner is now an employer member with the invited email');
select results_eq(
  $$select employer_id, role::text from public.employer_members where user_id = tests.id('inv_owner')$$,
  $$values (tests.id('emp_new'), 'owner')$$,
  'the owner belongs to the employer');
set local role service_role;

select throws_ok(
  $$select public.admin_attach_member(tests.id('inv_owner2'), tests.id('emp_new'), 'owner', 'inv_owner2@fixture.test')$$,
  '23505', 'employer already has an owner', 'a second owner is refused');
select throws_ok(
  $$select public.admin_attach_member(tests.id('inv_m1'), tests.id('emp_new'), 'member', 'someone_else@fixture.test')$$,
  '22023', 'account and email do not match', 'the email must be the account''s');
select throws_ok(
  $$select public.admin_attach_member(tests.id('inv_m1'), tests.id('emp_missing'), 'member', 'inv_m1@fixture.test')$$,
  'P0002', 'employer not found', 'an unknown employer is refused');
select throws_ok(
  $$select public.admin_attach_member(tests.id('inv_m1'), tests.id('emp_new'), 'member', '')$$,
  '22023', 'user, employer, role and email are required', 'an empty email is refused');

-- Existing accounts cannot be pulled into a team.
select throws_ok(
  $$select public.admin_attach_member(tests.id('seeker_a'), tests.id('emp_new'), 'member', 'seeker_a@fixture.test')$$,
  '22023', 'account cannot be attached', 'a seeker with a profile is refused');
select throws_ok(
  $$select public.admin_attach_member(tests.id('member_1b'), tests.id('emp_new'), 'member', 'member_1b@fixture.test')$$,
  '22023', 'account cannot be attached', 'a member of another employer is refused');
select throws_ok(
  $$select public.admin_attach_member(tests.id('admin'), tests.id('emp_new'), 'member', 'admin@fixture.test')$$,
  '22023', 'account cannot be attached', 'an admin is refused');
select throws_ok(
  $$select public.admin_attach_member(tests.id('inv_owner'), tests.id('emp_new'), 'member', 'inv_owner@fixture.test')$$,
  '22023', 'account cannot be attached', 'attaching twice is refused');

-- Team of 3: owner + 2 members, the 4th is refused by the cap trigger.
select lives_ok(
  $$select public.admin_attach_member(tests.id('inv_m1'), tests.id('emp_new'), 'member', 'inv_m1@fixture.test')$$,
  'second member attaches');
select lives_ok(
  $$select public.admin_attach_member(tests.id('inv_m2'), tests.id('emp_new'), 'member', 'inv_m2@fixture.test')$$,
  'third member attaches');
select throws_ok(
  $$select public.admin_attach_member(tests.id('inv_m3'), tests.id('emp_new'), 'member', 'inv_m3@fixture.test')$$,
  '23514', 'an employer team has at most 3 members', 'a fourth member is refused');
reset role;
select results_eq(
  $$select role::text from public.profiles_users where user_id = tests.id('inv_m3')$$,
  $$values ('seeker')$$,
  'a refused attach leaves the account unchanged');

-- The new owner sees the team through my_team().
select tests.login('inv_owner');
select set_eq(
  $$select email, role::text from public.my_team()$$,
  $$values ('inv_owner@fixture.test', 'owner'), ('inv_m1@fixture.test', 'member'), ('inv_m2@fixture.test', 'member')$$,
  'my_team lists the three members with their emails');
select tests.logout();

select * from finish();
rollback;
