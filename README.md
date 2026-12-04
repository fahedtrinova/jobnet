# jobnet

A two-sided jobs platform for Jordan and the UAE, in Arabic (default, RTL) and English.
Seekers build a profile once and apply in one tap; verified employers post jobs and
search a private CV database. What to build is in [`docs/BUILD_BRIEF.md`](docs/BUILD_BRIEF.md);
where we are is in [`docs/PROGRESS.md`](docs/PROGRESS.md) and
[`docs/DECISIONS.md`](docs/DECISIONS.md).

Stack: Next.js 16 (App Router) · TypeScript · Tailwind + shadcn/ui · next-intl ·
Supabase (Postgres 17, pgvector, Auth, RLS) · Vitest · Playwright · pgTAP.

## Setup

You need Node 24+ (LTS), pnpm 12 (`corepack enable`) and, for the database, Docker
(the Supabase CLI runs the local stack in containers).

```sh
pnpm install
cp .env.example .env.local

# Local Supabase: applies supabase/migrations/ and loads supabase/seed.sql
pnpm exec supabase start
pnpm exec supabase status   # copy API URL and publishable key into .env.local

pnpm dev                    # http://localhost:3000 → redirects to /ar or /en
```

The seed is synthetic only: about 10k jobs, 30k candidate profiles, 50 employers
(10 unverified), 101 employer members and 25k applications. No real people, no phone
numbers. Reload it any time with `pnpm exec supabase db reset`.

## Commands

| Command | What it does |
| --- | --- |
| `pnpm dev` | Run the app in development |
| `pnpm build` / `pnpm start` | Production build and server |
| `pnpm lint` / `pnpm typecheck` | Static checks (typecheck generates Next route types first) |
| `pnpm test` | Unit tests (Vitest, `tests/unit/`, `lib/**/*.test.ts`) |
| `pnpm test:db` | SQL and RLS tests (pgTAP, `supabase/tests/`) against the local stack |
| `pnpm test:e2e` | Playwright smoke: both locales, 1440px desktop and 360px phone. Builds and serves the app on port 3200; set `E2E_BASE_URL` to test a running server instead. First run: `pnpm exec playwright install chromium` |
| `pnpm db:types` | Regenerate `lib/db/database.types.ts` from the local database. CI fails if it is stale |

After changing a migration: `pnpm exec supabase db reset && pnpm test:db && pnpm db:types`.

### Without Docker

If Docker isn't available, a plain Postgres 17 with pgvector and pgTAP can stand in
for the database tests. `scripts/db/test-local.sh` builds a scratch database from the
migrations, with a small shim for Supabase's roles and `auth` schema, then runs the
pgTAP files:

```sh
PGPORT=5432 pnpm test:db:local --seed
DB_URL=postgresql://postgres@localhost:5432/jobnet_test pnpm db:types
```

This is a convenience only; CI uses the real Supabase stack.

## CI

`.github/workflows/ci.yml` runs on every push to `main` and every pull request, in
three parallel jobs: lint + typecheck + unit; database (start Supabase, migrations,
seed, pgTAP, generated-types drift); Playwright smoke.

## Layout

```
app/[locale]/        pages, per locale (ar, en); proxy.ts picks the locale
components/          shared UI (components/ui = shadcn)
i18n/                routing and request config for next-intl
messages/            UI strings, ar.json and en.json (every string in both)
lib/env/             validated environment (public and server-only)
lib/db/              typed Supabase clients: browser, server, admin (server-only)
lib/ai/              AI providers; embeddings is a local fake for now
supabase/            migrations, seed, pgTAP tests, CLI config
tests/unit, tests/e2e
docs/                brief, plans, decisions, progress, reviews, design tokens
```

## Rules that matter

Secrets live in `.env.local` only. `SUPABASE_SECRET_KEY` is for server code alone.
Every table has RLS on. Synthetic data only until the data-protection gate. The full
list is in [`CLAUDE.md`](CLAUDE.md).
