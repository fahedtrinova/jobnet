-- M0: extensions, the private schema, shared helper functions and enums.

create extension if not exists vector with schema extensions;
create extension if not exists pg_trgm with schema extensions;

-- `private` holds helpers and tables that are never exposed through the
-- Data API (it is not in config api.schemas). API roles may use specific
-- functions in it, granted one by one.
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to anon, authenticated, service_role;
alter default privileges in schema private revoke execute on functions from public;

-- Keeps updated_at current on every table.
create or replace function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- Arabic-aware normalisation for full-text search: lower-case, strip
-- harakat and tatweel, fold alef variants to ا, alef maqsura to ي and
-- taa marbuta to ه. Mirrors lib/ai/embeddings.ts. Immutable so it can be
-- used in generated columns and indexes.
create or replace function private.normalize_search_text(input text)
returns text
language sql
immutable
parallel safe
set search_path = ''
as $$
  select translate(
    regexp_replace(lower(coalesce(input, '')), '[ً-ْٰـ]', '', 'g'),
    'أإآٱىة',
    'اااايه'
  )
$$;

-- array_to_string is only STABLE; generated columns need IMMUTABLE.
create or replace function private.join_text_array(input text[])
returns text
language sql
immutable
parallel safe
set search_path = ''
as $$
  select coalesce(array_to_string(input, ' '), '')
$$;

grant execute on function private.normalize_search_text(text) to anon, authenticated, service_role;
grant execute on function private.join_text_array(text[]) to anon, authenticated, service_role;

create type public.user_role as enum ('seeker', 'employer_member', 'admin');
create type public.account_status as enum ('active', 'suspended', 'deleted');
create type public.profile_visibility as enum ('searchable', 'applications_only', 'hidden');
create type public.job_type as enum ('full_time', 'part_time', 'contract', 'internship');
create type public.skill_level as enum ('basic', 'good', 'expert');
create type public.parse_status as enum ('queued', 'parsing', 'parsed', 'failed');
create type public.member_role as enum ('owner', 'member');
create type public.experience_level as enum ('entry', 'mid', 'senior', 'manager');
create type public.job_status as enum ('draft', 'pending', 'live', 'closed', 'expired', 'rejected');
create type public.job_source as enum ('direct', 'whatsapp_ingest', 'admin');
create type public.application_stage as enum ('new', 'viewed', 'shortlisted', 'interview', 'rejected', 'hired');
create type public.alert_channel as enum ('email', 'whatsapp');
create type public.alert_frequency as enum ('daily', 'weekly');
create type public.view_action as enum ('view', 'download', 'contact');
create type public.report_status as enum ('open', 'actioned', 'dismissed');
create type public.data_request_type as enum ('export', 'delete');
create type public.data_request_status as enum ('pending', 'in_progress', 'completed', 'rejected');
