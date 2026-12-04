-- M1 task 2: the new-user trigger and the role helpers the policies use.
begin;
select * from no_plan();
select tests.fixture();

-- New auth users get a seeker row; only the locale comes from metadata.
insert into auth.users (id, email, phone, raw_user_meta_data) values
  (tests.id('new_en'), 'new_en@fixture.test', '962790009991', '{"locale":"en","role":"admin"}'),
  (tests.id('new_bad'), null, '962790009992', '{"locale":"fr"}'),
  (tests.id('new_none'), null, '962790009993', null);

select results_eq(
  $$select role::text, locale, phone, email, status::text from public.profiles_users
    where user_id = tests.id('new_en')$$,
  $$values ('seeker', 'en', null::text, null::text, 'active')$$,
  'new user: seeker, locale from metadata, role metadata ignored, phone/email not copied'
);
select is((select locale from public.profiles_users where user_id = tests.id('new_bad')), 'ar',
  'new user: unknown locale falls back to ar');
select is((select locale from public.profiles_users where user_id = tests.id('new_none')), 'ar',
  'new user: no metadata falls back to ar');

-- is_admin
select tests.login('admin');
select ok(private.is_admin(), 'is_admin: active admin');
select tests.login('admin_suspended');
select ok(not private.is_admin(), 'is_admin: suspended admin is not an admin');
select tests.login('seeker_a');
select ok(not private.is_admin(), 'is_admin: seeker');
select tests.login('member_1');
select ok(not private.is_admin(), 'is_admin: employer member');
select tests.login_anon();
select ok(not private.is_admin(), 'is_admin: anon');

-- my_employer_id
select tests.login('member_1');
select is(private.my_employer_id(), tests.id('emp_1'), 'my_employer_id: owner');
select tests.login('member_1b');
select is(private.my_employer_id(), tests.id('emp_1'), 'my_employer_id: member');
select tests.login('member_2_suspended');
select is(private.my_employer_id(), null, 'my_employer_id: suspended member gets none');
select tests.login('seeker_a');
select is(private.my_employer_id(), null, 'my_employer_id: seeker gets none');
select tests.login_anon();
select is(private.my_employer_id(), null, 'my_employer_id: anon gets none');

-- my_profile_id
select tests.login('seeker_a');
select is(private.my_profile_id(), tests.id('profile_a'), 'my_profile_id: own profile');
select tests.login('seeker_new');
select is(private.my_profile_id(), null, 'my_profile_id: none before a profile exists');
select tests.login_anon();
select is(private.my_profile_id(), null, 'my_profile_id: anon gets none');

select tests.logout();
select * from finish();
rollback;
