-- M1: RLS rules 1, 3, 4 and 7 (BUILD_BRIEF 5.1). Rules 2, 5 and 6 come in M5.
-- Policies call auth.uid() and the helpers through (select ...) so Postgres
-- evaluates them once per statement, not once per row.

-- Rule 7: admins, through explicit policies -----------------------------------
-- Full access to every public table except the server-written logs
-- (profile_views, events: rule 6), which admins may only read.

do $$
declare
  t text;
begin
  foreach t in array array[
    'profiles_users', 'candidate_profiles', 'experiences', 'educations', 'profile_skills',
    'cv_files', 'employers', 'employer_members', 'jobs', 'applications', 'alerts',
    'consents', 'group_tags', 'reports', 'data_requests'
  ]
  loop
    execute format(
      'create policy admin_all on public.%I for all to authenticated
         using ((select private.is_admin())) with check ((select private.is_admin()))',
      t
    );
  end loop;
end;
$$;

create policy admin_select on public.profile_views for select to authenticated
  using ((select private.is_admin()));
create policy admin_select on public.events for select to authenticated
  using ((select private.is_admin()));

-- Rule 1: a seeker selects and updates only their own rows -------------------

create policy own_select on public.profiles_users for select to authenticated
  using (user_id = (select auth.uid()));
create policy own_update on public.profiles_users for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy own_select on public.candidate_profiles for select to authenticated
  using (user_id = (select auth.uid()));
create policy own_update on public.candidate_profiles for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
-- Consent comes before any profile data (S1): a profile can only be created
-- while the user has an active consent.
create policy own_insert_after_consent on public.candidate_profiles for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and embedding is null
    and exists (
      select 1 from public.consents c
      where c.user_id = (select auth.uid()) and c.withdrawn_at is null
    )
  );

create policy own_select on public.experiences for select to authenticated
  using (profile_id = (select private.my_profile_id()));
create policy own_update on public.experiences for update to authenticated
  using (profile_id = (select private.my_profile_id()))
  with check (profile_id = (select private.my_profile_id()));

create policy own_select on public.educations for select to authenticated
  using (profile_id = (select private.my_profile_id()));
create policy own_update on public.educations for update to authenticated
  using (profile_id = (select private.my_profile_id()))
  with check (profile_id = (select private.my_profile_id()));

create policy own_select on public.profile_skills for select to authenticated
  using (profile_id = (select private.my_profile_id()));
create policy own_update on public.profile_skills for update to authenticated
  using (profile_id = (select private.my_profile_id()))
  with check (profile_id = (select private.my_profile_id()));

-- CV files and data requests are written by server code only.
create policy own_select on public.cv_files for select to authenticated
  using (profile_id = (select private.my_profile_id()));

create policy own_select on public.data_requests for select to authenticated
  using (user_id = (select auth.uid()));

create policy own_select on public.alerts for select to authenticated
  using (user_id = (select auth.uid()));
create policy own_update on public.alerts for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Consents: given and read by their owner; an active one can be withdrawn
-- (guard_columns allows only withdrawn_at), and a withdrawn one is final.
create policy own_select on public.consents for select to authenticated
  using (user_id = (select auth.uid()));
create policy own_insert on public.consents for insert to authenticated
  with check (user_id = (select auth.uid()) and withdrawn_at is null);
create policy own_withdraw on public.consents for update to authenticated
  using (user_id = (select auth.uid()) and withdrawn_at is null)
  with check (user_id = (select auth.uid()));

-- Seekers read their applications only through this function, which maps
-- employer-side stages to what the seeker may see (rule 3):
-- new -> applied, viewed -> viewed, shortlisted/interview -> shortlisted,
-- rejected -> closed, hired -> hired (shown as closed with congratulations).
create or replace function public.my_applications()
returns table (id uuid, job_id uuid, seeker_stage text, created_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select a.id, a.job_id,
    case a.stage
      when 'new' then 'applied'
      when 'viewed' then 'viewed'
      when 'shortlisted' then 'shortlisted'
      when 'interview' then 'shortlisted'
      when 'rejected' then 'closed'
      when 'hired' then 'hired'
    end,
    a.created_at
  from public.applications a
  where a.profile_id = (select private.my_profile_id())
  order by a.created_at desc
$$;

revoke execute on function public.my_applications() from public, anon;
grant execute on function public.my_applications() to authenticated;

-- Employers: own row, own membership, team through a function ---------------

create policy member_select on public.employers for select to authenticated
  using (id = (select private.my_employer_id()));

create policy own_select on public.employer_members for select to authenticated
  using (user_id = (select auth.uid()));

create or replace function public.my_team()
returns table (user_id uuid, full_name text, email text, role public.member_role, created_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select m.user_id, p.full_name, p.email, m.role, m.created_at
  from public.employer_members m
  join public.profiles_users p on p.user_id = m.user_id
  where m.employer_id = (select private.my_employer_id())
  order by m.created_at
$$;

revoke execute on function public.my_team() from public, anon;
grant execute on function public.my_team() to authenticated;

-- Team of at most 3 per employer (brief section 3). Locks the employer row
-- so concurrent inserts cannot both pass the count.
create or replace function private.enforce_team_cap()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform 1 from public.employers where id = new.employer_id for update;
  if (
    select count(*) from public.employer_members
    where employer_id = new.employer_id and id <> new.id
  ) >= 3 then
    raise exception 'an employer team has at most 3 members'
      using errcode = '23514';
  end if;
  return new;
end;
$$;

revoke execute on function private.enforce_team_cap() from public, anon, authenticated;

create trigger enforce_team_cap before insert or update of employer_id on public.employer_members
  for each row execute function private.enforce_team_cap();

-- Rule 4: live jobs are public; other statuses only for the employer's
-- members (and admins, above) ------------------------------------------------

create policy live_select on public.jobs for select to anon, authenticated
  using (status = 'live');
create policy member_select on public.jobs for select to authenticated
  using (employer_id = (select private.my_employer_id()));

-- Rule 3: employer members select and update applications to their own
-- employer's jobs (guard_columns limits updates to stage) ------------------

create policy member_select on public.applications for select to authenticated
  using (exists (
    select 1 from public.jobs j
    where j.id = applications.job_id and j.employer_id = (select private.my_employer_id())
  ));
create policy member_update on public.applications for update to authenticated
  using (exists (
    select 1 from public.jobs j
    where j.id = applications.job_id and j.employer_id = (select private.my_employer_id())
  ))
  with check (exists (
    select 1 from public.jobs j
    where j.id = applications.job_id and j.employer_id = (select private.my_employer_id())
  ));
