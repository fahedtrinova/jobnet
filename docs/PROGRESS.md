# Progress log

Newest entry first. One entry per milestone (and per pause).

Template:

## M<n> — <name> — <date>
- **Built:** 
- **Try it:** (exact steps, URLs, test accounts from seed)
- **Tests:** unit x/y · SQL x/y · E2E x/y · AI evals (scores vs targets)
- **Security review:** link to docs/reviews/M<n>-security.md — sign-off yes/no
- **Decisions made:** (links to DECISIONS entries)
- **Known gaps:** 
- **Costs observed:** (AI per CV / per job, any service costs)
- **Next:** M<n+1> headline

## M0 — Foundations — 2026-12-04
- **Built:** Next.js 16 app with Arabic (default, RTL) and English via next-intl and `next/root-params`, locale switcher, 404s, Inter + IBM Plex Sans Arabic, design tokens (`docs/DESIGN_TOKENS.md`); security headers and baseline CSP; typed env loading (`lib/env`, errors name variables, never values); Supabase browser/server/admin clients (`lib/db`, admin is `server-only`); offline fake embeddings provider behind `lib/ai/embeddings.ts` (D5); full schema with RLS on every table and no policies yet (default deny); synthetic seed; generated DB types; CI with checks, database (Supabase stack + pgTAP + types drift) and Playwright jobs, green on 61aae44. Hosted dev project `jobnet-dev` (eu-central-1) has the migrations and the seed.
- **Try it:** the home page only, in both languages; nothing behind it until M1. Not deployed yet (no Vercel). Locally: see README Setup, then `pnpm dev` and open `/ar` and `/en`. Seed: about 10k jobs, 30k profiles, 50 employers (10 unverified), 25k applications, all synthetic.
- **Tests:** unit 9/9 · SQL 71/71 (001 schema 31, 002 default deny 40) · E2E 22/22 (both locales, 1440px and 360px) · AI evals n/a in M0.
- **Security review:** [docs/reviews/M0-security.md](reviews/M0-security.md) — sign-off yes. 0 blockers, 1 should fix (revoke TRUNCATE/TRIGGER/REFERENCES from `anon`/`authenticated`: first task of M1, before any policies), 8 notes, mostly for M1 (column-level update limits, UPDATE/DELETE denial tests, phone-OTP auth config).
- **Decisions made:** 11 entries in [DECISIONS.md](DECISIONS.md), all dated 2026-12-04 (default-deny RLS, schema choices, profile visibility default, fake embeddings, CSP `unsafe-inline` until M8, Postgres stand-in for DB tests, commits on main during M0, and others).
- **Known gaps:** no Vercel project, so no preview URL; no auth or sessions yet; home CTAs are placeholders; CSP allows inline scripts until M8; production-only settings tracked in [LAUNCH_CHECKLIST.md](LAUNCH_CHECKLIST.md).
- **Costs observed:** none (Supabase free tier, no AI calls).
- **Next:** M1 — auth, roles and consent (S1, E1 invite flow, admin seed, RLS rules 1, 3, 4, 7 with tests).
