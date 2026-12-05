-- M1 (review S2, N5): a consent row is evidence of what a seeker agreed to
-- and when (story S1), so the API roles cannot choose its dates, its
-- purpose or its terms version, and admins can read consents but never
-- write or delete them. Only active seekers give consent or create a
-- candidate profile (staff accounts stay out of CV search).
--
-- Review N1: `alter default privileges in schema private revoke execute on
-- functions from public` in 20261204074034_foundations.sql does nothing
-- (per-schema defaults can only add to the global ones). Each private
-- function revokes PUBLIC itself, and 003_privileges checks an allowlist.

-- The terms version the app shows (lib/auth/terms.ts TERMS_VERSION). When
-- the terms change, a new migration replaces this function; seekers whose
-- consent is for an older version are sent back to the consent page.
create or replace function private.current_terms_version()
returns text
language sql
immutable
set search_path = ''
as $$
  select '2026-12-draft'::text
$$;

revoke execute on function private.current_terms_version() from public;
grant execute on function private.current_terms_version() to authenticated, service_role;

-- Inserts from the API: the database sets the dates, and only the current
-- terms can be agreed to. Withdrawals are stamped with the time they
-- happen. Server code (service_role) and seeds are not limited.
create or replace function private.stamp_consent()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user not in ('anon', 'authenticated') then
    return new;
  end if;
  if tg_op = 'INSERT' then
    if new.withdrawn_at is not null then
      raise exception 'a consent cannot be given already withdrawn' using errcode = '42501';
    end if;
    if new.purpose is distinct from 'terms_and_privacy'
      or new.terms_version is distinct from private.current_terms_version() then
      raise exception 'consent must be for the current terms' using errcode = '23514';
    end if;
    new.granted_at := now();
    new.created_at := now();
  elsif old.withdrawn_at is null and new.withdrawn_at is not null then
    new.withdrawn_at := now();
  end if;
  return new;
end;
$$;

revoke execute on function private.stamp_consent() from public, anon, authenticated;

create trigger stamp_consent before insert or update on public.consents
  for each row execute function private.stamp_consent();

-- Admins read consents; nobody deletes or edits them through the API.
drop policy admin_all on public.consents;
create policy admin_select on public.consents for select to authenticated
  using ((select private.is_admin()));

-- Only an active seeker gives consent...
drop policy own_insert on public.consents;
create policy own_insert on public.consents for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and withdrawn_at is null
    and exists (
      select 1 from public.profiles_users p
      where p.user_id = (select auth.uid()) and p.role = 'seeker' and p.status = 'active'
    )
  );

-- ...and creates a profile, once they hold an active consent to the
-- current terms.
drop policy own_insert_after_consent on public.candidate_profiles;
create policy own_insert_after_consent on public.candidate_profiles for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and embedding is null
    and exists (
      select 1 from public.profiles_users p
      where p.user_id = (select auth.uid()) and p.role = 'seeker' and p.status = 'active'
    )
    and exists (
      select 1 from public.consents c
      where c.user_id = (select auth.uid())
        and c.withdrawn_at is null
        and c.purpose = 'terms_and_privacy'
        and c.terms_version = (select private.current_terms_version())
    )
  );
