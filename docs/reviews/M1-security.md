# M1 security and privacy review

Status: RE-REVIEW after fixes, local parts only (hosted jobnet-dev not yet migrated; hosted auth config pending secrets, M1 task 12)

Reviewer: security-privacy-reviewer (independent, read-only on app code)
Scope: milestone M1 (Auth, roles, consent), repo `jobnet` at `main` 0b048d1. First review at c9323c0; this pass checks the fix commits 2abe170, 03bbaf6, 4e72340 (B1, S2, N5, N1), 076ca47 (S1) and 0b048d1 (N2). Hosted `jobnet-dev`, CI and GitHub were not touched.
Date: 2026-12-05

## Verdict

**M1 can be signed off locally.** The blocker (B1) and both should-fix items (S1, S2) are fixed in code and covered by tests; pgTAP (342 assertions), unit tests (119), lint and the dependency audit are clean. Nothing found in this pass is a blocker.

| Finding | Status |
| --- | --- |
| B1 password sign-up | **Closed locally** (hosted: pre-G1 H1, H2; H5 met) |
| S1 per-client sign-in limits | **Closed locally** (hosted Supabase per-IP limits: pre-G1 H3) |
| S2 consent integrity | **Closed** (withdrawal effect on a profile: M2) |
| N1 ineffective default privilege | **Closed** |
| N2 suspended accounts | **Partly fixed** (landing closed; Auth ban and rule 1 writes for suspended users: M6) |
| N3 staff email timing / lockout | Still open (note, accepted for pilot) |
| N4 Auth API bypasses per-number limits | Still open (G4 precondition; checklist lines not added yet) |
| N5 rule 1 writes for staff | **Closed** |
| N6 invite oracle and dev links | Still open (note) |
| N7 live jobs columns to anon | Still open (M3) |
| N8 text length limits | Still open (note) |
| N9 `unknown` IP bucket (new) | Open (note) |
| N10 password sign-up still creates unconfirmed accounts (new) | Open (note) |

### Pre-G1 conditions (hosted setup, task 12; expected, not defects)

These depend on secrets that are pending. They must be done and checked before G1, not before local sign-off.

- **H1.** Apply every M1 migration to jobnet-dev, including `20261205100000_no_passwords`, `20261205110000_consent_integrity` and `20261205120000_blank_passwords`, and check with `list_migrations` that the versions match the files. Confirm the trigger `refuse_password` exists on `auth.users` (Supabase restricts some changes to the `auth` schema; if the trigger is refused there, B1 is open again on hosted).
- **H2.** Hosted auth config to match `supabase/config.jsonc`: email and SMS `enable_confirmations` on, OTP expiry 600 s, test OTP numbers only, Send-SMS hook enabled and pointing at `public.send_sms` (or the deployed equivalent), anonymous sign-ins off.
- **H3.** Raise Supabase's per-IP auth limits on hosted (`sign_in_sign_ups`, `token_verifications`): every sign-in call comes from the app server's IP, so the defaults (30 per 5 min) are one shared bucket for all users. Record the chosen numbers in DECISIONS (the 2026-12-05 per-IP entry says this happens in task 12).
- **H4.** Run the hosted security advisors after migrating; any new ERROR or WARN other than the accepted "leaked password protection" goes back to review.
- **H5.** CI green on the head commit, including `tests/e2e/no-passwords.spec.ts` against the real Auth server. This review could not run it (local only, no Docker); it is the only evidence that GoTrue still works with the blanking trigger and that a password never signs in. **Met (builder, 2026-12-05):** CI run 47577488855 on 0b048d1 green, all three jobs, E2E with `E2E_AUTH=1` against the local Supabase stack (includes `no-passwords.spec.ts`); 076ca47's run (covers the 4e72340 trigger) also green.
- **H6.** On the first Vercel preview, check that `x-real-ip` reaches the server actions (see N9).

## What was checked and how

