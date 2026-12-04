# Build Brief — Jobs Network MVP

Working codename: `jobnet` (replace with the product name once decided, see D1).
Markets: Jordan and the UAE. Languages: Arabic and English, RTL-first.
Source of truth for *why*: the product spec doc ("Jobs Network MVP: Product Spec and Roadmap"). This file is the source of truth for *what to build and how to know it is done*.

---

## 0. How to use this brief

- Build milestone by milestone (section 9). Never start milestone N+1 before the human has approved milestone N.
- Every feature has acceptance criteria ("Done when"). A feature is not done until each criterion is covered by an automated test or, where that is impossible, a written manual check in `docs/PROGRESS.md`.
- If something here is ambiguous, pick the simplest option that satisfies the acceptance criteria, record it in `docs/DECISIONS.md`, and move on. Ask the human only at the gates listed in section 11.

---

## 1. Decisions

Fill in the "Value" column before kickoff. If a value is blank, use the default and log it in `docs/DECISIONS.md`.

| ID | Decision | Value | Default if blank |
| --- | --- | --- | --- |
| D1 | Product name and domain | | `jobnet`, localhost only |
| D2 | Default language | | Arabic (with English toggle) |
| D3 | Hosting region | | Supabase EU (Frankfurt); Vercel default |
| D4 | LLM provider and models | | Anthropic API: `claude-haiku-5-5` for parsing and structuring, `claude-sonnet-5-5` for match reasons and NL search |
| D5 | Embedding provider | | Any provider with a 1024-dim multilingual (Arabic + English) model, behind `lib/ai/embeddings.ts` |
| D6 | SMS provider for sign-in codes | | Supabase phone auth with Twilio, test mode only |
| D7 | WhatsApp Business provider | | Meta Cloud API direct, sandbox only |
| D8 | Transactional email | | Resend |
| D9 | Frontline (no-CV) seeker path in MVP? | | Yes, questionnaire only; voice notes later |
| D10 | Currencies shown | | JOD for Jordan jobs, AED for UAE jobs |
| D11 | Brand colours, fonts, logo | | Neutral palette, IBM Plex Sans Arabic + Inter, text logo |
| D12 | Who reviews each milestone | | The repo owner |

---

## 2. Stack (fixed unless a decision above changes it)

- Next.js (App Router, latest stable), TypeScript `strict`, React Server Components where sensible.
- Tailwind CSS + shadcn/ui. RTL via `dir` on `<html>` and logical CSS properties (`ms-`, `me-`, `ps-`, `pe-`) only. Never `ml-`/`mr-`.
- i18n: `next-intl`, routes `/ar/...` and `/en/...`. All UI strings in `messages/ar.json` and `messages/en.json`. No hard-coded strings in components.
- Supabase: Postgres, Auth, Storage, Row Level Security, `pgvector`, `pg_trgm`. Local development with the Supabase CLI; all schema changes as migrations in `supabase/migrations`.
- Background jobs: Supabase Edge Functions + `pg_cron` / a jobs table, or a hosted queue if simpler. Must be retry-safe (idempotent).
- Validation: Zod at every boundary (forms, API routes, AI outputs).
- Tests: Vitest (unit), pgTAP or SQL tests run via the Supabase CLI (RLS), Playwright (E2E, both locales, mobile viewport).
- Package manager: pnpm. Node LTS.
- Monitoring: Sentry (or equivalent) behind an env flag.
- Deploy: Vercel (preview per PR). Production deploys only after human approval.

---

## 3. Users and roles

| Role | How they get an account | Can do |
| --- | --- | --- |
| `seeker` | Self sign-up with phone number + one-time code | Own profile, own applications, browse jobs, alerts |
| `employer_member` | Invited by an admin (email magic link), attached to one employer | Post and manage the employer's jobs, see applicants to those jobs, search searchable profiles, team of up to 3 |
| `admin` | Seeded / promoted by another admin | Everything, plus verification, moderation, ingestion, metrics |

