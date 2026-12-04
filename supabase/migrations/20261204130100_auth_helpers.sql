-- M1: helpers the RLS policies call, and the profiles_users row every new
-- auth user gets.
--
-- The helpers are security definer so policies can look up the caller's
-- role without chaining through other tables' policies. They only ever
-- answer about the caller (auth.uid()). A suspended or deleted account is
-- neither an admin nor an employer member.

create or replace function private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles_users
    where user_id = (select auth.uid()) and role = 'admin' and status = 'active'
  )
$$;

create or replace function private.my_employer_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select m.employer_id
  from public.employer_members m
  join public.profiles_users p on p.user_id = m.user_id
  where m.user_id = (select auth.uid()) and p.status = 'active'
$$;

create or replace function private.my_profile_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select id from public.candidate_profiles where user_id = (select auth.uid())
$$;

revoke execute on function private.is_admin(), private.my_employer_id(), private.my_profile_id() from public;
grant execute on function private.is_admin(), private.my_employer_id(), private.my_profile_id()
  to anon, authenticated, service_role;

-- Every new auth user starts as a seeker. Employer members and admins are
-- promoted by server code (invite flow, admin bootstrap). Only the locale is
-- taken from sign-up metadata; phone and email stay in auth.users.
create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles_users (user_id, role, locale)
  values (
    new.id,
    'seeker',
    case when new.raw_user_meta_data ->> 'locale' in ('ar', 'en')
      then new.raw_user_meta_data ->> 'locale' else 'ar' end
  )
  on conflict (user_id) do nothing;
  return new;
end;
$$;

revoke execute on function private.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();
