# M1 security and privacy review

Status: DRAFT, local parts only (hosted jobnet-dev not yet migrated; hosted auth config pending secrets)

Reviewer: security-privacy-reviewer (independent, read-only on app code)
Scope: milestone M1 (Auth, roles, consent), repo `jobnet` at `main` c9323c0 (diff from M0 61aae44). Hosted `jobnet-dev` was not touched.
Date: 2026-12-05

## What was checked and how

| Check | Result |
| --- | --- |
| SQL tests (local Postgres 17 + pgTAP, auth shim) | `pnpm test:db:local`: 14 files, 327 assertions, 0 failures (000 1, 001 31, 003 10, 004 16, 005 33, 006 95, 007 26, 008 11, 009 38, 010 9, 011 24, 012 7, 013 7, 014 19). CI on the real Supabase stack remains the source of truth. |
| Unit tests, lint, typecheck | `pnpm test`: 8 files, 105/105 pass. `pnpm lint`: clean. `pnpm typecheck`: clean. |
| Dependency audit | `pnpm audit --prod` and `pnpm audit`: no known vulnerabilities. |
| RLS rules 1, 3, 4, 7 vs brief 5.1 | Policies in `20261204130300_policies.sql` match the rules. Seekers read applications only through `my_applications()` with the stage mapping (rule 3). Employers see only their own employer's jobs and applications; other employers' drafts invisible. Admins via explicit `admin_all` policies keyed on an active admin. Rule 2/5/6 not in scope (M5). |
| Leak attempts (manual, as each fixture role) | Employer member: other employer's draft job 0 rows; moving an application to another job refused by `guard_columns`; no read of `profiles_users`/`candidate_profiles` of others. Seeker: other seekers' rows 0. Found: consent rows can be forged or backdated (S2), employer members can create a searchable candidate profile (N5). |
| Column guards (M0 N1) | `guard_columns` triggers: `profiles_users` role/status/email/phone admin-only, `applications` employer may change only `stage`, `consents` only `withdrawn_at`. Tested in `005`. **Closed.** |
| Privilege hardening (M0 S1) | No TRUNCATE/TRIGGER/REFERENCES for anon/authenticated on any table, new tables included; function EXECUTE checked against an allowlist in `003`. **Closed locally**; hosted pending. |
| UPDATE/DELETE deny tests (M0 N2) | `006`–`009` assert 0 rows for update/delete on own and others' rows per role. **Closed.** |
| Seeded admin on hosted (M0 N3) | Decision logged (DECISIONS 2026-12-05): admins on hosted only via `admin:bootstrap`; seed never on staging/prod (LAUNCH_CHECKLIST). `admin-01@example.test` has no password and an undeliverable address. Accepted. **Closed**, provided B1 is fixed (otherwise password sign-up is the weak sign-in the decision rules out). |
| Auth config (M0 N4) | OTP expiry 600 s (SMS and email), test OTP numbers, Send-SMS hook refusing all real sends. Not done: password sign-up still open on both providers with confirmations off (B1); default per-IP rate limits; hosted not yet configured. **Open** (B1, S1). |
| Service role key | `createAdminClient` used only in `"use server"` actions and `server-only` modules (`lib/auth/rate-limit.ts`, `lib/employer/invite-server.ts`, sign-in/email and admin/employers actions), each after its own authorisation check (admin check, active member, or pre-auth rate limit). No client component imports server modules. CI masks the local stack's secret key. |
| Secrets and personal data in git (M1 commits) | No `sb_secret_`/`sb_publishable_` values, JWTs, `sk-ant-`, GitHub tokens or project ref. Twilio values in `config.jsonc` are placeholders. Phone numbers only in tests/config (fictional ranges, never sent). No `console.*` in app, lib or components. Commit author is a role address. |
| Consent before profile data (S1) | `candidate_profiles` insert policy requires an active consent; `/onboarding/consent` writes `TERMS_VERSION` + purpose as the user. Gate is weaker than it looks (S2). |
| Email sign-in and invites | Links open a confirm page; the token is spent only by a POST server action (origin-checked). Only active staff get sign-in links; same response for unknown addresses. Invites refuse existing accounts, team cap enforced in the DB with a row lock, failed invites delete the new account. |
| Phone sign-in | JO/AE validation server-side, the carried E.164 is re-validated, per-number HMAC-keyed limits fail closed, generic errors (no enumeration). |
| Not run here | Playwright E2E and `next build` (excluded for this review); hosted advisors, hosted auth settings and hosted migrations (pending secrets). |