Employers must be `verified = true` before their jobs go live or they can search profiles.

---

## 4. Features and acceptance criteria

### 4.1 Seeker

**S1. Sign up / sign in by phone**
Done when:
- A new user enters a phone number (Jordan +962 or UAE +971 formats accepted; others rejected with a clear message), receives a code, and lands on onboarding.
- Codes expire in 10 minutes; max 5 attempts per number per hour.
- Consent screen is shown before any profile data is stored; the accepted terms version and timestamp are written to `consents`.

**S2. Profile from CV upload**
Done when:
- Accepts PDF, DOCX, JPG, PNG up to 10 MB. Files go to a private storage bucket; no public URLs.
- Parsing runs in the background; the user sees progress and gets the result in under 30 seconds for a typical CV (p90 on the synthetic test set).
- Parsed fields are shown in an editable review form. Nothing is visible to employers until the user presses "Confirm".
- Arabic, English and mixed CVs parse into the same schema (section 6.1).
- Parse failures fall back to the questionnaire with the fields that did parse pre-filled.

**S3. Profile from questionnaire (no CV)**
Done when:
- Six short questions: target role, years of experience, last job title + employer, top skills, city/country, availability. Arabic or English answers.
- AI generates the structured profile and a clean downloadable CV PDF (both languages available).

**S4. Preferences**
Fields: target roles (up to 5), countries (JO, AE), cities, job types (full-time, part-time, contract, internship), salary expectation (min, currency), notice period, work authorisation (free-text + "need sponsorship" boolean), languages.

**S5. Job feed and search**
Done when:
- Filters: country, city, category, experience level, job type, salary range, posted within (24h, 7d, 30d). Keyword search over title + description.
- Sort: "Best match" (default when profile is confirmed) and "Newest".
- Results are paginated (20 per page), load under 1 s server time on 10k seeded jobs.

**S6. One-tap apply**
Done when:
- Applying uses the confirmed profile; optional note up to 500 characters.
- A seeker cannot apply twice to the same job. Applying to an expired or closed job is blocked.

**S7. Applications tracker**
Shows each application and its seeker-visible stage: Applied, Viewed, Shortlisted, Closed (Rejected and Hired both appear as "Closed" with a neutral message, unless the employer marks Hired, then "Congratulations" copy).

**S8. Alerts**
Email digest (daily or weekly) built from saved preferences. WhatsApp digest behind a feature flag (milestone M7). Each alert is opt-in and can be turned off from the message and from settings.

**S9. Privacy controls**
Done when:
- Visibility: `searchable` (default after confirm), `applications_only`, `hidden`. Change takes effect immediately for employer search.
- "Download my data" produces a JSON + original CV files zip within 1 minute.
- "Delete my account" removes profile, files, embeddings, alerts; applications are anonymised for employer history; an audit row is kept without personal data. Done within 24 hours, confirmed by email/SMS.

### 4.2 Employer

**E1. Invite and team**
Admin invites by email; invitee sets name; up to 3 members per employer. Members can invite teammates up to the limit.

**E2. Post a job by pasting text**
Done when:
- HR pastes free text (as they would in WhatsApp, Arabic or English). AI returns structured fields (section 6.2) into an editable form.
- Required before submit: title, country, city, job type, description. Salary optional but encouraged.
- Jobs from verified employers go live immediately; others wait in the admin queue.
- Jobs expire after 30 days by default (editable up to 60); expired jobs leave search but keep their page with an "expired" banner.

**E3. Applicant inbox per job**
Done when:
- Applicants are listed with match score (0–100), a one-line reason, headline, years of experience, location.
- Stages: New, Viewed (auto on open), Shortlisted, Interview, Rejected, Hired. Bulk move supported.
- Opening a profile writes a `profile_views` row (action `view`); downloading a CV writes `download`; clicking WhatsApp/email contact writes `contact`.

