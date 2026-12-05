-- Synthetic seed data for local development and CI. No real people.
--   1 admin, 50 employers (40 verified) with 1-3 members each,
--   10,000 jobs, 30,000 seeker profiles with experience, education and
--   skills, ~25,000 applications, consents and a few WhatsApp group tags.
-- Deterministic: setseed() fixes random(), and ids are md5-derived.
-- Emails use the reserved .test domain. No phone numbers at all.
-- Embeddings are left null; M4 fills them with the embeddings provider.

select setseed(0.42);

-- Word lists ----------------------------------------------------------------

create temp table seed_roles (
  n int primary key,
  slug text not null,
  title_en text not null,
  title_ar text not null,
  category text not null,
  skills text[] not null
);

insert into seed_roles values
  (1,  'accountant',            'Accountant',                 'محاسب',                 'finance',       array['excel', 'ifrs', 'bookkeeping', 'quickbooks', 'vat', 'reconciliation']),
  (2,  'senior-accountant',     'Senior Accountant',          'محاسب أول',             'finance',       array['excel', 'ifrs', 'audit', 'sap', 'financial reporting', 'vat']),
  (3,  'sales-executive',       'Sales Executive',            'مندوب مبيعات',          'sales',         array['negotiation', 'crm', 'b2b sales', 'cold calling', 'salesforce', 'arabic']),
  (4,  'customer-service',      'Customer Service Agent',     'موظف خدمة عملاء',       'customer-service', array['communication', 'call center', 'crm', 'arabic', 'english', 'complaint handling']),
  (5,  'software-engineer',     'Software Engineer',          'مهندس برمجيات',         'it',            array['typescript', 'react', 'node.js', 'sql', 'git', 'aws']),
  (6,  'data-analyst',          'Data Analyst',               'محلل بيانات',           'it',            array['sql', 'python', 'power bi', 'excel', 'statistics', 'tableau']),
  (7,  'it-support',            'IT Support Specialist',      'أخصائي دعم فني',        'it',            array['windows', 'networking', 'active directory', 'troubleshooting', 'office 365', 'hardware']),
  (8,  'civil-engineer',        'Civil Engineer',             'مهندس مدني',            'engineering',   array['autocad', 'site supervision', 'quantity surveying', 'primavera', 'revit', 'concrete']),
  (9,  'mechanical-engineer',   'Mechanical Engineer',        'مهندس ميكانيك',         'engineering',   array['hvac', 'autocad', 'solidworks', 'maintenance', 'mep', 'project management']),
  (10, 'electrician',           'Electrician',                'كهربائي',               'construction',  array['electrical installation', 'wiring', 'safety', 'maintenance', 'panel boards', 'troubleshooting']),
  (11, 'site-supervisor',       'Site Supervisor',            'مشرف موقع',             'construction',  array['site supervision', 'safety', 'team leadership', 'scheduling', 'reporting', 'autocad']),
  (12, 'registered-nurse',      'Registered Nurse',           'ممرض قانوني',           'healthcare',    array['patient care', 'bls', 'icu', 'medication administration', 'emr', 'infection control']),
  (13, 'pharmacist',            'Pharmacist',                 'صيدلاني',               'healthcare',    array['dispensing', 'pharmacology', 'patient counselling', 'inventory', 'dha license', 'customer service']),
  (14, 'teacher',               'English Teacher',            'معلم لغة إنجليزية',     'education',     array['lesson planning', 'classroom management', 'ielts', 'curriculum', 'english', 'assessment']),
  (15, 'receptionist',          'Receptionist',               'موظف استقبال',          'admin',         array['communication', 'office 365', 'scheduling', 'arabic', 'english', 'customer service']),
  (16, 'hr-officer',            'HR Officer',                 'موظف موارد بشرية',      'hr',            array['recruitment', 'payroll', 'labour law', 'onboarding', 'hris', 'employee relations']),
  (17, 'marketing-specialist',  'Marketing Specialist',       'أخصائي تسويق',          'marketing',     array['social media', 'seo', 'content writing', 'google ads', 'canva', 'analytics']),
  (18, 'graphic-designer',      'Graphic Designer',           'مصمم جرافيك',           'marketing',     array['photoshop', 'illustrator', 'indesign', 'branding', 'figma', 'typography']),
  (19, 'driver',                'Delivery Driver',            'سائق توصيل',            'logistics',     array['driving license', 'route planning', 'customer service', 'gps', 'vehicle maintenance', 'time management']),
  (20, 'warehouse-keeper',      'Warehouse Keeper',           'أمين مستودع',           'logistics',     array['inventory', 'forklift', 'erp', 'stock control', 'excel', 'safety']),
  (21, 'chef',                  'Chef de Partie',             'طاهٍ',                  'hospitality',   array['food safety', 'haccp', 'menu planning', 'kitchen management', 'arabic cuisine', 'pastry']),
  (22, 'waiter',                'Waiter',                     'نادل',                  'hospitality',   array['customer service', 'pos', 'food safety', 'english', 'teamwork', 'upselling']),
  (23, 'cashier',               'Cashier',                    'كاشير',                 'retail',        array['pos', 'cash handling', 'customer service', 'arabic', 'english', 'inventory']),
  (24, 'store-manager',         'Store Manager',              'مدير متجر',             'retail',        array['team leadership', 'merchandising', 'inventory', 'sales', 'scheduling', 'kpi']);

