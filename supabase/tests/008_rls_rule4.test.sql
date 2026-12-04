-- M1 RLS rule 4: live jobs are public; other statuses only for the
-- employer's own members and admins.
begin;
select * from no_plan();
select tests.fixture();

create temp view fixture_jobs as
  select id from public.jobs
  where id in (tests.id('job_1_live'), tests.id('job_1_draft'), tests.id('job_2_live'), tests.id('job_2_draft'));
grant select on fixture_jobs to anon, authenticated;
-- The view runs with its owner's rights; read jobs as the caller instead.
alter view fixture_jobs set (security_invoker = true);

select tests.login_anon();
select set_eq('select id from fixture_jobs', array[tests.id('job_1_live'), tests.id('job_2_live')], 'anon: live jobs only');

select tests.login('seeker_a');
select set_eq('select id from fixture_jobs', array[tests.id('job_1_live'), tests.id('job_2_live')], 'seeker: live jobs only');
select is(tests.affected($$update public.jobs set title = 'x' where id = tests.id('job_1_live')$$), 0::bigint, 'seeker: update job 0 rows');
select is(tests.affected($$delete from public.jobs where id = tests.id('job_1_live')$$), 0::bigint, 'seeker: delete job 0 rows');
select throws_ok($$insert into public.jobs (slug, title, description, country, city, job_type, status)
  values ('fixture-seeker-job', 'x', 'x', 'JO', 'Amman', 'full_time', 'live')$$, '42501', null, 'seeker: insert job refused');

select tests.login('member_1');
select set_eq('select id from fixture_jobs', array[tests.id('job_1_live'), tests.id('job_1_draft'), tests.id('job_2_live')], 'member_1: live jobs plus own drafts');
select is(tests.affected($$update public.jobs set title = 'x' where id = tests.id('job_2_live')$$), 0::bigint, 'member_1: other employer job 0 rows');
select is(tests.affected($$delete from public.jobs where id = tests.id('job_2_draft')$$), 0::bigint, 'member_1: delete other employer job 0 rows');

select tests.login('member_2');
select set_eq('select id from fixture_jobs', array[tests.id('job_1_live'), tests.id('job_2_live'), tests.id('job_2_draft')], 'member_2: live jobs plus own pending');

select tests.login('member_2_suspended');
select set_eq('select id from fixture_jobs', array[tests.id('job_1_live'), tests.id('job_2_live')], 'suspended member: live jobs only');

select tests.login('admin');
select set_eq('select id from fixture_jobs', array[tests.id('job_1_live'), tests.id('job_1_draft'), tests.id('job_2_live'), tests.id('job_2_draft')], 'admin: every job');

select tests.logout();
select * from finish();
rollback;
