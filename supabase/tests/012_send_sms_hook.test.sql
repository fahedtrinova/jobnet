-- M1 (N4): public.send_sms_hook refuses every real send; only Auth may call it.
begin;
select * from no_plan();

select function_privs_are('public', 'send_sms_hook', array['jsonb'],
  'anon', array[]::text[], 'anon cannot call send_sms_hook');
select function_privs_are('public', 'send_sms_hook', array['jsonb'],
  'authenticated', array[]::text[], 'authenticated cannot call send_sms_hook');
select function_privs_are('public', 'send_sms_hook', array['jsonb'],
  'service_role', array[]::text[], 'service_role cannot call send_sms_hook');
select function_privs_are('public', 'send_sms_hook', array['jsonb'],
  'supabase_auth_admin', array['EXECUTE'], 'supabase_auth_admin can call send_sms_hook');

-- Called as the owner: under `supabase test db` the postgres role cannot
-- SET ROLE supabase_auth_admin; the grant above already covers who may call it.
select is(
  public.send_sms_hook('{"user": {"phone": "962791234567"}, "sms": {"otp": "123456"}}'::jsonb) -> 'error' ->> 'http_code',
  '403',
  'a send is refused with 403'
);
select ok(
  public.send_sms_hook('{"user": {"phone": "962791234567"}, "sms": {"otp": "123456"}}'::jsonb) -> 'error' ->> 'message' <> '',
  'the refusal carries a message'
);
select ok(
  position('123456' in public.send_sms_hook('{"user": {"phone": "962791234567"}, "sms": {"otp": "123456"}}'::jsonb)::text) = 0,
  'the refusal does not echo the code'
);

select * from finish();
rollback;
