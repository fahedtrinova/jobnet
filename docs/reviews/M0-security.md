# M0 security and privacy review

Reviewer: security-privacy-reviewer (independent, read-only on app code)
Scope: milestone M0 (Foundations), repo `jobnet` at `main` 61aae44, plus a read-only look at the hosted `jobnet-dev` project.
Date: 2026-12-04

## What was checked and how

| Check | Result |
| --- | --- |
| RLS enabled on every table (public + private) | Yes. Migration loop in `20261204074105_tables.sql`; `001_schema` asserts it dynamically; hosted: 0 tables without RLS, 0 policies (default deny). |
| Default deny for `anon` / `authenticated` | Yes. `002_default_deny` reads all 17 public tables as anon and as a signed-in seeker: no rows. Inserts denied (incl. self-promotion to admin). `private.audit_log` not readable. |
| SQL tests | Ran locally with `--seed`: 001 31/31 ok, 002 40/40 ok. Seed: 30,000 profiles loaded. |
| Unit tests | `vitest run`: 9/9 pass (env never prints values; embeddings). |
| Secret key only server-side | Yes. `lib/env/server.ts` and `lib/db/admin.ts` import `server-only`; `createAdminClient` is referenced nowhere outside `lib/db/admin.ts`; the two client components don't import server modules; `lib/env/public.ts` holds only `NEXT_PUBLIC_*`. |
| Secrets in git history | None found: no `sb_secret_`, `sb_publishable_` values, JWTs, `sk-ant-`, or project URLs in any commit; only `.env.example` (blank values) was ever committed; `.env*` git-ignored. `.env.local` holds public values only (URL, publishable key, site URL), mode 660. |
| Personal data in git history | None found: seed is synthetic (`@example.test`, no phone numbers, no passwords); test fixtures use `.test` emails; commit authors are role addresses. |
| Excluded matching inputs (6.3) | Schema has no gender, DOB/age, marital status, religion, nationality or photo columns. `full_name` lives only in `profiles_users`, separate from `candidate_profiles`. The embeddings module takes plain text and has no profile coupling yet. Matching itself: not in scope yet (M4). |
| Dependency audit | `pnpm audit` and `pnpm audit --prod`: no known vulnerabilities. |
| Security headers / CSP | CSP with `default-src 'self'`, `frame-ancestors 'none'`, `object-src 'none'`, `base-uri`/`form-action 'self'`; nosniff, DENY framing, Referrer-Policy, Permissions-Policy, HSTS, `poweredByHeader: false`. |
| CI | `permissions: contents: read`; no secrets used; DB job runs migrations + seed + SQL tests on the real Supabase stack. |
| Hosted dev | Storage buckets: 0. No functions in `public`; private helpers are not SECURITY DEFINER. |

Not in scope yet (later milestones, not blockers): auth and rate limits (M1), consent before storing profile data, visibility, export/deletion (M1+), CV bucket, signed URLs and `profile_views` on every access path (M2/M5), AI inputs and AI logging (M2/M4), notification kill switches in use and opt-out (M6+; the env defaults are already off), RLS rules 1–7 and their per-rule tests (M1, M5).

## Blockers

None.

## Should fix

### S1. API roles hold TRUNCATE, TRIGGER and REFERENCES on every public table
- File: `supabase/migrations/20261204074105_tables.sql` (end of file, after the RLS loop); confirmed on hosted `jobnet-dev`: `anon` has `DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE` on `public`.
- Problem: these come from Supabase's default grants. `TRUNCATE` is not subject to RLS, so default deny depends entirely on no code path ever letting `anon`/`authenticated` run arbitrary SQL (e.g. a future `security invoker` RPC that builds dynamic SQL, or a misconfigured pooler role). The API never needs these three privileges.
- Fix: add a migration (M1 at the latest, before any policies land):
  ```sql
  revoke truncate, trigger, references on all tables in schema public from anon, authenticated;
  alter default privileges for role postgres in schema public
    revoke truncate, trigger, references on tables from anon, authenticated;
  ```
  and a pgTAP assertion in `002_default_deny` (e.g. `table_privs_are` or a query on `information_schema.role_table_grants`) that `anon`/`authenticated` hold none of them.

