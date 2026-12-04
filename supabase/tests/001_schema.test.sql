-- M0: schema shape, extensions, helpers and RLS switched on everywhere.
begin;
create extension if not exists pgtap with schema extensions;
select plan(31);

select has_extension('vector', 'pgvector is installed');
select has_extension('pg_trgm', 'pg_trgm is installed');
select is(
  (select n.nspname::text from pg_extension e join pg_namespace n on n.oid = e.extnamespace where e.extname = 'vector'),
  'extensions',
  'pgvector lives in the extensions schema'
);

select tables_are(
  'public',
  array[
    'profiles_users', 'candidate_profiles', 'experiences', 'educations', 'profile_skills',
    'cv_files', 'employers', 'employer_members', 'jobs', 'applications', 'alerts',
    'consents', 'profile_views', 'group_tags', 'events', 'reports', 'data_requests'
  ],
  'public has exactly the tables of brief section 5'
);
select has_table('private', 'audit_log', 'audit_log lives in private');

select is_empty(
  $$select n.nspname || '.' || c.relname
    from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where c.relkind in ('r', 'p') and n.nspname in ('public', 'private') and not c.relrowsecurity$$,
  'every table in public and private has RLS enabled'
);

select is_empty(
  $$select n.nspname || '.' || c.relname
    from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where c.relkind = 'r' and n.nspname in ('public', 'private')
      and not exists (
        select 1 from pg_trigger t
        where t.tgrelid = c.oid and t.tgname = 'set_updated_at' and not t.tgisinternal
      )$$,
  'every table has the updated_at trigger'
);

select col_type_is('public', 'jobs', 'embedding', 'extensions.vector(1024)', 'jobs.embedding is vector(1024)');
select col_type_is('public', 'candidate_profiles', 'embedding', 'extensions.vector(1024)', 'candidate_profiles.embedding is vector(1024)');
select col_is_unique('public', 'jobs', 'slug', 'jobs.slug is unique');
select col_is_unique('public', 'applications', array['job_id', 'profile_id'], 'one application per job and profile');
select col_is_unique('public', 'profiles_users', 'user_id', 'one profiles_users row per user');
select col_is_unique('public', 'candidate_profiles', 'user_id', 'one candidate profile per user');
select col_is_unique('public', 'employer_members', 'user_id', 'a member belongs to one employer');

select has_index('public', 'jobs', 'jobs_search_tsv_idx', 'GIN on jobs.search_tsv');
select has_index('public', 'candidate_profiles', 'candidate_profiles_search_tsv_idx', 'GIN on candidate_profiles.search_tsv');
select has_index('public', 'jobs', 'jobs_title_trgm_idx', 'trigram on jobs.title');
select has_index('public', 'jobs', 'jobs_embedding_idx', 'HNSW on jobs.embedding');
select has_index('public', 'candidate_profiles', 'candidate_profiles_embedding_idx', 'HNSW on candidate_profiles.embedding');
select has_index('public', 'jobs', 'jobs_status_country_city_created_idx', 'listing index on jobs');

-- Every foreign key column has an index that starts with it.
select is_empty(
  $$select c.conrelid::regclass::text || '.' || a.attname
    from pg_constraint c
    join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
    where c.contype = 'f'
      and c.connamespace in ('public'::regnamespace, 'private'::regnamespace)
      and not exists (
        select 1 from pg_index i
        where i.indrelid = c.conrelid and i.indkey[0] = c.conkey[1]
      )$$,
  'every foreign key is indexed'
);

-- Arabic normalisation
select is(private.normalize_search_text('أَحْمَد'), 'احمد', 'strips harakat and folds hamza alef');
select is(private.normalize_search_text('إدارة'), 'اداره', 'folds alef with hamza below and taa marbuta');
select is(private.normalize_search_text('مستشفى'), 'مستشفي', 'folds alef maqsura');
select is(private.normalize_search_text('مـــدير'), 'مدير', 'strips tatweel');
select is(private.normalize_search_text('Senior ENGINEER'), 'senior engineer', 'lower-cases Latin');
select is(private.normalize_search_text(null), '', 'null becomes empty');

-- Generated search columns
insert into public.jobs (slug, title, description, country, city, job_type, requirements)
values ('test-job-ar', 'مُهَنْدِس مَدَني', 'وصف الوظيفة', 'JO', 'Amman', 'full_time', array['أوتوكاد']);
select ok(
  (select search_tsv @@ to_tsquery('simple', private.normalize_search_text('مهندس')) from public.jobs where slug = 'test-job-ar'),
  'Arabic title matches without harakat'
);
select ok(
  (select search_tsv @@ to_tsquery('simple', private.normalize_search_text('اوتوكاد')) from public.jobs where slug = 'test-job-ar'),
  'requirements are searchable, hamza folded'
);

-- updated_at trigger
update public.jobs set updated_at = '2000-01-01', title = 'x' where slug = 'test-job-ar';
select ok(
  (select updated_at > '2000-01-02' from public.jobs where slug = 'test-job-ar'),
  'updated_at is set by the trigger on update'
);

select throws_ok(
  $$insert into public.jobs (slug, title, description, country, city, job_type, salary_min, salary_max)
    values ('bad-salary', 't', 'd', 'JO', 'Amman', 'full_time', 900, 500)$$,
  '23514',
  null,
  'salary_max below salary_min is rejected'
);

select * from finish();
rollback;