## Blockers

### B1. Password sign-up is open on both auth providers, with confirmations off
- File: `supabase/config.jsonc:206` (`enable_signup: true`), `:212` (`minimum_password_length: 6`), `:261` (email `enable_confirmations: false`), `:310` (sms `enable_confirmations: false`). Hosted is planned to mirror this (M1 plan task 6).
- Problem: jobnet's design is phone OTP for seekers and passwordless email links for staff, but the Auth API still accepts `POST /auth/v1/signup` with a password. With SMS confirmations off, Auth auto-confirms the phone and returns a session without any OTP, so anyone with the publishable key can:
  - create a confirmed account for **any** phone number (not just JO/AE, not just test numbers), bypassing OTP, the per-number limits, the country check and the Send-SMS hook;
  - pre-register a real person's number with a password the attacker knows. When that person later signs in by OTP (after G4) they land in the attacker's account, fill in a profile and upload a CV, and the attacker can still sign in with the password and read it (account pre-hijacking leading to CV exposure).
  - by email: create auto-confirmed seeker accounts without a phone, and squat addresses before an employer is invited (the invite then fails with "exists"; no takeover, thanks to `admin_attach_member` requiring a brand-new account).
  Turning confirmations on alone is not enough: an unconfirmed phone account with an attacker-chosen password can still be confirmed later by the real owner's OTP.
- Fix:
  1. Block passwords at the database: a `before insert or update of encrypted_password on auth.users` trigger (security definer, `search_path ''`) that raises when `new.encrypted_password` is non-empty. Nobody in jobnet has a password (seekers use OTP, staff use links, `admin:bootstrap` creates passwordless accounts), so this costs nothing. If Supabase's stack rejects triggers there, use the `before_user_created` auth hook to reject sign-ups that are not phone OTP and not from the admin API, and update the user via the password-verification hook to refuse every password sign-in.
  2. Set `sms.enable_confirmations = true` and `email.enable_confirmations = true` locally and on hosted (phone OTP sign-in already verifies; this closes the auto-confirm path).
  3. Add a CI E2E/API test against the real stack: `signUp({ phone: '+962790000003', password: 'x'.repeat(12) })` and `signUp({ email, password })` both fail and create no `auth.users` row.
  4. Update `docs/LAUNCH_CHECKLIST.md` "Leaked password protection" item to "password sign-in is disabled (trigger/hook)".

## Should fix

### S1. No per-client limit on the sign-in actions; Supabase's per-IP limits see the app server
- File: `app/[locale]/(auth)/sign-in/actions.ts:18-28`, `app/[locale]/(auth)/sign-in/email/actions.ts:19-33`, `lib/auth/rate-limit.ts:17-22`; `supabase/config.jsonc:229-242` (defaults).
- Problem: our limits are per phone number / per email only. `signInWithOtp` and `verifyOtp` are called from the Next server, so Supabase's per-IP limits (`sign_in_sign_ups` 30 and `token_verifications` 30 per 5 min) count the server's IP for all users. One client cycling numbers (each gets 5 tries) can exhaust that shared bucket and lock every seeker out; and the brief (section 8) asks for rate limits on auth endpoints, which per-number limits alone do not give.
- Fix: add a per-client limit in both actions (kinds `otp_send_ip`, `otp_verify_ip`, `email_link_ip`, e.g. 20/hour), keyed by HMAC of the client IP taken from the platform's trusted header (Vercel: `x-forwarded-for` first hop / `x-real-ip`), through the existing `auth_rate_limit_hit` (the SQL already accepts such kinds and hashes; `rateLimitKey` in `lib/auth/rate-limit.ts:36-41` needs to accept an IP subject). On hosted, raise the Supabase per-IP auth limits to reflect that all traffic arrives from the server, and record the chosen numbers in DECISIONS.

