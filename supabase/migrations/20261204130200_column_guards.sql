-- M1 (review N1): RLS decides which rows a role may update, not which
-- columns. These triggers limit the columns the API roles (anon,
-- authenticated) may change. Server code (service_role) and security
-- definer functions are not limited.
--
-- private.guard_columns(mode, exemption, column...)
--   mode      'deny'  : the listed columns may not change
--             'allow' : only the listed columns may change
--   exemption 'admin_exempt' : an active admin may change anything
--             'no_exempt'    : applies to admins too
-- updated_at is always ignored (set_updated_at keeps it current).

create or replace function private.guard_columns()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  mode text := tg_argv[0];
  exemption text := tg_argv[1];
  listed text[] := tg_argv[2:];
  old_row jsonb;
  new_row jsonb;
  col text;
begin
  if current_user not in ('anon', 'authenticated') then
    return new;
  end if;
  if exemption = 'admin_exempt' and private.is_admin() then
    return new;
  end if;

  old_row := to_jsonb(old);
  new_row := to_jsonb(new);
  for col in select jsonb_object_keys(new_row) loop
    continue when col = 'updated_at';
    if (mode = 'deny' and col = any (listed)) or (mode = 'allow' and not col = any (listed)) then
      if old_row -> col is distinct from new_row -> col then
        raise exception 'column %.% cannot be changed', tg_table_name, col
          using errcode = '42501';
      end if;
    end if;
  end loop;
  return new;
end;
$$;

revoke execute on function private.guard_columns() from public;

create trigger guard_columns before update on public.profiles_users
  for each row execute function private.guard_columns(
    'deny', 'admin_exempt', 'id', 'user_id', 'role', 'status', 'email', 'phone', 'created_at');

create trigger guard_columns before update on public.candidate_profiles
  for each row execute function private.guard_columns(
    'deny', 'no_exempt', 'id', 'user_id', 'embedding', 'created_at');

create trigger guard_columns before update on public.experiences
  for each row execute function private.guard_columns('deny', 'admin_exempt', 'id', 'profile_id', 'created_at');
create trigger guard_columns before update on public.educations
  for each row execute function private.guard_columns('deny', 'admin_exempt', 'id', 'profile_id', 'created_at');
create trigger guard_columns before update on public.profile_skills
  for each row execute function private.guard_columns('deny', 'admin_exempt', 'id', 'profile_id', 'created_at');
create trigger guard_columns before update on public.cv_files
  for each row execute function private.guard_columns('deny', 'admin_exempt', 'id', 'profile_id', 'created_at');

create trigger guard_columns before update on public.alerts
  for each row execute function private.guard_columns(
    'deny', 'admin_exempt', 'id', 'user_id', 'last_sent_at', 'created_at');

create trigger guard_columns before update on public.employer_members
  for each row execute function private.guard_columns(
    'deny', 'no_exempt', 'id', 'employer_id', 'user_id', 'created_at');

-- Employers move an application through stages and nothing else; match
-- fields and notes are written by server code.
create trigger guard_columns before update on public.applications
  for each row execute function private.guard_columns('allow', 'no_exempt', 'stage');

-- A consent is a record of what was agreed: it can only be withdrawn.
create trigger guard_columns before update on public.consents
  for each row execute function private.guard_columns('allow', 'no_exempt', 'withdrawn_at');
