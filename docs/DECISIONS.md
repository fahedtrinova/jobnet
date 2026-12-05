# Decisions log

Newest first. Record every choice made where the brief was silent or ambiguous.

Template:

## <date> — <short title>
- **Decision:** 
- **Why:** 
- **Alternatives considered:** 
- **How to reverse:** 
- **Milestone:** M<n>

## 2026-12-04 — Root URL follows the browser's language, Arabic fallback
- **Decision:** `/` redirects by Accept-Language (next-intl locale detection): Arabic browsers and any unsupported language go to `/ar`, English to `/en`. Every route carries its locale prefix.
- **Why:** D2 makes Arabic the default; English-only browsers in the UAE would otherwise land on a page they may not read.
- **Alternatives considered:** Always redirect to `/ar` (`localeDetection: false`).
- **How to reverse:** Set `localeDetection: false` in `i18n/routing.ts`; update the smoke test.
- **Milestone:** M0

## 2026-12-04 — Generated DB types, checked for drift in CI
- **Decision:** `pnpm db:types` writes `lib/db/database.types.ts` from the local database (`--local`, or `DB_URL` for a plain Postgres) and formats it with Prettier (added as a dev dependency for that file only). CI regenerates it and fails if it differs.
- **Why:** Typed clients are only as good as the types; drift is caught at the commit that causes it.
- **Alternatives considered:** Hand-written types; generating from the hosted project.
- **How to reverse:** Drop the drift step from `.github/workflows/ci.yml`.
- **Milestone:** M0

## 2026-12-04 — Plain Postgres stand-in for database tests where Docker is missing
- **Decision:** `scripts/db/test-local.sh` builds a scratch database on Postgres 17 + pgvector + pgTAP with a local-only shim (`scripts/db/local-shim.sql`: Supabase roles, minimal `auth` schema and `auth.uid()`), then runs the pgTAP files. CI uses the real stack (`supabase start`, `supabase test db`).
- **Why:** The build server has no Docker. The shim is never applied to a Supabase database.
- **Alternatives considered:** Waiting for the hosted dev project; testing against it.
- **How to reverse:** Delete `scripts/db/test-local.sh`, `scripts/db/local-shim.sql` and the `test:db:local` script.
- **Milestone:** M0

## 2026-12-04 — M0 RLS: on everywhere, no policies (default deny)
- **Decision:** All 17 public tables and `private.audit_log` have RLS enabled and no policies, so `anon` and `authenticated` can't read or write anything. `supabase/tests/002_default_deny` proves it per table. Policies arrive with the features that need them (M1+), each with tests.
- **Why:** Brief rule: a table without policies and tests is not done; default deny is the safe base until each access path exists.
- **Alternatives considered:** Writing every policy up front, before the flows that use them.
- **How to reverse:** Add policies per table in later migrations.
- **Milestone:** M0

## 2026-12-04 — Schema choices where the brief was silent
- **Decision:** `job_type` enum (`full_time`, `part_time`, `contract`, `internship`) shared by `jobs` and `candidate_profiles.job_types[]`. Cities stored as English names (labels translated in the UI). `jobs.employer_id` has no cascade: an employer can't be deleted while it has jobs. `data_requests`, `events` and `reports` keep their rows with `user_id` set null when a user is deleted. `private.audit_log` has no foreign keys, so audit rows outlive what they describe. Candidate `search_tsv` covers the profile's own columns; skills are joined in at M5.
- **Why:** Simplest shapes that meet the acceptance criteria and S9's deletion rules (anonymise, keep audit without personal data).
- **Alternatives considered:** Free-text job types; Arabic city names as keys; cascading employer deletes.
- **How to reverse:** New migration per change.
- **Milestone:** M0

## 2026-12-04 — Profile visibility defaults to searchable
- **Decision:** `candidate_profiles.visibility` defaults to `searchable` (brief S9: "default after confirm"). Employer search (M5) must also require `confirmed_at is not null`, so an unconfirmed profile is never found.
- **Why:** Matches the brief; the confirm requirement belongs in the search query and its RLS policy.
- **Alternatives considered:** Default `hidden` and flip on confirm.
- **How to reverse:** Change the column default in a migration; flagged for the M5 search policy and tests.
- **Milestone:** M0

