-- M1 (N4): Send-SMS auth hook that refuses every send. Until an SMS provider
-- is approved (gate G2), phone sign-in works only for the test numbers in the
-- auth config, which skip delivery and never reach this hook. Any other
-- number gets an error and no text goes out.
--
-- Auth calls this as supabase_auth_admin; nobody else may.
create or replace function public.send_sms_hook(event jsonb)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
    'error', jsonb_build_object(
      'http_code', 403,
      'message', 'SMS sending is turned off. Only test numbers can sign in.'
    )
  );
$$;

revoke execute on function public.send_sms_hook(jsonb) from public, anon, authenticated, service_role;
grant execute on function public.send_sms_hook(jsonb) to supabase_auth_admin;