**E4. CV database search**
Done when:
- Only `searchable` profiles of confirmed seekers appear, and only for verified employers.
- Filters: country, city, years of experience range, skills, languages, job type preference, "need sponsorship".
- Plain-language query box: the query is converted to filters + a semantic query (section 6.4). The interpreted filters are shown as removable chips so HR can see and correct them.
- Results ranked by hybrid score; each with a short reason.

**E5. Contact candidate**
WhatsApp click-to-chat link (`https://wa.me/<number>`) and email. No in-app chat in MVP.

### 4.3 Admin / operator

**A1. Employer verification** — queue of new employers; verify with a note; unverify suspends their jobs.
**A2. Job moderation** — queue of jobs from unverified employers and jobs flagged by AI screening or user reports; approve, edit, reject with reason.
**A3. WhatsApp ingestion** — admin pastes one or many job posts copied from groups; AI splits, structures, de-duplicates against the last 30 days of jobs (title + employer + city similarity > 0.85 flags a duplicate), and assigns to an employer (existing or "unattributed").
**A4. Share-post generator** — for any live job, produce a WhatsApp-ready text (Arabic and English versions, under 400 characters) with a tracked link `/{locale}/jobs/{slug}?src={group_tag}`. Admin manages the list of group tags (one per WhatsApp group).
**A5. Dashboard** — counts by day/week: new seekers, confirmed profiles, live jobs, applications, qualified applications (Shortlisted or beyond), active employers, applicants by `src`. Simple charts; no external BI tool.
**A6. Reports and data requests** — list of user reports (fake job, abuse) and deletion/export requests with status.

### 4.4 Public pages

**P1. Job pages** — server-rendered, indexable, `JobPosting` JSON-LD (title, description, datePosted, validThrough, employmentType, hiringOrganization, jobLocation, baseSalary when present). Canonical URL per locale with `hreflang`.
**P2. Job listing pages** — by country, city, category; indexable; paginated.
**P3. Static pages** — home, for employers, privacy policy, terms, contact. Legal text is provided by the human (placeholder files in `content/legal/` until then).
**P4. Performance** — Lighthouse mobile ≥ 90 performance and ≥ 95 accessibility on job pages.

### 4.5 Not in scope (do not build)

Payments, native apps, in-app chat, video interviews, assessments, ATS integrations, company profile pages, salary insights, markets beyond JO/AE, AI auto-rejection.

---

## 5. Data model

All tables in `public` unless noted, `id uuid primary key default gen_random_uuid()`, `created_at timestamptz default now()`, `updated_at` via trigger. RLS enabled on every table; default deny.

