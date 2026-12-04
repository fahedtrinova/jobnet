-- M1: public.auth_rate_limit_hit, the per-number OTP limit (S1: 5 per hour).
begin;
select * from no_plan();

select function_privs_are('public', 'auth_rate_limit_hit', array['text', 'text', 'integer', 'interval'],
  'anon', array[]::text[], 'anon cannot call auth_rate_limit_hit');
select function_privs_are('public', 'auth_rate_limit_hit', array['text', 'text', 'integer', 'interval'],
  'authenticated', array[]::text[], 'authenticated cannot call auth_rate_limit_hit');
select function_privs_are('public', 'auth_rate_limit_hit', array['text', 'text', 'integer', 'interval'],
  'service_role', array['EXECUTE'], 'service_role can call auth_rate_limit_hit');
select table_privs_are('private', 'auth_rate_limit_hits', 'authenticated', array[]::text[], 'authenticated has no rights on the hits table');

create temp table k as select
  repeat('a', 64) as a, repeat('b', 64) as b, repeat('c', 64) as c;
grant select on k to service_role;

-- Old hits: 2 hours old (outside the window, kept) and 2 days old (purged).
insert into private.auth_rate_limit_hits (key_hash, kind, at)
  select c, 'otp_send', now() - interval '2 hours' from k
  union all select c, 'otp_send', now() - interval '2 days' from k;

set local role service_role;

select ok(public.auth_rate_limit_hit((select a from k), 'otp_send', 5, interval '1 hour'), 'hit 1 allowed');
select ok(public.auth_rate_limit_hit((select a from k), 'otp_send', 5, interval '1 hour'), 'hit 2 allowed');
select ok(public.auth_rate_limit_hit((select a from k), 'otp_send', 5, interval '1 hour'), 'hit 3 allowed');
select ok(public.auth_rate_limit_hit((select a from k), 'otp_send', 5, interval '1 hour'), 'hit 4 allowed');
select ok(public.auth_rate_limit_hit((select a from k), 'otp_send', 5, interval '1 hour'), 'hit 5 allowed');
select ok(not public.auth_rate_limit_hit((select a from k), 'otp_send', 5, interval '1 hour'), 'hit 6 refused');
select ok(not public.auth_rate_limit_hit((select a from k), 'otp_send', 5, interval '1 hour'), 'hit 7 refused');

select ok(public.auth_rate_limit_hit((select a from k), 'otp_verify', 5, interval '1 hour'), 'other kind, same key: allowed');
select ok(public.auth_rate_limit_hit((select b from k), 'otp_send', 5, interval '1 hour'), 'other key, same kind: allowed');
select ok(public.auth_rate_limit_hit((select c from k), 'otp_send', 1, interval '1 hour'), 'hits outside the window do not count');

select throws_ok($$select public.auth_rate_limit_hit((select a from k), 'otp_send', 0, interval '1 hour')$$, '22023', 'invalid rate limit', 'max 0 refused');
select throws_ok($$select public.auth_rate_limit_hit((select a from k), 'otp_send', 5, interval '0')$$, '22023', 'invalid rate limit', 'empty window refused');
select throws_ok($$select public.auth_rate_limit_hit((select a from k), 'otp_send', 5, interval '2 days')$$, '22023', 'invalid rate limit', 'window over a day refused');
select throws_ok($$select public.auth_rate_limit_hit('not-a-hash', 'otp_send', 5, interval '1 hour')$$, '23514', null, 'key that is not a sha256 hex refused');
select throws_ok($$select public.auth_rate_limit_hit((select a from k), 'OTP Send', 5, interval '1 hour')$$, '23514', null, 'bad kind refused');

reset role;

select is((select count(*) from private.auth_rate_limit_hits h, k where h.key_hash = k.a and h.kind = 'otp_send'), 5::bigint, 'refused hits are not recorded');
select is((select count(*) from private.auth_rate_limit_hits h, k where h.key_hash = k.c and h.at < now() - interval '1 day'), 0::bigint, 'hits older than a day purged');
select is((select count(*) from private.auth_rate_limit_hits h, k where h.key_hash = k.c), 2::bigint, '2-hour-old hit kept, new hit recorded');

select tests.login('nobody');
select throws_ok($$select public.auth_rate_limit_hit(repeat('d', 64), 'otp_send', 5, interval '1 hour')$$, '42501', null, 'authenticated: call refused');
select tests.login_anon();
select throws_ok($$select public.auth_rate_limit_hit(repeat('d', 64), 'otp_send', 5, interval '1 hour')$$, '42501', null, 'anon: call refused');

select * from finish();
rollback;
