-- M1 RLS rule 3: employer members see and move applications to their own
-- employer's jobs only; seekers see their own applications through
-- my_applications(), with employer-side stages mapped.
begin;
select * from no_plan();
select tests.fixture();

-- Employer members --------------------------------------------------------
select tests.login('member_1');
select set_eq('select id from public.applications', array[tests.id('app_a1'), tests.id('app_b1')], 'member_1: applications to emp_1 jobs only');
select is(tests.affected($$update public.applications set stage = 'shortlisted' where id = tests.id('app_b1')$$), 1::bigint, 'member_1: moves own job application');
select is(tests.affected($$update public.applications set stage = 'hired' where id = tests.id('app_b2')$$), 0::bigint, 'member_1: other employer application 0 rows');
select is(tests.affected($$delete from public.applications where id = tests.id('app_b1')$$), 0::bigint, 'member_1: delete 0 rows');
select throws_ok($$insert into public.applications (job_id, profile_id) values (tests.id('job_1_draft'), tests.id('profile_a'))$$, '42501', null, 'member_1: insert refused');
select set_eq('select id from public.employers', array[tests.id('emp_1')], 'member_1: own employer only');
select is(tests.affected($$update public.employers set verified = true where id = tests.id('emp_1')$$), 0::bigint, 'member_1: cannot verify own employer');
select set_eq('select id from public.employer_members', array[tests.id('mem_1')], 'member_1: own membership row only');
select set_eq('select user_id from public.my_team()', array[tests.id('member_1'), tests.id('member_1b')], 'member_1: my_team lists emp_1 team');
select is(tests.affected($$update public.employer_members set role = 'member' where id = tests.id('mem_1')$$), 0::bigint, 'member_1: cannot change membership');
select is(tests.affected($$delete from public.employer_members where id = tests.id('mem_1b')$$), 0::bigint, 'member_1: cannot remove a member directly');
select throws_ok($$insert into public.employer_members (employer_id, user_id) values (tests.id('emp_1'), tests.id('seeker_new'))$$, '42501', null, 'member_1: cannot add a member directly');
select set_eq('select user_id from public.profiles_users', array[tests.id('member_1')], 'member_1: own account row only');
select is_empty('select 1 from public.candidate_profiles', 'member_1: no profiles before rule 2 (M5)');
select is_empty('select 1 from public.profile_views', 'member_1: no profile views');

select tests.login('member_1b');
select set_eq('select id from public.applications', array[tests.id('app_a1'), tests.id('app_b1')], 'member_1b: same team, same applications');

select tests.login('member_2');
select set_eq('select id from public.applications', array[tests.id('app_b2')], 'member_2: emp_2 applications only');
select is(tests.affected($$update public.applications set stage = 'viewed' where id = tests.id('app_a1')$$), 0::bigint, 'member_2: emp_1 application 0 rows');

select tests.login('member_2_suspended');
select is_empty('select 1 from public.applications', 'suspended member: no applications');
select is_empty('select 1 from public.employers', 'suspended member: no employer');
select is_empty('select * from public.my_team()', 'suspended member: no team');
select is(tests.affected($$update public.applications set stage = 'viewed' where id = tests.id('app_b2')$$), 0::bigint, 'suspended member: update 0 rows');

-- Seekers read their own applications through my_applications() ----------
select tests.login('seeker_a');
select results_eq('select id, job_id, seeker_stage from public.my_applications()',
  $$values (tests.id('app_a1'), tests.id('job_1_live'), 'shortlisted')$$, 'seeker_a: own application, interview shown as shortlisted');
select is_empty('select * from public.my_team()', 'seeker_a: my_team empty');

select tests.login('seeker_b');
select set_eq('select id, seeker_stage from public.my_applications()',
  $$values (tests.id('app_b1'), 'shortlisted'), (tests.id('app_b2'), 'closed')$$, 'seeker_b: own applications, stage moved by member_1 above');

-- Every stage maps to what the seeker may see.
select tests.logout();
create temp table stage_map (stage public.application_stage, seeker_stage text);
grant select, insert on stage_map to authenticated;
do $$
declare
  s public.application_stage;
begin
  foreach s in array enum_range(null::public.application_stage) loop
    update public.applications set stage = s where id = tests.id('app_a1');
    perform tests.login('seeker_a');
    insert into stage_map select s, seeker_stage from public.my_applications();
    perform tests.logout();
  end loop;
end;
$$;
select set_eq('select stage::text, seeker_stage from stage_map',
  $$values ('new', 'applied'), ('viewed', 'viewed'), ('shortlisted', 'shortlisted'),
    ('interview', 'shortlisted'), ('rejected', 'closed'), ('hired', 'hired')$$,
  'stage mapping covers every stage');

select * from finish();
rollback;
