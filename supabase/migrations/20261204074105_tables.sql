-- M0: every table in BUILD_BRIEF section 5, RLS enabled with no policies
-- (default deny). Policies arrive with the milestones that need them:
-- rules 1, 3, 4, 7 in M1 and rules 2, 5, 6 in M5.

-- Accounts ------------------------------------------------------------------

create table public.profiles_users (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users (id) on delete cascade,
  role public.user_role not null default 'seeker',
  locale text not null default 'ar' check (locale in ('ar', 'en')),
  full_name text,
  phone text,
  email text,
  status public.account_status not null default 'active',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Seeker profile ------------------------------------------------------------

create table public.candidate_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users (id) on delete cascade,
  headline text check (char_length(headline) <= 120),
  summary text check (char_length(summary) <= 600),
  current_title text,
  years_experience numeric(4, 1) check (years_experience between 0 and 70),
  country text check (country in ('JO', 'AE')),
  city text,
  open_to_countries text[] not null default '{}' check (open_to_countries <@ array['JO', 'AE']),
  job_types public.job_type[] not null default '{}',
  salary_min integer check (salary_min >= 0),
  salary_currency text check (salary_currency in ('JOD', 'AED')),
  notice_period_days integer check (notice_period_days between 0 and 365),
  work_authorisation text,
  needs_sponsorship boolean not null default false,
  languages text[] not null default '{}',
  visibility public.profile_visibility not null default 'searchable',
  confirmed_at timestamptz,
  embedding extensions.vector(1024),
  -- Own columns only. Skills live in profile_skills; M5 search joins them
  -- (or switches this to a trigger-maintained column).
  search_tsv tsvector generated always as (
    setweight(to_tsvector('simple'::regconfig, private.normalize_search_text(current_title)), 'A') ||
    setweight(to_tsvector('simple'::regconfig, private.normalize_search_text(headline)), 'A') ||
    setweight(to_tsvector('simple'::regconfig, private.normalize_search_text(summary)), 'B') ||
    setweight(to_tsvector('simple'::regconfig, private.normalize_search_text(city)), 'C')
  ) stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.experiences (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.candidate_profiles (id) on delete cascade,
  title text not null,
  company text,
  location text,
  start_date date,
  end_date date,
  is_current boolean not null default false,
  description text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_date is null or start_date is null or end_date >= start_date)
);

create table public.educations (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.candidate_profiles (id) on delete cascade,
  degree text,
  field text,
  institution text,
  start_year integer check (start_year between 1950 and 2100),
  end_year integer check (end_year between 1950 and 2100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_year is null or start_year is null or end_year >= start_year)
);

create table public.profile_skills (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.candidate_profiles (id) on delete cascade,
  skill text not null check (skill = lower(skill) and char_length(skill) between 1 and 80),
  level public.skill_level,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (profile_id, skill)
);

create table public.cv_files (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.candidate_profiles (id) on delete cascade,
  storage_path text not null unique,
  mime_type text not null,
  size_bytes integer not null check (size_bytes > 0),
  parse_status public.parse_status not null default 'queued',
  parsed_json jsonb,
  parse_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Employers -----------------------------------------------------------------

create table public.employers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  country text not null check (country in ('JO', 'AE')),
  industry text,
  website text,
  verified boolean not null default false,
  verified_by uuid references auth.users (id) on delete set null,
  verified_at timestamptz,
  plan text not null default 'pilot',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- A member belongs to one employer (brief section 3). The team-of-3 cap is
-- enforced in M1 with the invite flow.
create table public.employer_members (
  id uuid primary key default gen_random_uuid(),
  employer_id uuid not null references public.employers (id) on delete cascade,
  user_id uuid not null unique references auth.users (id) on delete cascade,
  role public.member_role not null default 'member',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Jobs and applications ------------------------------------------------------

create table public.jobs (
  id uuid primary key default gen_random_uuid(),
  employer_id uuid references public.employers (id),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title text not null,
  description text not null,
  country text not null check (country in ('JO', 'AE')),
  city text not null,
  category text,
  job_type public.job_type not null,
  experience_level public.experience_level,
  salary_min integer check (salary_min >= 0),
  salary_max integer check (salary_max >= 0),
  salary_currency text check (salary_currency in ('JOD', 'AED')),
  requirements text[] not null default '{}',
  status public.job_status not null default 'draft',
  source public.job_source not null default 'direct',
  source_text text,
  expires_at timestamptz,
  embedding extensions.vector(1024),
  search_tsv tsvector generated always as (
    setweight(to_tsvector('simple'::regconfig, private.normalize_search_text(title)), 'A') ||
    setweight(to_tsvector('simple'::regconfig, private.normalize_search_text(private.join_text_array(requirements))), 'B') ||
    setweight(to_tsvector('simple'::regconfig, private.normalize_search_text(description)), 'C')
  ) stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (salary_max is null or salary_min is null or salary_max >= salary_min)
);

create table public.applications (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.jobs (id) on delete cascade,
  profile_id uuid not null references public.candidate_profiles (id) on delete cascade,
  stage public.application_stage not null default 'new',
  match_score integer check (match_score between 0 and 100),
  match_reason text check (char_length(match_reason) <= 140),
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (job_id, profile_id)
);

-- Alerts, consent, privacy ---------------------------------------------------

create table public.alerts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  channel public.alert_channel not null,
  frequency public.alert_frequency not null default 'daily',
  filters jsonb not null default '{}',
  active boolean not null default true,
  last_sent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.consents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  purpose text not null,
  terms_version text not null,
  granted_at timestamptz not null default now(),
  withdrawn_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.profile_views (
  id uuid primary key default gen_random_uuid(),
  employer_member_id uuid references public.employer_members (id) on delete set null,
  profile_id uuid not null references public.candidate_profiles (id) on delete cascade,
  job_id uuid references public.jobs (id) on delete set null,
  action public.view_action not null,
  at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.group_tags (
  id uuid primary key default gen_random_uuid(),
  tag text not null unique,
  label text not null,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Analytics events. Never personal data in meta.
create table public.events (
  id uuid primary key default gen_random_uuid(),
  type text not null,
  user_id uuid references auth.users (id) on delete set null,
  job_id uuid references public.jobs (id) on delete set null,
  src text,
  meta jsonb not null default '{}',
  at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid references auth.users (id) on delete set null,
  job_id uuid references public.jobs (id) on delete cascade,
  reason text not null,
  status public.report_status not null default 'open',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Kept after the account is deleted, as evidence the request was handled.
create table public.data_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete set null,
  type public.data_request_type not null,
  status public.data_request_status not null default 'pending',
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Audit trail, server-only. No personal data in meta. No foreign keys, so
-- entries outlive the rows and accounts they describe.
create table private.audit_log (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid,
  action text not null,
  target_table text not null,
  target_id uuid,
  meta jsonb not null default '{}',
  at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
revoke all on private.audit_log from public, anon, authenticated;
grant all on private.audit_log to service_role;

-- updated_at triggers and RLS on every table ---------------------------------

do $$
declare
  t record;
begin
  for t in
    select n.nspname as schema_name, c.relname as table_name
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where c.relkind = 'r' and n.nspname in ('public', 'private')
  loop
    execute format(
      'create trigger set_updated_at before update on %I.%I for each row execute function private.set_updated_at()',
      t.schema_name, t.table_name
    );
    execute format('alter table %I.%I enable row level security', t.schema_name, t.table_name);
  end loop;
end;
$$;