| Check | Result |
| --- | --- |
| SQL tests (local Postgres 17 + pgTAP, auth shim) | Re-review at 0b048d1, on a separate scratch DB (`JOBNET_TEST_DB=jobnet_review scripts/db/test-local.sh`, dropped afterwards): 15 files, 342 assertions, 0 failures (000 1, 001 31, 003 8, 004 16, 005 33, 006 102, 007 26, 008 11, 009 41, 010 9, 011 24, 012 7, 013 7, 014 19, 015 7). First review: 327. CI on the real Supabase stack remains the source of truth. |
| Unit tests, lint, typecheck | Re-review: `pnpm exec vitest run` 11 files, 119/119 pass (new: `client-ip`, `landing`, `terms`); `pnpm lint` clean. Typecheck not re-run (it writes `next typegen` output); first review: clean. |
| Dependency audit | `pnpm audit --prod`: no known vulnerabilities (re-run 0b048d1). |
| RLS rules 1, 3, 4, 7 vs brief 5.1 | Policies in `20261204130300_policies.sql` match the rules. Seekers read applications only through `my_applications()` with the stage mapping (rule 3). Employers see only their own employer's jobs and applications; other employers' drafts invisible. Admins via explicit `admin_all` policies keyed on an active admin. Rule 2/5/6 not in scope (M5). |
| Leak attempts (manual, as each fixture role) | Employer member: other employer's draft job 0 rows; moving an application to another job refused by `guard_columns`; no read of `profiles_users`/`candidate_profiles` of others. Seeker: other seekers' rows 0. Found in the first review: consent rows can be forged or backdated (S2), employer members can create a searchable candidate profile (N5). Re-review: seeker changing `granted_at` or `terms_version` on own consent refused by `guard_columns`; suspended seeker's consent insert refused by RLS; admin consent insert refused; a suspended seeker can still update own `profiles_users.full_name` (1 row; N2 remainder, M6). |
| Column guards (M0 N1) | `guard_columns` triggers: `profiles_users` role/status/email/phone admin-only, `applications` employer may change only `stage`, `consents` only `withdrawn_at`. Tested in `005`. **Closed.** |
| Privilege hardening (M0 S1) | No TRUNCATE/TRIGGER/REFERENCES for anon/authenticated on any table, new tables included; function EXECUTE checked against an allowlist in `003`. **Closed locally**; hosted pending. |
| UPDATE/DELETE deny tests (M0 N2) | `006`–`009` assert 0 rows for update/delete on own and others' rows per role. **Closed.** |
| Seeded admin on hosted (M0 N3) | Decision logged (DECISIONS 2026-12-05): admins on hosted only via `admin:bootstrap`; seed never on staging/prod (LAUNCH_CHECKLIST). `admin-01@example.test` has no password and an undeliverable address. Accepted. **Closed** (B1 closed locally; hosted needs H1). |
| Auth config (M0 N4) | OTP expiry 600 s (SMS and email), test OTP numbers, Send-SMS hook refusing all real sends. Re-review: confirmations on for email and SMS (`config.jsonc:262`, `:312`), password hashes blanked (B1). Supabase per-IP limits still defaults locally (`config.jsonc:239,241`); raising them is a hosted step. **Closed locally**; hosted H2, H3. |
| Service role key | `createAdminClient` used only in `"use server"` actions and `server-only` modules (`lib/auth/rate-limit.ts`, `lib/employer/invite-server.ts`, sign-in/email and admin/employers actions), each after its own authorisation check (admin check, active member, or pre-auth rate limit). No client component imports server modules. CI masks the local stack's secret key. |
| Secrets and personal data in git (M1 commits) | Re-checked on e7a7e0c..0b048d1: nothing new; only the test numbers +962790000003/962790000009. First review: no `sb_secret_`/`sb_publishable_` values, JWTs, `sk-ant-`, GitHub tokens or project ref. Twilio values in `config.jsonc` are placeholders. Phone numbers only in tests/config (fictional ranges, never sent). No `console.*` in app, lib or components. Commit author is a role address. |
| Consent before profile data (S1) | `candidate_profiles` insert policy requires an active consent; `/onboarding/consent` writes `TERMS_VERSION` + purpose as the user. Re-review: the gate now needs an active seeker and a consent to `terms_and_privacy` at `private.current_terms_version()` (`20261205110000_consent_integrity.sql:81-95`); `landingPath` asks for the same version (`lib/auth/landing.ts:31-40`), and `tests/unit/terms.test.ts` keeps `TERMS_VERSION` equal to the SQL literal. **Closed** (S2). |
| Email sign-in and invites | Links open a confirm page; the token is spent only by a POST server action (origin-checked). Only active staff get sign-in links; same response for unknown addresses. Invites refuse existing accounts, team cap enforced in the DB with a row lock, failed invites delete the new account. |
| Phone sign-in | JO/AE validation server-side, the carried E.164 is re-validated, per-number HMAC-keyed limits fail closed, generic errors (no enumeration). Re-review: per-IP limits checked first (S1). |
| Not run here | Playwright E2E (incl. the new `no-passwords.spec.ts`), `next build`, typecheck; CI results not looked up (local only); hosted advisors, hosted auth settings and hosted migrations (pending secrets; H1-H6). |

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
- **Re-review status: Closed locally** (hosted: H1, H2; H5 met).
  - `supabase/migrations/20261205100000_no_passwords.sql:24-26`: trigger `refuse_password` `before insert or update of encrypted_password on auth.users`. The first version raised on any hash and broke every sign-up (Auth writes a random hash itself); `20261205120000_blank_passwords.sql:17` replaces the function body with `new.encrypted_password := ''`, so no account ever holds a usable hash and every Auth path still works. Function is security definer with `search_path ''`, EXECUTE revoked from API roles (`:22`, `:48`). Blanking is the better design than refusing: it also covers `updateUser({password})` and admin `updateUserById({password})`.
  - Confirmations on: `supabase/config.jsonc:262` (email), `:312` (SMS). A password sign-up now gives no session and leaves only an unconfirmed account that needs the real code or link; whoever confirms it owns it and the attacker's password does not exist. The only metadata `handle_new_user` copies is `locale`, whitelisted to ar/en (`20261204130100_auth_helpers.sql:63-64`), so the attacker cannot seed profile data into the pre-registered account.
  - Tests: pgTAP `supabase/tests/015_no_passwords.test.sql` (7: hash blanked on insert and on later update, other updates unaffected); CI E2E `tests/e2e/no-passwords.spec.ts:25-33` (phone signUp + signInWithPassword gives no session) and `:35-63` (email account, even after admin confirm and admin password set, never signs in with a password). Fix step 4 done: `docs/LAUNCH_CHECKLIST.md:8-12`, DECISIONS 2026-12-05 "No passwords".
  - Residual: `enable_signup` must stay on for OTP sign-up, so password sign-ups still create unconfirmed rows (new N10). `minimum_password_length` (`config.jsonc:212`) is now irrelevant.

