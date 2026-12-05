# Launch checklist

Settings and steps that must be done on the production project before launch.
Completed fully in M8 (BUILD_BRIEF section 9); items are added as milestones find them.

## Supabase (production project)

- [ ] **Password sign-in disabled (trigger).** Migration `20261205100000_no_passwords`
  makes `auth.users` refuse any non-empty password, so the advisor's "Leaked password
  protection" WARN (Pro plan only) does not apply. On production: confirm the trigger
  `refuse_password` exists on `auth.users`, email and SMS `enable_confirmations` are on,
  and note the advisor WARN as accepted for this reason.
- [ ] Remove the synthetic seed: production gets migrations only, never `seed.sql`
  (it includes a seeded admin account).