create temp table seed_cities (country text, city text, weight int);
insert into seed_cities values
  ('JO', 'Amman', 6), ('JO', 'Irbid', 2), ('JO', 'Zarqa', 2), ('JO', 'Aqaba', 1),
  ('AE', 'Dubai', 5), ('AE', 'Abu Dhabi', 3), ('AE', 'Sharjah', 2), ('AE', 'Ajman', 1);

create temp table seed_names (lang text, first_names text[], last_names text[]);
insert into seed_names values
  ('ar',
   array['أحمد', 'محمد', 'خالد', 'عمر', 'يوسف', 'سارة', 'ليلى', 'نور', 'هند', 'رنا', 'زيد', 'لينا', 'طارق', 'دانة', 'مريم', 'سامي', 'علا', 'فادي', 'رامي', 'جود'],
   array['الحسن', 'العلي', 'الخطيب', 'النجار', 'الحداد', 'المصري', 'السعدي', 'الزعبي', 'العمري', 'الشامي', 'القاسم', 'البدور']),
  ('en',
   array['Ahmad', 'Mohammad', 'Khaled', 'Omar', 'Yousef', 'Sara', 'Layla', 'Noor', 'Hind', 'Rana', 'Zaid', 'Lina', 'Tariq', 'Dana', 'Maryam', 'Sami', 'Ola', 'Fadi', 'Rami', 'Joud'],
   array['Hassan', 'Ali', 'Khatib', 'Najjar', 'Haddad', 'Masri', 'Saadi', 'Zoubi', 'Omari', 'Shami', 'Qasem', 'Bdour']);

create temp table seed_generic_skills (skills text[]);
insert into seed_generic_skills values
  (array['english', 'arabic', 'microsoft office', 'teamwork', 'communication', 'problem solving', 'time management', 'french']);

-- Weighted pick of a city: returns (country, city).
create function pg_temp.pick_city(want_country text default null)
returns table (country text, city text)
language sql volatile as $$
  select c.country, c.city
  from seed_cities c, generate_series(1, c.weight)
  where want_country is null or c.country = want_country
  order by random()
  limit 1
$$;

create function pg_temp.seed_uuid(kind text, n int)
returns uuid language sql immutable as $$
  select md5(kind || ':' || n)::uuid
$$;

-- Users -----------------------------------------------------------------------

-- GoTrue expects the token columns to be '' rather than null.
create function pg_temp.add_user(uid uuid, user_email text)
returns uuid language sql volatile as $$
  insert into auth.users (
    id, instance_id, aud, role, email, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data,
    confirmation_token, recovery_token, email_change_token_new, email_change,
    created_at, updated_at
  ) values (
    uid, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', user_email, now(),
    '{"provider": "email", "providers": ["email"]}', '{}',
    '', '', '', '',
    now(), now()
  )
  returning id
$$;

select count(pg_temp.add_user(pg_temp.seed_uuid('admin', 1), 'admin-01@example.test')) as admins;
insert into public.profiles_users (user_id, role, locale, full_name, email)
values (pg_temp.seed_uuid('admin', 1), 'admin', 'en', 'Operator One', 'admin-01@example.test')
on conflict (user_id) do update
  set role = excluded.role, locale = excluded.locale, full_name = excluded.full_name, email = excluded.email;