## 2026-12-04 — Supabase new API key names
- **Decision:** Use `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` and `SUPABASE_SECRET_KEY` (Supabase's current publishable/secret keys) instead of the legacy `anon`/`service_role` JWTs. The secret key is read only through `lib/env/server.ts`, which is `server-only`.
- **Why:** Current Supabase default; the secret key can be rotated without touching the JWT secret.
- **Alternatives considered:** Legacy anon/service_role keys.
- **How to reverse:** Rename the two variables in `lib/env/*`, `.env.example` and the clients.
- **Milestone:** M0

## 2026-12-04 — Offline fake embeddings provider (D5)
- **Decision:** `lib/ai/embeddings.ts` defines the provider interface (1024 dims, unit length) with one implementation, `fake`: deterministic feature hashing over Arabic-normalised tokens. `EMBEDDINGS_PROVIDER=fake` is the only accepted value for now.
- **Why:** D5 needs a provider behind an interface; no paid service before gate G2, and tests must run offline.
- **Alternatives considered:** Picking a hosted multilingual model now.
- **How to reverse:** Add a real provider to the interface and the env enum after G2.
- **Milestone:** M0

## 2026-12-04 — CSP keeps 'unsafe-inline' scripts until M8
- **Decision:** Baseline CSP in `next.config.ts` allows `'unsafe-inline'` scripts (and `'unsafe-eval'` in dev only) for Next's inline bootstrap. A nonce-based policy comes with the M8 hardening work.
- **Why:** Nonces force every page to render dynamically; not worth it before there's user content to protect.
- **Alternatives considered:** Nonce CSP from day one.
- **How to reverse:** Generate a nonce in `proxy.ts` and drop `'unsafe-inline'`.
- **Milestone:** M0

## 2026-12-04 — Session refresh deferred to M1; home CTAs are placeholders
- **Decision:** `proxy.ts` only does locale routing. Supabase session refresh joins it in M1 with auth. The home page's two calls to action link to `/` until the seeker and employer flows exist.
- **Why:** No auth or flows in M0.
- **Alternatives considered:** —
- **How to reverse:** Done by M1 as planned.
- **Milestone:** M0

## 2026-12-04 — Commits go straight to main during M0
- **Decision:** Commit and push to `main` as work lands, rather than a branch and PR per milestone.
- **Why:** Lead's instruction for this team, so CI runs on every step and the lead can follow along.
- **Alternatives considered:** Kit default: `m<n>-<name>` branch, PR at the end.
- **How to reverse:** Return to branch-per-milestone from M1 if the lead asks.
- **Milestone:** M0

## 2026-12-04 — OTP rate-limit keys are an HMAC of the phone number
- **Decision:** `lib/auth/rate-limit.ts` stores HMAC-SHA256(E.164 phone, `SUPABASE_SECRET_KEY`) in `private.auth_rate_limit_hits`, never the number or a plain hash. Hits older than a day are deleted on each call.
- **Why:** A plain sha256 of a phone number is reversible by hashing every number in a country's range; a keyed hash is not without the server secret.
- **Alternatives considered:** Plain sha256 (as first planned); a separate pepper secret.
- **How to reverse:** Change `rateLimitKey`; rotating the secret key resets every count, which is harmless.
- **Milestone:** M1

## 2026-12-04 — Per-number OTP limits live in server actions (known gap)
- **Decision:** The 5-per-hour limits on code sends and checks are enforced in our server actions through `public.auth_rate_limit_hit` (service_role only). A caller using the Supabase Auth API directly is not counted by them.
- **Why:** Supabase Auth has no per-number limit hook. Until G4 the Send-SMS hook refuses every real send, so only test numbers work and the gap cannot cost money or reach real phones; Supabase's own project-wide SMS and verify rate limits still apply.
- **Alternatives considered:** Counting inside the Send-SMS hook now (it sees sends but not code checks).
- **How to reverse:** When a real provider is wired (G2/G4), move the send count into the hook.
- **Milestone:** M1

## 2026-12-04 — Seekers read applications through a function
- **Decision:** Seekers get no direct `select` on `applications`. They read their own through `public.my_applications()` (security definer), which maps employer stages to the seeker view: new→applied, viewed, shortlisted/interview→shortlisted, rejected→closed, hired.
- **Why:** Brief rule 1 lets seekers read their applications; rule 3 says they see only the mapped stage. RLS filters rows, not column values, so a direct select would leak `interview`/`rejected`.
- **Alternatives considered:** A view with security invoker plus column grants.
- **How to reverse:** Add a seeker select policy and drop the function.
- **Milestone:** M1

## 2026-12-04 — pgTAP helpers in a `tests` schema installed by test 000
- **Decision:** `supabase/tests/000_helpers.test.sql` runs first and commits a `tests` schema (`tests.id`, `login`, `login_anon`, `logout`, `affected`, `fixture`). Every RLS test calls `tests.fixture()` inside its own rolled-back transaction. The schema is never in a migration, so it exists only in test databases.
- **Why:** One fixture for all role tests keeps them short and consistent.
- **Alternatives considered:** The basejump test-helpers extension (an extra dependency for little gain).
- **How to reverse:** Inline the helpers into each test file.
- **Milestone:** M1

## 2026-12-05 — Admins on hosted projects come only from the bootstrap script (review N3)
- **Decision:** `pnpm admin:bootstrap <email> "<name>"` (secret key, `lib/admin/bootstrap.ts`) is the only way an admin is created outside the app; it creates a new confirmed, passwordless email account and refuses any address that already has an account. Staging and production never get `seed.sql` (launch checklist). On hosted **dev**, the seeded `admin-01@example.test` is kept as a known dev account (it is `verified_by` on 40 seed employers and lets E2E and demos use the seed as-is).
- **Why:** Signing in to `admin-01` needs an email link: `.test` mail can't be delivered and the account has no password, so only someone holding `SUPABASE_SECRET_KEY` (`pnpm auth:link`) can get one, and that person already has full access. The takeover risk N3 describes only exists where the seed is loaded on a reachable project with a weaker sign-in, which the rules above exclude.
- **Alternatives considered:** Deleting `admin-01` from hosted dev (breaks `verified_by` history and every seed-based demo); demoting it and bootstrapping a dev admin (same effect, one more account to track).
- **How to reverse:** On hosted dev, `update public.profiles_users set status = 'suspended' where email = 'admin-01@example.test'`.
- **Milestone:** M1

## 2026-12-05 — No passwords: the database blanks them (review B1)
- **Decision:** A `before insert or update of encrypted_password` trigger on `auth.users` (`private.refuse_password`) sets `encrypted_password` to `''` on every write, so no account ever holds a usable password. The first version (migration `20261205100000_no_passwords`) raised instead, but Auth stores a random hash itself when it creates users by admin createUser, phone code and email link, so every sign-up failed in CI; migration `20261205120000_blank_passwords` changed it to blank. Email and SMS `enable_confirmations` are on, locally and on hosted, so a password sign-up leaves only an unconfirmed account that needs the phone code or email link. A CI E2E (`tests/e2e/no-passwords.spec.ts`) checks that a password never signs in, even after the account is confirmed.
- **Why:** Seekers sign in with phone codes, staff with email links, admins are created passwordless. The Auth signup endpoint still accepted a password with auto-confirm, which let anyone create a confirmed account for any phone number without a code, or pre-register a real person's number and later read their profile. Turning confirmations on alone leaves the pre-registration path open.
- **Alternatives considered:** The `before_user_created` auth hook plus the password-verification hook (two hooks to keep in sync, and the update-user path stays open); turning confirmations on only.
- **How to reverse:** Drop the trigger in a new migration if a password sign-in is ever wanted (existing accounts then have no password and must set one); then enable leaked password protection (launch checklist).
- **Milestone:** M1

## 2026-12-05 — Per-IP sign-in limits, generous for shared mobile IPs (review S1)
- **Decision:** Besides the per-number and per-address limits, the sign-in server actions count attempts per client IP first: 30 code sends, 60 code checks and 20 email-link requests per IP per hour (`OTP_LIMITS` in `lib/auth/rate-limit.ts`, kinds `otp_send_ip`, `otp_verify_ip`, `email_link_ip`). The IP comes from `x-real-ip`, else the first `x-forwarded-for` entry (`lib/auth/client-ip.ts`); IPv6 is counted per /64, IPv4-mapped IPv6 as IPv4, and requests without a usable header share one `unknown` bucket. Keys are the same HMAC as for numbers, so no IP is stored.
- **Why:** Per-number limits alone let one machine cycle through many numbers (SMS cost, code guessing across accounts). Jordanian mobile networks put many people behind one address (CGNAT), so the per-IP numbers are several times one person's need rather than tight.
- **Trust:** On Vercel the platform sets both headers. Behind any other proxy, that proxy must overwrite them, or a client can choose its own bucket. Supabase's own per-IP Auth limits (raised on hosted in M1 task 12 so they don't trip first under CGNAT) still apply to direct Auth API calls.
- **Alternatives considered:** Per-IP only (one CGNAT address would lock out a town); a CAPTCHA (deferred until abuse is seen).
- **How to reverse:** Remove the `*_ip` checks from `phoneSignInStep` and `emailSignInStep`, or change the numbers in `OTP_LIMITS`.
- **Milestone:** M1