## Should fix

### S1. No per-client limit on the sign-in actions; Supabase's per-IP limits see the app server
- File: `app/[locale]/(auth)/sign-in/actions.ts:18-28`, `app/[locale]/(auth)/sign-in/email/actions.ts:19-33`, `lib/auth/rate-limit.ts:17-22`; `supabase/config.jsonc:229-242` (defaults).
- Problem: our limits are per phone number / per email only. `signInWithOtp` and `verifyOtp` are called from the Next server, so Supabase's per-IP limits (`sign_in_sign_ups` 30 and `token_verifications` 30 per 5 min) count the server's IP for all users. One client cycling numbers (each gets 5 tries) can exhaust that shared bucket and lock every seeker out; and the brief (section 8) asks for rate limits on auth endpoints, which per-number limits alone do not give.
- Fix: add a per-client limit in both actions (kinds `otp_send_ip`, `otp_verify_ip`, `email_link_ip`, e.g. 20/hour), keyed by HMAC of the client IP taken from the platform's trusted header (Vercel: `x-forwarded-for` first hop / `x-real-ip`), through the existing `auth_rate_limit_hit` (the SQL already accepts such kinds and hashes; `rateLimitKey` in `lib/auth/rate-limit.ts:36-41` needs to accept an IP subject). On hosted, raise the Supabase per-IP auth limits to reflect that all traffic arrives from the server, and record the chosen numbers in DECISIONS.
- **Re-review status: Closed locally** (hosted: H3, H6).
  - `lib/auth/client-ip.ts:17-27` takes `x-real-ip`, else the first `x-forwarded-for` entry; IPv6 cut to /64, IPv4-mapped to IPv4, malformed values skipped (`:30-58`, tests `tests/unit/client-ip.test.ts:7-41`).
  - Per-IP kinds `otp_send_ip` 30, `otp_verify_ip` 60, `email_link_ip` 20 per hour (`lib/auth/rate-limit.ts:85-87`), HMAC-keyed like the numbers, so no IP is stored (`:102-107`, `isClientIp` `:140-144` accepts only normalised IPs or `unknown`).
  - Checked before the per-number/address limit in all three paths: `lib/auth/phone-sign-in.ts:215` (send/resend), `:224` (verify), `lib/auth/email-sign-in.ts:45`; wired from the request headers in `app/[locale]/(auth)/sign-in/actions.ts:22` and `app/[locale]/(auth)/sign-in/email/actions.ts:23`. Still fail-closed (limiter errors return `unavailable`). Unit test `tests/unit/phone-sign-in.test.ts:48`.
  - Header trust and the CGNAT trade-off are recorded in DECISIONS 2026-12-05 "Per-IP sign-in limits". The other half of the fix (raise Supabase's per-IP Auth limits, which see only the server IP) is a hosted step: H3. Missing headers fall into one shared bucket: new N9.

### S2. Consent records can be forged, backdated or deleted; the profile gate accepts any consent
- File: `supabase/migrations/20261204130300_policies.sql:46-54` (insert gate), `:90-94` (consent insert/withdraw), `:9-26` (`admin_all` includes `consents`); `supabase/migrations/20261204074105_tables.sql:191-199`.
- Problem (reproduced on the local test DB): a seeker can insert a consent with any `purpose`/`terms_version` and a chosen `granted_at` (backdated to 2001 accepted), and can "withdraw" with any `withdrawn_at` (2099 accepted, which `landingPath`'s `withdrawn_at is null` check then treats as withdrawn while the row says it is in the future). `own_insert_after_consent` accepts any active consent, so a self-written `purpose = 'anything'` row unlocks profile creation. Admins can insert consents on a user's behalf and delete them. S1's acceptance ("the accepted terms version and timestamp are written to `consents`") needs these rows to be evidence.
- Fix: in a migration, (a) a `before insert` trigger on `consents` that sets `granted_at := now()`, `withdrawn_at := null` for API roles, and a check that `purpose`/`terms_version` are in an allowed list (or a `private.current_terms` table); (b) in the update guard, force `withdrawn_at := now()`; (c) replace `admin_all` on `consents` with `admin_select` (admins read, never write or delete); (d) tighten `own_insert_after_consent` to `c.purpose = 'terms_and_privacy'` (and the current version). Add pgTAP cases for each in `006`/`009`. Decide in M2 what a withdrawn consent does to an existing profile (hide it at least).
- **Re-review status: Closed** (withdrawal effect on an existing profile still to decide in M2).
  - (a) `supabase/migrations/20261205110000_consent_integrity.sql:30-59`: `stamp_consent` before insert/update; for `anon`/`authenticated` it refuses an already-withdrawn insert (`:40-42`), allows only `terms_and_privacy` at `private.current_terms_version()` (`:43-46`, version `'2026-12-draft'` at `:15-22`), and sets `granted_at`/`created_at` to `now()` (`:47-48`).
  - (b) Withdrawal stamped with `now()` (`:49-50`); other columns stay blocked by `guard_columns` (re-checked by hand: changing `granted_at` or `terms_version` raises).
  - (c) `admin_all` on `consents` replaced by `admin_select` (`:62-64`).
  - (d) Profile gate needs an active seeker and a consent to the current terms (`:81-95`).
  - Tests: `supabase/tests/006_rls_rule1.test.sql:72-79` (wrong purpose, old version, backdated dates replaced, withdrawal stamped), `:83-86` (old-terms consent does not unlock a profile); `009_rls_rule7.test.sql:20-22` (admin cannot withdraw, delete or insert). Seed uses the real purpose/version (`supabase/seed.sql:328`). `tests/unit/terms.test.ts` ties `lib/auth/terms.ts` to the SQL literal, so a terms bump that changes only one side fails CI.
  - Note: the trigger exempts `service_role` and the owner (seeds). No server code writes consents with the secret key today (only `app/[locale]/onboarding/consent/actions.ts:28-30`, as the user); keep it that way, or the evidence guarantee is gone.
  - Open for M2: what a withdrawn consent does to an existing profile (at least hide it from search). Not yet in any plan or DECISIONS entry.

## Notes

### N1. `alter default privileges in schema private revoke execute on functions from public` does nothing
- File: `supabase/migrations/20261204074034_foundations.sql:12`; the header comment in `20261204130000_privileges.sql:5-11` already explains it.
- Problem: per-schema default privileges can only add to the global defaults, so this cannot remove PUBLIC's EXECUTE (confirmed: `pg_default_acl` has no entry for `private`). No exposure today: every private function revokes PUBLIC itself or is harmless (`normalize_search_text`, `join_text_array`), `private` is not in the Data API, and `003_privileges` checks an allowlist. But the line reads as a safeguard that isn't there. Also `003_privileges.test.sql:25-31` are tautological (`not has(anon) or has(public)` is always true for a new function, since PUBLIC holds EXECUTE).
- Fix: in M1's privileges migration, add a comment that foundations:12 is ineffective (do not edit the applied migration); drop or rewrite the two tautological assertions; keep relying on the allowlist `set_eq`.
- **Re-review status: Closed.** Explanatory comment in `supabase/migrations/20261205110000_consent_integrity.sql:7-10` (applied migration left as is); the two tautological assertions removed from `supabase/tests/003_privileges.test.sql`, and `private.current_terms_version()` added to the allowlist `set_eq`.

### N2. Suspended and deleted users are not handled in `landingPath`
- File: `lib/auth/landing.ts:17-39`; rule 1 policies in `policies.sql:35-94` do not check `status`.
- Problem: a suspended admin lands on `/admin` and a suspended member on `/employer` (both see empty pages: helpers and actions do check `status = 'active'`, so no data or actions leak). A suspended seeker goes through consent and onboarding and can still update their own rows and give consent via the API. A suspended account keeps its Auth session.
- Fix: return a `/suspended` page (or sign out) when `status <> 'active'` and add a unit test; when A1 adds suspension (M6), also ban the user in Auth (`ban_duration`) so sessions end, and decide whether rule 1 writes should require `active`.
- **Fixed (builder, M1):** `landingPath` reads `status` and returns `/suspended` for any non-active account; every page behind `requireLanding`, the sign-in pages and the header follow it. New `/suspended` page explains and offers sign out. Unit test `tests/unit/landing.test.ts`; browser-checked (mock, `/ar` + `/en`, desktop + phone). Still open for M6: Auth ban on suspension, and whether rule 1 writes require `active`.
- **Re-review status: Partly fixed** (M1 part closed; rest is M6). Checked: `lib/auth/landing.ts:23` returns `/suspended` for any non-active status before the role switch; every guarded page goes through `requireLanding` (`lib/auth/guard.ts:12-16`), the sign-in pages, confirm action and header use `landingPath`; the consent action refuses anyone whose landing is not the consent page (`app/[locale]/onboarding/consent/actions.ts:23-24`); `/suspended` itself is guarded (`app/[locale]/suspended/page.tsx:33`). Tests `tests/unit/landing.test.ts` (all roles x suspended/deleted). Since S2/N5, a suspended seeker can no longer give consent or create a profile at the database either (`20261205110000_consent_integrity.sql:68-76`, `:85-88`; re-checked by hand). Still open (M6): the Auth session survives suspension, and a suspended seeker can still update own rows through the Data API (re-checked: own `profiles_users.full_name` update affects 1 row).

### N3. Staff email sign-in: timing side channel and lockout
- File: `lib/auth/email-sign-in.ts:42-51`.
- Problem: for an active staff address the action also calls `generateLink` and `sendEmail`, so the response is measurably slower than for unknown addresses, which reveals staff emails despite the identical message. The per-address limit (5/hour) also lets anyone who knows a staff email block that person's sign-in for an hour, repeatedly. Low for a pilot with few staff.
- Fix: do the link generation and send after responding (`after()` from `next/server`), or pad all paths to a fixed minimum duration; with S1's per-IP limit in place, consider making the per-address limit count only per (address, IP) for lockout resistance.
- **Re-review status: Still open** (note; accepted for the pilot). The new per-IP limit (S1) blunts lockout from one machine but the per-address bucket is still checked for everyone.

### N4. Per-number OTP limits bypassable through the Auth API (logged in DECISIONS)
- File: `lib/auth/rate-limit.ts:13-16`; DECISIONS 2026-12-04.
- Problem: direct calls to `/auth/v1/otp` and `/auth/v1/verify` skip the per-number count. Harmless now (the hook refuses real sends; only fixed test codes work). After G4 this also means no per-number cap on code guessing (6 digits, 10 minutes, only Supabase's per-IP verify limit).
- Fix: make it a written precondition of G4: per-number send limit inside the Send-SMS hook, and a per-number verify cap (e.g. via a custom access-token or MFA-verification hook, or by routing verification through our action only with the Auth API's direct OTP paths blocked). Add to `docs/LAUNCH_CHECKLIST.md`: no `test_otp` numbers on production, Send-SMS hook enabled.
- **Re-review status: Still open** (G4 precondition). `docs/LAUNCH_CHECKLIST.md` does not yet list "no `test_otp` numbers on production" or "Send-SMS hook enabled"; add them before G4.

### N5. Rule 1 write policies are not limited to seekers
- File: `supabase/migrations/20261204130300_policies.sql:46-54`, `:90-91`.
- Problem: reproduced: an employer member inserted a consent and then a `candidate_profiles` row with `visibility = 'searchable'`, `confirmed_at = now()`. Not harmful in M1, but in M5 such a profile would appear in CV search and could apply to jobs, mixing staff and seeker roles that `admin_attach_member` keeps apart.
- Fix: add `private.my_role()` (security definer, like `is_admin`) and require `= 'seeker'` in the consent and candidate-profile insert policies; add the denied case to `006`.
- **Re-review status: Closed.** Consent insert needs an active seeker (`supabase/migrations/20261205110000_consent_integrity.sql:67-76`), and so does profile insert (`:85-88`). Tests: `supabase/tests/006_rls_rule1.test.sql:95` (member's consent refused) and `:99` (member with a consent inserted as owner still cannot create a profile).

### N6. Invite flow: account-existence oracle and dev links
- File: `lib/employer/invite.ts:61`, `app/[locale]/employer/team/actions.ts:14-24`, `lib/env/server.ts:56-59`.
- Problem: any employer member can learn whether an address has an account ("exists"), without a rate limit. While email is off, invite links (a one-time sign-in for someone else's account) are shown to the inviter whenever `DEV_SHOW_INVITE_LINKS` is true and `VERCEL_ENV` is not `production`; on a non-Vercel host with the flag set, that would include production.
- Fix: rate-limit invites per inviter (e.g. 10/hour via `auth_rate_limit_hit`); in `showInviteLinks` also refuse when `NEXT_PUBLIC_SITE_URL` is the production origin (or require an explicit non-production marker), and list `DEV_SHOW_INVITE_LINKS` unset in the launch checklist.
- **Re-review status: Still open** (note). No invite rate limit, `showInviteLinks` unchanged.

### N7. Live jobs expose every column to anon (M3)
- File: `supabase/migrations/20261204130300_policies.sql:179-180`.
- Problem: rule 4 is row-level; anon can read `source_text` (raw WhatsApp paste, may contain a poster's phone number) and `embedding` of live jobs once M3 fills them.
- Fix (M3): column-level `select` grants for anon on `jobs` (public fields only), or a public view; test that anon cannot select `source_text`.
- **Re-review status: Still open** (M3).

### N8. No length limits on free-text columns at the database
- File: `supabase/migrations/20261204074105_tables.sql` (`profiles_users.full_name`, `consents.purpose`/`terms_version`, and later profile fields).
- Problem: limits live only in zod in server actions; through the Data API a user stored a 100,000-character `full_name` (local test). Storage abuse and oversized values in later AI prompts and exports.
- Fix: `check (char_length(...) <= n)` on user-editable text columns, starting with `full_name` (100), as each milestone adds writable columns.
- **Re-review status: Still open** (note).

### N9. (new) Requests without a usable IP header share one bucket
- File: `lib/auth/client-ip.ts:13`, `:26`; `lib/auth/rate-limit.ts:141`.
- Problem: if the production host ever stops sending `x-real-ip`/`x-forwarded-for` (a proxy or CDN in front of Vercel, a move off Vercel, a misconfiguration), every visitor falls into the `unknown` bucket and the whole site gets 30 code sends, 60 checks and 20 email links an hour in total, i.e. a global sign-in lockout that one person can trigger. It fails shared rather than open, which is the safer side, but it would be silent.
- Fix: on the first Vercel preview, confirm the server actions see a real `x-real-ip` (H6); add a launch-checklist line for it; optionally, when `VERCEL_ENV` is `production` and the IP is `unknown`, report a configuration error (no personal data) so it is noticed.

### N10. (new) Password sign-ups still create unconfirmed accounts for any phone or email
- File: `supabase/config.jsonc:206` (`enable_signup: true`, needed for OTP sign-up), `20261205120000_blank_passwords.sql`.
- Problem: since B1 the password is never usable, but `POST /auth/v1/signup` with the publishable key still creates an unconfirmed `auth.users` row (and, through `handle_new_user`, a `profiles_users` seeker row) for any address or number, and asks Auth to send a confirmation. Effects: (1) squatting a staff address makes that employer's invite fail with "exists" (`admin_attach_member` needs a brand-new account) until an admin removes the row; (2) anonymous callers can make Auth send confirmation emails to any address (bounded by Supabase's `email_sent` limit; SMS refused by the hook until G4, and after G4 an SMS cost to watch); (3) junk rows. No takeover: whoever confirms owns the account and no password exists.
- Fix (before G4 at the latest): a `before_user_created` auth hook that rejects sign-ups carrying a password (or every `/signup` call that is not phone OTP), or let the invite path replace an existing account that has never signed in (`last_sign_in_at is null`, unconfirmed) instead of refusing it. Add the case to `no-passwords.spec.ts`.

SIGN-OFF: yes — for M1 locally (no blockers open). Hosted conditions H1-H6 must be met and checked before G1; N2 (rest), N4 and N10 before G4/M6 as noted.