-- Employers and members -------------------------------------------------------

insert into public.employers (id, name, country, industry, website, verified, verified_by, verified_at, created_at)
select
  pg_temp.seed_uuid('employer', i),
  (array['Nakheel', 'Petra', 'Wadi', 'Sahara', 'Jordan Valley', 'Gulf Star', 'Al Bayan', 'Oasis', 'Levant', 'Falcon'])[1 + (i - 1) % 10]
    || ' ' || (array['Trading', 'Solutions', 'Hospitality', 'Healthcare', 'Contracting'])[1 + (i - 1) / 10],
  case when i % 5 in (1, 2, 3) then 'JO' else 'AE' end,
  (array['retail', 'it', 'hospitality', 'healthcare', 'construction'])[1 + (i - 1) / 10],
  'https://employer-' || lpad(i::text, 2, '0') || '.example.test',
  i <= 40,
  case when i <= 40 then pg_temp.seed_uuid('admin', 1) end,
  case when i <= 40 then now() - make_interval(days => 90 - i) end,
  now() - make_interval(days => 100 - i)
from generate_series(1, 50) as i;

create temp table seed_members as
select
  e as employer_n,
  m as member_n,
  pg_temp.seed_uuid('member', e * 10 + m) as user_id,
  format('member-e%s-%s@example.test', lpad(e::text, 2, '0'), m) as email
from generate_series(1, 50) as e, generate_series(1, 3) as m
where m <= 1 + e % 3;

select count(pg_temp.add_user(user_id, email)) as members from seed_members;

insert into public.profiles_users (user_id, role, locale, full_name, email)
select user_id, 'employer_member', case when member_n = 1 then 'en' else 'ar' end,
       format('Employer %s Member %s', employer_n, member_n), email
from seed_members
on conflict (user_id) do update
  set role = excluded.role, locale = excluded.locale, full_name = excluded.full_name, email = excluded.email;

insert into public.employer_members (id, employer_id, user_id, role)
select pg_temp.seed_uuid('employer_member', employer_n * 10 + member_n),
       pg_temp.seed_uuid('employer', employer_n), user_id,
       case when member_n = 1 then 'owner'::public.member_role else 'member' end
from seed_members;

-- Jobs ------------------------------------------------------------------------

create temp table seed_jobs as
select
  i,
  r,
  (random() < 0.5) as in_arabic,
  -- 10% WhatsApp ingest (no employer), 5% admin-posted, rest direct
  case when i % 20 in (0, 1) then 'whatsapp_ingest' when i % 20 = 2 then 'admin' else 'direct' end as source,
  1 + floor(random() * 50)::int as employer_n,
  random() as status_roll,
  floor(random() * 60)::int as age_days
from generate_series(1, 10000) as i,
     lateral (select 1 + floor(random() * 24 + i * 0)::int as r) as roll;

insert into public.jobs (
  id, employer_id, slug, title, description, country, city, category, job_type, experience_level,
  salary_min, salary_max, salary_currency, requirements, status, source, source_text,
  expires_at, created_at, updated_at
)
select
  pg_temp.seed_uuid('job', j.i),
  case when j.source = 'direct' then pg_temp.seed_uuid('employer', j.employer_n) end,
  ro.slug || '-' || j.i,
  case when j.in_arabic then ro.title_ar else ro.title_en end,
  case when j.in_arabic
    then format('نبحث عن %s للعمل في %s. المتطلبات: %s. بيئة عمل مميزة ورواتب تنافسية.', ro.title_ar, loc.city, array_to_string(ro.skills[1:3], '، '))
    else format('We are hiring a %s in %s. Requirements: %s. Great team and competitive package.', ro.title_en, loc.city, array_to_string(ro.skills[1:3], ', '))
  end,
  loc.country,
  loc.city,
  ro.category,
  (array['full_time', 'full_time', 'full_time', 'full_time', 'part_time', 'contract', 'internship'])[1 + floor(random() * 7 + j.i * 0)::int]::public.job_type,
  (array['entry', 'mid', 'mid', 'senior', 'manager'])[1 + floor(random() * 5 + j.i * 0)::int]::public.experience_level,
  sal.lo,
  sal.lo + sal.spread,
  case when sal.lo is not null then case loc.country when 'JO' then 'JOD' else 'AED' end end,
  ro.skills[1:2 + floor(random() * 4 + j.i * 0)::int],
  case
    -- unverified employers (41-50) cannot have live jobs
    when j.source = 'direct' and j.employer_n > 40 then (array['draft', 'pending'])[1 + floor(random() * 2 + j.i * 0)::int]::public.job_status
    when j.status_roll < 0.75 then 'live'
    when j.status_roll < 0.83 then 'pending'
    when j.status_roll < 0.88 then 'draft'
    when j.status_roll < 0.95 then 'closed'
    else 'expired'
  end,
  j.source::public.job_source,
  case when j.source = 'whatsapp_ingest'
    then format('مطلوب %s في %s للتواصل عبر الرابط', ro.title_ar, loc.city)
  end,
  now() - make_interval(days => j.age_days) + make_interval(days => 45),
  now() - make_interval(days => j.age_days, mins => j.i % 1440),
  now() - make_interval(days => j.age_days, mins => j.i % 1440)
