-- M0: indexes from BUILD_BRIEF section 5.

-- Full-text search
create index candidate_profiles_search_tsv_idx on public.candidate_profiles using gin (search_tsv);
create index jobs_search_tsv_idx on public.jobs using gin (search_tsv);

-- Fuzzy title match
create index jobs_title_trgm_idx on public.jobs using gin (title extensions.gin_trgm_ops);

-- Semantic search (cosine, matching lib/ai/embeddings.ts unit vectors)
create index candidate_profiles_embedding_idx on public.candidate_profiles
  using hnsw (embedding extensions.vector_cosine_ops);
create index jobs_embedding_idx on public.jobs
  using hnsw (embedding extensions.vector_cosine_ops);

-- Job listings and filters
create index jobs_status_country_city_created_idx on public.jobs (status, country, city, created_at desc);

-- Foreign keys (unique constraints already index profiles_users.user_id,
-- candidate_profiles.user_id, employer_members.user_id and
-- applications(job_id, profile_id))
create index profile_skills_skill_idx on public.profile_skills (skill);
create index experiences_profile_id_idx on public.experiences (profile_id);
create index educations_profile_id_idx on public.educations (profile_id);
create index cv_files_profile_id_idx on public.cv_files (profile_id);
create index employers_verified_by_idx on public.employers (verified_by);
create index employer_members_employer_id_idx on public.employer_members (employer_id);
create index jobs_employer_id_idx on public.jobs (employer_id);
create index applications_profile_id_idx on public.applications (profile_id);
create index alerts_user_id_idx on public.alerts (user_id);
create index consents_user_id_idx on public.consents (user_id);
create index profile_views_employer_member_id_idx on public.profile_views (employer_member_id);
create index profile_views_profile_id_idx on public.profile_views (profile_id);
create index profile_views_job_id_idx on public.profile_views (job_id);
create index events_user_id_idx on public.events (user_id);
create index events_job_id_idx on public.events (job_id);
create index reports_reporter_id_idx on public.reports (reporter_id);
create index reports_job_id_idx on public.reports (job_id);
create index data_requests_user_id_idx on public.data_requests (user_id);
