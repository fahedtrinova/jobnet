-- M1 (review B1): jobnet has no passwords. Seekers sign in with a phone
-- code, staff with email links, and admins are created passwordless by
-- `pnpm admin:bootstrap`. Auth's signup and update-user endpoints still
-- accept a password, which would let anyone create a confirmed account for
-- any phone number without a code, or pre-register someone else's number.
-- Refuse any non-empty password at the database, for every path.

create or replace function private.refuse_password()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if coalesce(new.encrypted_password, '') <> '' then
    raise exception 'passwords are not used in jobnet' using errcode = '42501';
  end if;
  return new;
end;
$$;

revoke execute on function private.refuse_password() from public, anon, authenticated;

create trigger refuse_password
  before insert or update of encrypted_password on auth.users
  for each row execute function private.refuse_password();