from seed_jobs j
join seed_roles ro on ro.n = j.r
cross join lateral pg_temp.pick_city(case when j.i * 0 = 0 then null end) as loc
cross join lateral (
  select
    case when random() < 0.7 then
      case loc.country
        when 'JO' then (300 + floor(random() * 22) * 100)::int
        else (3000 + floor(random() * 25) * 1000)::int
      end
    end as lo,
    case loc.country when 'JO' then 200 else 2000 end * (1 + floor(random() * 3))::int as spread
  where j.i is not null
) as sal;

-- Seekers -------------------------------------------------------------------

create temp table seed_seekers as
select
  i,
  pg_temp.seed_uuid('seeker', i) as user_id,
  pg_temp.seed_uuid('profile', i) as profile_id,
  1 + floor(random() * 24 + i * 0)::int as r,
  (random() < 0.5) as in_arabic,
  floor(random() * 20 + i * 0)::int as fn,
  floor(random() * 12 + i * 0)::int as ln,
  round((random() * 20)::numeric, 1) as years,
  random() as visibility_roll,
  random() as confirmed_roll
from generate_series(1, 30000) as i;

select count(pg_temp.add_user(user_id, format('seeker-%s@example.test', lpad(i::text, 5, '0')))) as seekers from seed_seekers;

insert into public.profiles_users (user_id, role, locale, full_name, email)
select
  s.user_id, 'seeker',
  case when s.in_arabic then 'ar' else 'en' end,
  n.first_names[1 + s.fn] || ' ' || n.last_names[1 + s.ln],
  format('seeker-%s@example.test', lpad(s.i::text, 5, '0'))
from seed_seekers s
join seed_names n on n.lang = case when s.in_arabic then 'ar' else 'en' end
on conflict (user_id) do update
  set role = excluded.role, locale = excluded.locale, full_name = excluded.full_name, email = excluded.email;

insert into public.candidate_profiles (
  id, user_id, headline, summary, current_title, years_experience, country, city,
  open_to_countries, job_types, salary_min, salary_currency, notice_period_days,
  work_authorisation, needs_sponsorship, languages, visibility, confirmed_at, created_at
)
select
  s.profile_id,
  s.user_id,
  case when s.in_arabic
    then format('%s بخبرة %s سنوات', ro.title_ar, floor(s.years))
    else format('%s with %s years of experience', ro.title_en, floor(s.years))
  end,
  case when s.in_arabic
    then format('%s أبحث عن فرصة في %s. مهاراتي: %s.', ro.title_ar, loc.city, array_to_string(ro.skills[1:3], '، '))
    else format('%s looking for a role in %s. Skills: %s.', ro.title_en, loc.city, array_to_string(ro.skills[1:3], ', '))
  end,
  case when s.in_arabic then ro.title_ar else ro.title_en end,
  s.years,
  loc.country,
  loc.city,
  case when random() < 0.3 then array['JO', 'AE'] else array[loc.country] end,
  case when random() < 0.7 then array['full_time']::public.job_type[] else array['full_time', 'part_time']::public.job_type[] end,
  case loc.country
    when 'JO' then (300 + floor(random() * 15) * 100)::int
    else (3000 + floor(random() * 20) * 1000)::int
  end,
  case loc.country when 'JO' then 'JOD' else 'AED' end,
  (array[0, 7, 14, 30, 30, 60, 90])[1 + floor(random() * 7)::int],
  case when random() < 0.8 then 'Citizen or valid residence' else 'Needs work visa' end,
  random() < 0.2,
  case when random() < 0.6 then array['arabic', 'english'] else array['arabic'] end,
  case
    when s.visibility_roll < 0.7 then 'searchable'
    when s.visibility_roll < 0.9 then 'applications_only'
    else 'hidden'
  end::public.profile_visibility,
  case when s.confirmed_roll < 0.85 then now() - make_interval(days => s.i % 120) end,
  now() - make_interval(days => s.i % 150)
