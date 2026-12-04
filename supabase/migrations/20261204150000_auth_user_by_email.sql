-- M1 (task 9): look up an account by email, for server code only.
--
-- Email sign-in links go only to active admins and employer members; Auth's
-- generateLink would otherwise create a new account for an unknown address.
-- Invites use it to refuse an address that already has an account.
-- service_role only: callers never learn from the response whether an
-- address exists.
create or replace function public.auth_user_by_email(p_email text)
returns table (user_id uuid, role public.user_role, status public.account_status)
language sql
stable
security definer
set search_path = ''
as $$
  select u.id, p.role, p.status
  from auth.users u
  left join public.profiles_users p on p.user_id = u.id
  where lower(u.email) = lower(btrim(p_email))
  limit 1;
$$;

revoke execute on function public.auth_user_by_email(text) from public, anon, authenticated;
grant execute on function public.auth_user_by_email(text) to service_role;