### S2. Consent records can be forged, backdated or deleted; the profile gate accepts any consent
- File: `supabase/migrations/20261204130300_policies.sql:46-54` (insert gate), `:90-94` (consent insert/withdraw), `:9-26` (`admin_all` includes `consents`); `supabase/migrations/20261204074105_tables.sql:191-199`.
- Problem (reproduced on the local test DB): a seeker can insert a consent with any `purpose`/`terms_version` and a chosen `granted_at` (backdated to 2001 accepted), and can "withdraw" with any `withdrawn_at` (2099 accepted, which `landingPath`'s `withdrawn_at is null` check then treats as withdrawn while the row says it is in the future). `own_insert_after_consent` accepts any active consent, so a self-written `purpose = 'anything'` row unlocks profile creation. Admins can insert consents on a user's behalf and delete them. S1's acceptance ("the accepted terms version and timestamp are written to `consents`") needs these rows to be evidence.
- Fix: in a migration, (a) a `before insert` trigger on `consents` that sets `granted_at := now()`, `withdrawn_at := null` for API roles, and a check that `purpose`/`terms_version` are in an allowed list (or a `private.current_terms` table); (b) in the update guard, force `withdrawn_at := now()`; (c) replace `admin_all` on `consents` with `admin_select` (admins read, never write or delete); (d) tighten `own_insert_after_consent` to `c.purpose = 'terms_and_privacy'` (and the current version). Add pgTAP cases for each in `006`/`009`. Decide in M2 what a withdrawn consent does to an existing profile (hide it at least).

## Notes

### N1. `alter default privileges in schema private revoke execute on functions from public` does nothing
- File: `supabase/migrations/20261204074034_foundations.sql:12`; the header comment in `20261204130000_privileges.sql:5-11` already explains it.
- Problem: per-schema default privileges can only add to the global defaults, so this cannot remove PUBLIC's EXECUTE (confirmed: `pg_default_acl` has no entry for `private`). No exposure today: every private function revokes PUBLIC itself or is harmless (`normalize_search_text`, `join_text_array`), `private` is not in the Data API, and `003_privileges` checks an allowlist. But the line reads as a safeguard that isn't there. Also `003_privileges.test.sql:25-31` are tautological (`not has(anon) or has(public)` is always true for a new function, since PUBLIC holds EXECUTE).
- Fix: in M1's privileges migration, add a comment that foundations:12 is ineffective (do not edit the applied migration); drop or rewrite the two tautological assertions; keep relying on the allowlist `set_eq`.

### N2. Suspended and deleted users are not handled in `landingPath`
- File: `lib/auth/landing.ts:17-39`; rule 1 policies in `policies.sql:35-94` do not check `status`.
- Problem: a suspended admin lands on `/admin` and a suspended member on `/employer` (both see empty pages: helpers and actions do check `status = 'active'`, so no data or actions leak). A suspended seeker goes through consent and onboarding and can still update their own rows and give consent via the API. A suspended account keeps its Auth session.
- Fix: return a `/suspended` page (or sign out) when `status <> 'active'` and add a unit test; when A1 adds suspension (M6), also ban the user in Auth (`ban_duration`) so sessions end, and decide whether rule 1 writes should require `active`.
- **Fixed (builder, M1):** `landingPath` reads `status` and returns `/suspended` for any non-active account; every page behind `requireLanding`, the sign-in pages and the header follow it. New `/suspended` page explains and offers sign out. Unit test `tests/unit/landing.test.ts`; browser-checked (mock, `/ar` + `/en`, desktop + phone). Still open for M6: Auth ban on suspension, and whether rule 1 writes require `active`.

### N3. Staff email sign-in: timing side channel and lockout
- File: `lib/auth/email-sign-in.ts:42-51`.
- Problem: for an active staff address the action also calls `generateLink` and `sendEmail`, so the response is measurably slower than for unknown addresses, which reveals staff emails despite the identical message. The per-address limit (5/hour) also lets anyone who knows a staff email block that person's sign-in for an hour, repeatedly. Low for a pilot with few staff.
- Fix: do the link generation and send after responding (`after()` from `next/server`), or pad all paths to a fixed minimum duration; with S1's per-IP limit in place, consider making the per-address limit count only per (address, IP) for lockout resistance.

### N4. Per-number OTP limits bypassable through the Auth API (logged in DECISIONS)
- File: `lib/auth/rate-limit.ts:13-16`; DECISIONS 2026-12-04.
- Problem: direct calls to `/auth/v1/otp` and `/auth/v1/verify` skip the per-number count. Harmless now (the hook refuses real sends; only fixed test codes work). After G4 this also means no per-number cap on code guessing (6 digits, 10 minutes, only Supabase's per-IP verify limit).
- Fix: make it a written precondition of G4: per-number send limit inside the Send-SMS hook, and a per-number verify cap (e.g. via a custom access-token or MFA-verification hook, or by routing verification through our action only with the Auth API's direct OTP paths blocked). Add to `docs/LAUNCH_CHECKLIST.md`: no `test_otp` numbers on production, Send-SMS hook enabled.

### N5. Rule 1 write policies are not limited to seekers
- File: `supabase/migrations/20261204130300_policies.sql:46-54`, `:90-91`.
- Problem: reproduced: an employer member inserted a consent and then a `candidate_profiles` row with `visibility = 'searchable'`, `confirmed_at = now()`. Not harmful in M1, but in M5 such a profile would appear in CV search and could apply to jobs, mixing staff and seeker roles that `admin_attach_member` keeps apart.
- Fix: add `private.my_role()` (security definer, like `is_admin`) and require `= 'seeker'` in the consent and candidate-profile insert policies; add the denied case to `006`.

### N6. Invite flow: account-existence oracle and dev links
- File: `lib/employer/invite.ts:61`, `app/[locale]/employer/team/actions.ts:14-24`, `lib/env/server.ts:56-59`.
- Problem: any employer member can learn whether an address has an account ("exists"), without a rate limit. While email is off, invite links (a one-time sign-in for someone else's account) are shown to the inviter whenever `DEV_SHOW_INVITE_LINKS` is true and `VERCEL_ENV` is not `production`; on a non-Vercel host with the flag set, that would include production.
- Fix: rate-limit invites per inviter (e.g. 10/hour via `auth_rate_limit_hit`); in `showInviteLinks` also refuse when `NEXT_PUBLIC_SITE_URL` is the production origin (or require an explicit non-production marker), and list `DEV_SHOW_INVITE_LINKS` unset in the launch checklist.

### N7. Live jobs expose every column to anon (M3)
- File: `supabase/migrations/20261204130300_policies.sql:179-180`.
- Problem: rule 4 is row-level; anon can read `source_text` (raw WhatsApp paste, may contain a poster's phone number) and `embedding` of live jobs once M3 fills them.
- Fix (M3): column-level `select` grants for anon on `jobs` (public fields only), or a public view; test that anon cannot select `source_text`.

### N8. No length limits on free-text columns at the database
- File: `supabase/migrations/20261204074105_tables.sql` (`profiles_users.full_name`, `consents.purpose`/`terms_version`, and later profile fields).
- Problem: limits live only in zod in server actions; through the Data API a user stored a 100,000-character `full_name` (local test). Storage abuse and oversized values in later AI prompts and exports.
- Fix: `check (char_length(...) <= n)` on user-editable text columns, starting with `full_name` (100), as each milestone adds writable columns.

SIGN-OFF: no — blockers listed above
