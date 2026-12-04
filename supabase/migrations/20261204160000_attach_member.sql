-- M1 (task 10, E1): attach a freshly invited account to an employer.
--
-- Server code calls this right after Auth creates the invited account
-- (admin.generateLink type 'invite'). It promotes the account to
-- employer_member, records the invited email on profiles_users (my_team
-- shows it) and adds the membership. The team cap trigger still applies.
--
-- Only a brand-new account can be attached: it must be an active seeker
-- with no candidate profile and no membership, and its auth email must be
-- the invited one. An employer has one owner.
-- service_role only; on any error the caller deletes the auth account it
-- just created.
create or replace function public.admin_attach_member(
  p_user_id uuid,
  p_employer_id uuid,
  p_role public.member_role,
  p_email text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_member_id uuid;
begin
  if v_email = '' or p_user_id is null or p_employer_id is null or p_role is null then
    raise exception 'user, employer, role and email are required' using errcode = '22023';
  end if;

  if not exists (
    select 1 from auth.users u where u.id = p_user_id and lower(u.email) = v_email
  ) then
    raise exception 'account and email do not match' using errcode = '22023';
  end if;

  -- Lock the employer first: the same lock the team cap takes, so two
  -- invites cannot both become owner.
  perform 1 from public.employers where id = p_employer_id for update;
  if not found then
    raise exception 'employer not found' using errcode = 'P0002';
  end if;

  if p_role = 'owner' and exists (
    select 1 from public.employer_members where employer_id = p_employer_id and role = 'owner'
  ) then
    raise exception 'employer already has an owner' using errcode = '23505';
  end if;

  update public.profiles_users p
  set role = 'employer_member', email = v_email
  where p.user_id = p_user_id
    and p.role = 'seeker'
    and p.status = 'active'
    and not exists (select 1 from public.candidate_profiles c where c.user_id = p_user_id)
    and not exists (select 1 from public.employer_members m where m.user_id = p_user_id);
  if not found then
    raise exception 'account cannot be attached' using errcode = '22023';
  end if;

  insert into public.employer_members (employer_id, user_id, role)
  values (p_employer_id, p_user_id, p_role)
  returning id into v_member_id;

  return v_member_id;
end;
$$;

revoke execute on function public.admin_attach_member(uuid, uuid, public.member_role, text)
  from public, anon, authenticated;
grant execute on function public.admin_attach_member(uuid, uuid, public.member_role, text)
  to service_role;
