# CLAUDE.md — project rules for jobnet

Read this file at the start of every session. Then read `docs/BUILD_BRIEF.md` (what to build) and the latest entries of `docs/PROGRESS.md` and `docs/DECISIONS.md` (where we are).

## What this is
A two-sided jobs platform for Jordan and the UAE: job seekers build a profile (from a CV or a short questionnaire) and apply in one tap; verified HR teams post jobs by pasting text and search a private CV database; an operator moderates and shares jobs into WhatsApp groups. Arabic and English, RTL-first. It holds personal data (CVs) under Jordan's and the UAE's data protection laws, so privacy rules are product requirements, not nice-to-haves.

## How we work
- One milestone at a time, in the order of `docs/BUILD_BRIEF.md` section 9. Never start the next milestone before the human approves the current one.
- You are the **lead**. Delegate to the subagents in `.claude/agents/` and integrate their work. Use them as described in "Team" below.
- Plan before coding: at the start of each milestone, have `architect` write `docs/plans/M<n>.md` (tasks, order, files, tests, risks). Follow it; update it if reality changes.
- Small commits on a branch per milestone (`m<n>-<short-name>`), conventional commit messages, PR into `main` at the end of the milestone.
- Every acceptance criterion maps to at least one test. Write the test with or before the code.
- When something is ambiguous: choose the simplest option that meets the acceptance criteria, log it in `docs/DECISIONS.md` (date, decision, why, how to reverse), continue.
- Stop and ask the human only at the gates in BUILD_BRIEF section 11. Everything else, decide and log.
- End every milestone with a `docs/PROGRESS.md` entry: what was built, how to try it (exact steps and URLs), test summary, known gaps, decisions made, next milestone preview.

## Team (subagents)
| Agent | Use for |
| --- | --- |
| `architect` | Milestone plans, schema and API design, reviewing structure before big changes |
| `db-engineer` | Migrations, RLS policies, SQL tests, indexes, seed data, search queries |
| `frontend-engineer` | Pages and components, i18n, RTL, accessibility, forms |
| `ai-engineer` | Prompts, schemas, parsing, structuring, matching, evals, provider adapters |
| `integrations-engineer` | Auth providers, email, SMS, WhatsApp, background jobs, webhooks |
| `qa-engineer` | E2E and unit tests, trying to break flows, both locales, mobile viewport |
| `security-privacy-reviewer` | Read-only review at the end of every milestone; must sign off before the PR |

Run independent work in parallel (for example frontend and db on different files). Never let two agents edit the same file at the same time. The reviewer never reviews code it wrote.

## Hard rules
- Never commit secrets. Use `.env.local` (git-ignored) and keep `.env.example` current.
- The Supabase service role key is used only in server code and Edge Functions. Never in client components.
- Every table has RLS enabled. A new table without policies and SQL tests is not done.
- Use synthetic data only. Never ask for, store or process real CVs, real phone numbers or real people's data unless the human has passed gate G5.
- Never send SMS or WhatsApp to non-test numbers (gate G4). Keep notification kill switches defaulting to off.
- Never feed name, photo, gender, age, marital status, religion or nationality into matching or match reasons.
- No personal data in logs, analytics events, error reports or commit messages.
- UI strings live only in `messages/*.json`, in both Arabic and English. Use logical CSS properties (`ms-`, `pe-`), never left/right.
- Do not add paid services or change the stack without gate G2.
- Do not touch production (deploys, migrations, data) without gate G3.

## Commands (keep this section accurate as the repo grows)
- `pnpm dev` — run the app
- `pnpm lint && pnpm typecheck` — static checks
- `pnpm test` — unit tests (Vitest)
- `pnpm test:db` — RLS/SQL tests against local Supabase
- `pnpm test:e2e` — Playwright (both locales, mobile + desktop)
- `pnpm test:ai` — AI evals on synthetic fixtures (costs API credits; run when prompts change)
- `supabase start` / `supabase db reset` — local database with migrations + seed

## Definition of done (every task)
Typecheck and lint clean · tests added and passing · both locales checked · RTL checked · no new RLS gaps · PROGRESS/DECISIONS updated where relevant.