| Table | Columns (main) |
| --- | --- |
| `profiles_users` | `user_id` (fk auth.users, unique), `role` enum(seeker, employer_member, admin), `locale`, `full_name`, `phone`, `email`, `status` enum(active, suspended, deleted) |
| `candidate_profiles` | `user_id` (unique), `headline`, `summary`, `current_title`, `years_experience numeric`, `country` (JO/AE), `city`, `open_to_countries text[]`, `job_types text[]`, `salary_min int`, `salary_currency`, `notice_period_days int`, `work_authorisation text`, `needs_sponsorship bool`, `languages text[]`, `visibility` enum(searchable, applications_only, hidden), `confirmed_at`, `embedding vector(1024)`, `search_tsv tsvector` |
| `experiences` | `profile_id`, `title`, `company`, `location`, `start_date`, `end_date`, `is_current`, `description` |
| `educations` | `profile_id`, `degree`, `field`, `institution`, `start_year`, `end_year` |
| `profile_skills` | `profile_id`, `skill` (normalised lowercase), `level` enum(basic, good, expert) nullable |
| `cv_files` | `profile_id`, `storage_path`, `mime_type`, `size_bytes`, `parse_status` enum(queued, parsing, parsed, failed), `parsed_json jsonb`, `parse_error` |
| `employers` | `name`, `country`, `industry`, `website`, `verified bool`, `verified_by`, `verified_at`, `plan` text default 'pilot' |
| `employer_members` | `employer_id`, `user_id`, `role` enum(owner, member) |
| `jobs` | `employer_id` nullable (unattributed ingest), `slug` unique, `title`, `description`, `country`, `city`, `category`, `job_type`, `experience_level` enum(entry, mid, senior, manager), `salary_min`, `salary_max`, `salary_currency`, `requirements text[]`, `status` enum(draft, pending, live, closed, expired, rejected), `source` enum(direct, whatsapp_ingest, admin), `source_text text`, `expires_at`, `embedding vector(1024)`, `search_tsv tsvector` |
| `applications` | `job_id`, `profile_id`, unique(job_id, profile_id), `stage` enum(new, viewed, shortlisted, interview, rejected, hired), `match_score int`, `match_reason text`, `note text` |
| `alerts` | `user_id`, `channel` enum(email, whatsapp), `frequency` enum(daily, weekly), `filters jsonb`, `active bool`, `last_sent_at` |
| `consents` | `user_id`, `purpose` text, `terms_version` text, `granted_at`, `withdrawn_at` |
| `profile_views` | `employer_member_id`, `profile_id`, `job_id` nullable, `action` enum(view, download, contact), `at` |
| `group_tags` | `tag` unique, `label`, `active` |
| `events` | `type`, `user_id` nullable, `job_id` nullable, `src` nullable, `meta jsonb`, `at` |
| `reports` | `reporter_id`, `job_id` nullable, `reason`, `status` |
| `data_requests` | `user_id`, `type` enum(export, delete), `status`, `completed_at` |
| `audit_log` (schema `private`) | `actor_id`, `action`, `target_table`, `target_id`, `at`, `meta jsonb` — no personal data in `meta` |

Indexes: GIN on `search_tsv`, `pg_trgm` on `jobs.title`, HNSW on both `embedding` columns, btree on foreign keys and `jobs(status, country, city, created_at)`.

### 5.1 RLS rules (must each have a passing SQL test)

1. A seeker can select/update only their own `profiles_users`, `candidate_profiles`, child tables, `cv_files`, `alerts`, `consents`, `data_requests`, `applications`.
2. An employer member can select a `candidate_profiles` row only if their employer is verified AND either:
   - the profile is `searchable` and `confirmed_at is not null`, OR
   - the profile applied to one of their employer's jobs and visibility is not `hidden`.
   A profile set to `applications_only` stays visible to employers it applied to, and disappears from database search. A profile set to `hidden` is visible to no employer.
3. An employer member can select/update `applications` only for their employer's jobs; seekers can read only their own and only the seeker-visible stage mapping.
4. `jobs` with `status = 'live'` are publicly readable (anon). Other statuses: only that employer's members and admins.
5. `cv_files` storage objects: readable by the owner; by an employer member only through a server route that checks rule 2 and writes a `profile_views` row, returning a signed URL valid for 60 seconds.
6. `profile_views`, `audit_log`, `events`: insert via server only; employers cannot read others' rows; seekers can read rows about their own profile (to show "who viewed my profile" later — read access only, no UI in MVP).
7. Admin role bypasses via explicit policies, never via the service key in client code. The service role key is used only in server code and Edge Functions.

---

## 6. AI specifications

All AI calls go through `lib/ai/` with: a typed function per task, a versioned prompt file in `lib/ai/prompts/`, Zod validation of the output, one retry on validation failure, logging of latency/tokens/cost (no personal data in logs), and a provider interface so models can be swapped (D4, D5).

### 6.1 CV parsing → `ParsedCV`

