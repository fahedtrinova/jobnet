-- M1 task 9: public.auth_user_by_email (service_role only).
begin;
select * from no_plan();
select tests.fixture();

select function_privs_are('public', 'auth_user_by_email', array['text'],
  'anon', array[]::text[], 'anon cannot call auth_user_by_email');
select function_privs_are('public', 'auth_user_by_email', array['text'],
  'authenticated', array[]::text[], 'authenticated cannot call auth_user_by_email');
select function_privs_are('public', 'auth_user_by_email', array['text'],
  'service_role', array['EXECUTE'], 'service_role can call auth_user_by_email');

grant usage on schema tests to service_role;
set local role service_role;

select results_eq(
  $$select user_id, role::text, status::text from public.auth_user_by_email('member_1@fixture.test')$$,
  $$values (tests.id('member_1'), 'employer_member', 'active')$$,
  'finds an employer member');
select results_eq(
  $$select user_id, role::text, status::text from public.auth_user_by_email('  ADMIN_suspended@Fixture.TEST ')$$,
  $$values (tests.id('admin_suspended'), 'admin', 'suspended')$$,
  'case and surrounding spaces do not matter; status is returned');
select is_empty($$select * from public.auth_user_by_email('nobody@fixture.test')$$, 'unknown address: no row');
select is_empty($$select * from public.auth_user_by_email('')$$, 'empty address: no row');

select * from finish();
rollback;
