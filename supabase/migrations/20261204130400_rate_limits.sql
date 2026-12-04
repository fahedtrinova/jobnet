-- M1: per-number limits on phone OTP sends and checks (S1: at most 5 per
-- hour). Server actions call public.auth_rate_limit_hit with a keyed hash of
-- the phone number, never the number itself. service_role only.

create table private.auth_rate_limit_hits (
  id bigint generated always as identity primary key,
  key_hash text not null check (key_hash ~ '^[0-9a-f]{64}$'),
  kind text not null check (kind ~ '^[a-z_]{1,32}$'),
  at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index auth_rate_limit_hits_key_idx on private.auth_rate_limit_hits (key_hash, kind, at);
create index auth_rate_limit_hits_at_idx on private.auth_rate_limit_hits (at);

alter table private.auth_rate_limit_hits enable row level security;
create trigger set_updated_at before update on private.auth_rate_limit_hits
  for each row execute function private.set_updated_at();
revoke all on private.auth_rate_limit_hits from public, anon, authenticated;

-- Records one attempt and returns true, or returns false (recording
-- nothing) when p_max attempts already fall inside p_window. Serialised per
-- key and kind with an advisory lock. Entries older than a day are dropped.
create or replace function public.auth_rate_limit_hit(
  p_key_hash text,
  p_kind text,
  p_max integer,
  p_window interval
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  recent integer;
begin
  if p_max < 1 or p_window <= interval '0' or p_window > interval '1 day' then
    raise exception 'invalid rate limit' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(p_key_hash || ':' || p_kind, 0));

  delete from private.auth_rate_limit_hits where at < now() - interval '1 day';

  select count(*) into recent
  from private.auth_rate_limit_hits
  where key_hash = p_key_hash and kind = p_kind and at > now() - p_window;

  if recent >= p_max then
    return false;
  end if;

  insert into private.auth_rate_limit_hits (key_hash, kind) values (p_key_hash, p_kind);
  return true;
end;
$$;

revoke execute on function public.auth_rate_limit_hit(text, text, integer, interval) from public, anon, authenticated;
grant execute on function public.auth_rate_limit_hit(text, text, integer, interval) to service_role;