```ts
ParsedCV = {
  full_name?: string
  headline?: string               // max 120 chars, generated if absent
  summary?: string                // max 600 chars
  current_title?: string
  years_experience?: number       // computed from experiences if not stated
  location?: { country?: 'JO'|'AE'|string, city?: string }
  languages?: string[]
  skills: string[]                // normalised, max 30
  experiences: { title: string, company?: string, location?: string,
                 start?: string /* YYYY-MM */, end?: string|null, description?: string }[]
  education: { degree?: string, field?: string, institution?: string, start_year?: number, end_year?: number }[]
  certifications?: string[]
  contact?: { email?: string, phone?: string }   // used to prefill, never shown to employers without consent
  detected_language: 'ar'|'en'|'mixed'
  confidence: number              // 0–1 overall
}
```
Images and scanned PDFs: use the model's vision input. Never invent employers, dates or degrees; omit unknown fields.
Eval: `tests/ai/fixtures/cvs/` with ≥ 20 synthetic CVs (Arabic, English, mixed, scanned photo) and expected JSON. Target: ≥ 90% field-level accuracy on `current_title`, `years_experience` (±1), `skills` (F1 ≥ 0.8), `experiences` count.

### 6.2 Job structuring → `StructuredJob`

Fields mirror the `jobs` table plus `is_job_post: boolean` and `scam_signals: string[]`. One paste may contain several jobs (A3) → return an array.
Scam signals to flag: asks candidates for any fee or payment, asks for passport/ID copies before interview, personal-only contact with no company, unrealistic salary for the role, links to non-company file-sharing sites. Flagged jobs always go to moderation.
Eval: ≥ 20 synthetic WhatsApp-style posts, including multi-job pastes and 5 scam-like posts. Target: 100% of scam fixtures flagged; ≥ 90% field accuracy.

### 6.3 Matching

`match_score = round(100 * (0.45 * semantic + 0.25 * skills_overlap + 0.15 * experience_fit + 0.15 * location_fit))`, each component in [0,1]:
- `semantic`: cosine similarity of profile and job embeddings, rescaled from the observed range on the seed data.
- `skills_overlap`: share of job requirements matched by profile skills (fuzzy, synonyms via a small curated map).
- `experience_fit`: 1 inside the level's range, decaying linearly to 0 at ±4 years.
- `location_fit`: 1 same city, 0.7 same country, 0.4 open to that country, 0 otherwise.
Hard filters are applied before scoring, never inside the score.
**Excluded inputs (never sent to the scoring or reason prompts):** name, photo, gender, age/date of birth, marital status, religion, nationality. Work authorisation is a filter HR sets explicitly, never a score input.
`match_reason`: one sentence, max 140 chars, generated by the LLM from the component scores and the overlapping skills only. Computed asynchronously on apply and cached; recomputed when the job or profile changes.

### 6.4 Plain-language search → filters + query

Input: HR's sentence (Arabic or English). Output: `{ filters: {...}, semantic_query: string, must_have_skills: string[] }`, validated against the filter schema. Show interpreted filters as chips. Unknown filters are dropped, not guessed.

### 6.5 Recommendations and digests

Seeker feed "Best match" = same scoring, top 200 live jobs pre-filtered by country and job type, cached per user for 1 hour.

---

## 7. WhatsApp and notifications

- Everything goes through `lib/notify/` with channel adapters: `email`, `sms`, `whatsapp`. A global kill switch env var per channel.
- WhatsApp: Meta Cloud API, template messages only for outbound. Templates (to be submitted by the human): `application_update` (utility), `job_digest` (marketing), `login_code` (authentication, optional later).
- Daily digest max 1 message per user per day; monthly send cap configurable (`WHATSAPP_MONTHLY_CAP`), stop and alert admin when reached.
- Opt-in is recorded in `consents` with purpose `whatsapp_alerts`. STOP / "إيقاف" replies opt the user out.
- Until gate G4 (section 11), WhatsApp runs only against test numbers.

---

## 8. Non-functional requirements

- **Security:** OWASP top 10 basics; rate limits on auth, apply, search, AI endpoints; file type sniffing on upload; no secrets in client bundles; dependency audit in CI; CSP headers.
- **Privacy:** data minimisation; no personal data in logs, analytics events or AI-provider logs beyond the request itself; retention job anonymises seekers inactive 18 months after two reminders.
- **Accessibility:** WCAG 2.2 AA; full keyboard use; screen-reader labels in both languages.
- **Performance:** server responses p95 < 800 ms on seeded data (10k jobs, 30k profiles); images optimised; mobile-first.
- **Reliability:** background jobs idempotent with retries; daily database backups (Supabase); error monitoring.
- **Quality:** TypeScript strict, ESLint clean, no `any` without a comment, tests in CI must pass before merge.