from seed_seekers s
join seed_roles ro on ro.n = s.r
cross join lateral pg_temp.pick_city(case when s.i * 0 = 0 then null end) as loc;

-- 1 to 3 jobs per seeker, most recent current.
insert into public.experiences (profile_id, title, company, location, start_date, end_date, is_current, description)
select
  s.profile_id,
  case when s.in_arabic then ro.title_ar else ro.title_en end,
  format('Company %s', 1 + floor(random() * 500)::int),
  cp.city,
  (current_date - make_interval(years => k * 3))::date,
  case when k = 1 then null else (current_date - make_interval(years => (k - 1) * 3, months => 1))::date end,
  k = 1,
  null
from seed_seekers s
join seed_roles ro on ro.n = s.r
join public.candidate_profiles cp on cp.id = s.profile_id
cross join lateral generate_series(1, 1 + s.i % 3) as k;

insert into public.educations (profile_id, degree, field, institution, start_year, end_year)
select
  s.profile_id,
  (array['Diploma', 'Bachelor', 'Bachelor', 'Bachelor', 'Master'])[1 + s.i % 5],
  (array['Accounting', 'Business', 'Computer Science', 'Civil Engineering', 'Nursing', 'English Literature', 'Marketing', 'Hospitality'])[1 + s.i % 8],
  (array['University of Jordan', 'Yarmouk University', 'JUST', 'Hashemite University', 'UAE University', 'University of Sharjah', 'American University of Sharjah', 'Al Balqa Applied University'])[1 + s.i % 8],
  2000 + s.i % 18,
  2004 + s.i % 18
from seed_seekers s;

-- 3 to 8 distinct skills: the role's own skills first, then generic ones.
insert into public.profile_skills (profile_id, skill, level)
select s.profile_id, sk.skill, (array[null, 'basic', 'good', 'expert'])[1 + (s.i + sk.ord::int) % 4]::public.skill_level
from seed_seekers s
join seed_roles ro on ro.n = s.r
cross join seed_generic_skills g
cross join lateral (
  select distinct on (u.skill) u.skill, u.ord
  from unnest(ro.skills || g.skills) with ordinality as u(skill, ord)
  order by u.skill, u.ord
) as sk
where sk.ord <= 3 + (s.i % 6)
on conflict (profile_id, skill) do nothing;

insert into public.consents (user_id, purpose, terms_version, granted_at)
select user_id, 'terms_and_privacy', '2026-12-draft', now() - make_interval(days => i % 150)
from seed_seekers;

-- Applications: ~25,000 to live jobs, each seeker at most once per job.
insert into public.applications (job_id, profile_id, stage, created_at)
select distinct on (job_n, s.profile_id)
  pg_temp.seed_uuid('job', job_n),
  s.profile_id,
  (array['new', 'new', 'new', 'viewed', 'viewed', 'shortlisted', 'interview', 'rejected', 'rejected', 'hired'])[1 + (s.i + k) % 10]::public.application_stage,
  now() - make_interval(days => (s.i + k) % 30)
from seed_seekers s
cross join lateral generate_series(1, 2) as k
cross join lateral (select 1 + ((s.i * 7919 + k * 104729) % 10000) as job_n) as pick
where s.i % 3 <> 0
  and exists (select 1 from public.jobs j where j.id = pg_temp.seed_uuid('job', job_n) and j.status = 'live')
on conflict (job_id, profile_id) do nothing;

-- WhatsApp group tags -------------------------------------------------------

insert into public.group_tags (tag, label) values
  ('jo-amman', 'Amman jobs'),
  ('jo-north', 'Irbid and the north'),
  ('ae-dubai', 'Dubai jobs'),
  ('ae-abu-dhabi', 'Abu Dhabi jobs'),
  ('hospitality', 'Hospitality and restaurants'),
  ('healthcare', 'Healthcare');