## Notes

### N1. Column privileges needed before rule 1 policies (M1)
- File: `supabase/migrations/20261204074105_tables.sql:7-18` (`profiles_users.role`, `status`), and `candidate_profiles.confirmed_at`, `applications.stage/match_score/match_reason`.
- Problem: `authenticated` has table-wide UPDATE. Once rule 1 lets a seeker update their own `profiles_users`, a row-level policy alone would let them set `role = 'admin'` or `status = 'active'` after suspension; on `applications` a seeker could set their own `stage`/`match_score`.
- Fix (M1): revoke table UPDATE/INSERT from `authenticated` and grant column-level UPDATE only on user-editable columns (or add `with check` comparing to the old row via a trigger). Add pgTAP tests: seeker cannot change `role`, `status`, `stage`, `match_score`.

### N2. Default-deny tests cover SELECT and INSERT, not UPDATE/DELETE
- File: `supabase/tests/002_default_deny.test.sql:44-70`.
- Problem: with no policies, UPDATE/DELETE silently affect 0 rows; nothing asserts that. When M1 adds policies, an over-broad `for all` policy would not be caught.
- Fix (M1, when replacing these with per-rule tests): for each role, run `update … returning` / `delete … returning` on another user's rows and assert empty, then assert the row is unchanged as the owner.

### N3. Hosted dev holds the full synthetic seed, including a confirmed admin account
- Where: hosted `jobnet-dev` has 30,102 `auth.users` (seed) with `email_confirmed_at` set; `admin-01@example.test` has `profiles_users.role = 'admin'`.
- Problem: harmless today (no passwords, `.test` mail is undeliverable, no policies). Once M1 keys admin policies on `profiles_users.role`, any way to take over a seeded account on an internet-reachable project becomes an admin takeover.
- Fix: never load `supabase/seed.sql` on staging/production (add it to `docs/LAUNCH_CHECKLIST.md`); before M1 ships admin policies, consider deleting the seeded admin from hosted dev or creating admins only through an explicit server-side script.

### N4. Local auth config defaults to revisit in M1
- File: `supabase/config.jsonc:206` (`enable_signup: true`), `:212` (`minimum_password_length: 6`), `:261`/`:308` (`enable_confirmations: false`), `:272` (`otp_expiry: 3600`), `:239` (`sign_in_sign_ups: 30`).
- Problem: CLI defaults, not tuned for phone-OTP sign-in. Only local today.
- Fix (M1): disable email/password sign-in if phone OTP is the only method, set `otp_expiry` to 300–600 s, set SMS `max_frequency` and auth rate limits to the brief's values, and mirror these on the hosted project.

### N5. CSP allows inline scripts until M8
- File: `next.config.ts:9`; decision logged in `docs/DECISIONS.md:70`.
- Problem: `'unsafe-inline'` in `script-src` removes most of CSP's XSS protection. Acceptable while no user content is rendered.
- Fix: as planned, nonce-based CSP via `proxy.ts` in M8; must land before the public launch, and before if user-generated HTML/markdown rendering appears earlier.

### N6. HSTS `preload` is a one-way commitment
- File: `next.config.ts:27`.
- Problem: harmless until the domain is submitted to the preload list, after which all subdomains must be HTTPS for years.
- Fix: keep, but confirm at launch that every subdomain serves HTTPS before submitting to hstspreload.org.

### N7. GitHub Actions pinned to major tags
- File: `.github/workflows/ci.yml:20-22` (and every `uses:`).
- Problem: a compromised or moved tag would run in CI. Impact is low today (read-only token, no secrets in CI).
- Fix: pin each action to a full commit SHA (with the tag in a comment) and let Dependabot update them; do this before any deploy secrets are added to CI.

### N8. Search vectors will hold profile text
- File: `supabase/migrations/20261204074105_tables.sql:40-46`.
- Problem: `candidate_profiles.search_tsv` and `embedding` hold derived personal data. They inherit the row's RLS, which is right, but they must be removed or recomputed with the row on deletion/visibility changes, and never returned to employers raw.
- Fix (M5): select explicit columns in employer-facing queries/views (exclude `embedding`, `search_tsv`); cover in the deletion/export tests.

SIGN-OFF: yes