---

## 9. Milestones

Each milestone ends with: all tests green in CI, a preview deployment, a short demo script, and an entry in `docs/PROGRESS.md` (what was built, how to try it, known gaps, decisions made). Then STOP for human review.

| # | Milestone | Done when |
| --- | --- | --- |
| M0 | Foundations | Repo, CI (lint, typecheck, unit, SQL, E2E smoke), Supabase local, i18n with RTL working, design tokens, seed script generating synthetic data (10k jobs, 30k profiles, 50 employers), `.env.example`, `README` with setup steps |
| M1 | Auth, roles, consent | S1, E1 (invite flow), admin seed; RLS rules 1, 3, 4, 7 with tests |
| M2 | Seeker profile | S2, S3, S4, S9; CV parse eval passing; storage rule 5 |
| M3 | Jobs | E2, A2, P1, P2, S5 (keyword + filters); job structuring eval passing; JSON-LD validates |
| M4 | Apply and inbox | S6, S7, E3, matching (6.3) with unit tests for each component and the excluded-inputs rule |
| M5 | CV database | E4, E5, 6.4, RLS rule 2, 5, 6 with tests; `profile_views` written on every access path |
| M6 | Operator tools | A1, A3, A4, A5, A6 |
| M7 | Notifications | S8 email digests; WhatsApp adapter in sandbox; caps and opt-out working |
| M8 | Hardening | Security/privacy review findings fixed; Lighthouse targets; accessibility audit; legal pages wired; production checklist in `docs/LAUNCH_CHECKLIST.md` |
| M9 | Beta readiness | Analytics events for the metrics in the spec doc; feedback widget; admin runbook in `docs/RUNBOOK.md` |

---

## 10. Repository layout (target)

```
app/[locale]/(public)/...      public pages, job pages
app/[locale]/(seeker)/...      seeker app
app/[locale]/(employer)/...    employer dashboard
app/[locale]/(admin)/...       operator tools
app/api/...                    server routes (signed URLs, webhooks)
components/                    shared UI
lib/ai/                        providers, prompts, tasks, evals
lib/notify/                    email, sms, whatsapp adapters
lib/db/                        typed Supabase clients, queries
messages/ar.json, en.json      UI strings
supabase/migrations/           SQL migrations
supabase/tests/                RLS and SQL tests
tests/e2e/                     Playwright
tests/ai/fixtures/             synthetic CVs and job posts
docs/                          this brief, DECISIONS, PROGRESS, RUNBOOK, LAUNCH_CHECKLIST
content/legal/                 privacy policy, terms (provided by human)
```

---

## 11. Human gates (the agent must stop and ask)

| Gate | When |
| --- | --- |
| G1 | End of every milestone (review the demo and PROGRESS entry) |
| G2 | Before adding any paid service or dependency with a cost |
| G3 | Before any migration, deploy or data change on a production project |
| G4 | Before sending any SMS or WhatsApp message to a non-test number |
| G5 | Before importing or processing any real personal data (real CVs, real phone numbers) |
| G6 | Before changing anything in section 5.1 (RLS rules) or 6.3 excluded inputs |
| G7 | Before deleting data that is not synthetic |

---

## 12. Tasks only the human can do

- Fill in section 1 decisions.
- Create and own accounts: GitHub repo, Supabase org, Vercel team, AI provider, email provider, SMS provider, domain. Share keys via environment variables only.
- Meta Business verification and WhatsApp Business API setup; submit message templates.
- Legal texts: privacy policy, terms, employer agreement (reviewed by a lawyer in Jordan/UAE), consent wording in Arabic and English.
- Provide brand assets (or approve the agent's proposal).
- Recruit founding employers and 10–20 real-world sample job posts (with permission).
