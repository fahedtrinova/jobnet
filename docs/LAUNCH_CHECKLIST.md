# Launch checklist

Settings and steps that must be done on the production project before launch.
Completed fully in M8 (BUILD_BRIEF section 9); items are added as milestones find them.

## Supabase (production project)

- [ ] **Leaked password protection.** Supabase advisor WARN on jobnet-dev (2026-12-04).
  It needs the Pro plan, and jobnet signs in by phone code, not password, so it is
  skipped in dev. On production: enable it if any password sign-in exists, otherwise
  record that password sign-in is disabled.
- [ ] Remove the synthetic seed: production gets migrations only, never `seed.sql`
  (it includes a seeded admin account).
