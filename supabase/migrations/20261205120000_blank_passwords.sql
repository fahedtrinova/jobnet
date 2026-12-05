-- M1 (review B1, revised): the first version raised on any non-empty
-- password, but Auth itself stores a random password hash when it creates a
-- user by admin createUser, by phone code and by email link, so every
-- sign-up failed. The database can't tell those random hashes from a
-- password someone chose, so instead of refusing the row it drops the hash:
-- no account ever holds a usable password, and every Auth path still works.
-- A password sign-up now leaves an unconfirmed account that can only be
-- confirmed with the phone code or email link (confirmations are on).

create or replace function private.refuse_password()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.encrypted_password := '';
  return new;
end;
$$;

revoke execute on function private.refuse_password() from public, anon, authenticated;

comment on function private.refuse_password() is
  'Blanks auth.users.encrypted_password on every insert and password update: jobnet has no passwords (review B1).';
