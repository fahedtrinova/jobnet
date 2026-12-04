-- M1: an employer team has at most 3 members (brief section 3), on insert
-- and when a member is moved to another employer.
begin;
select * from no_plan();
select tests.fixture();

insert into auth.users (id, email) values
  (tests.id('member_1c'), 'member_1c@fixture.test'),
  (tests.id('member_1d'), 'member_1d@fixture.test'),
  (tests.id('member_2c'), 'member_2c@fixture.test');

-- emp_1 has 2 members in the fixture: the third fits, the fourth does not.
select lives_ok($$insert into public.employer_members (id, employer_id, user_id)
  values (tests.id('mem_1c'), tests.id('emp_1'), tests.id('member_1c'))$$, 'third member fits');
select is((select count(*) from public.employer_members where employer_id = tests.id('emp_1')), 3::bigint, 'emp_1 has 3 members');
select throws_ok($$insert into public.employer_members (employer_id, user_id)
  values (tests.id('emp_1'), tests.id('member_1d'))$$, '23514', 'an employer team has at most 3 members', 'fourth member refused');

-- Updating a member of a full team without moving it still works.
select lives_ok($$update public.employer_members set role = 'owner' where id = tests.id('mem_1c')$$, 'role change in a full team works');

-- Moving a member into a full team fails; into a team with room works.
select throws_ok($$update public.employer_members set employer_id = tests.id('emp_1') where id = tests.id('mem_2s')$$,
  '23514', 'an employer team has at most 3 members', 'move into a full team refused');
select lives_ok($$update public.employer_members set employer_id = tests.id('emp_2') where id = tests.id('mem_1c')$$, 'move into a team with room works');
select is((select count(*) from public.employer_members where employer_id = tests.id('emp_2')), 3::bigint, 'emp_2 now has 3 members');
select lives_ok($$insert into public.employer_members (employer_id, user_id)
  values (tests.id('emp_1'), tests.id('member_1d'))$$, 'emp_1 has room again after the move');

-- A new team starts empty.
insert into public.employers (id, name, country) values (tests.id('emp_3'), 'Fixture Employer Three', 'JO');
select lives_ok($$insert into public.employer_members (employer_id, user_id, role)
  values (tests.id('emp_3'), tests.id('member_2c'), 'owner')$$, 'first member of a new employer');

select * from finish();
rollback;
