# Kickoff prompt for Claude Code

## Before you paste this

1. Create an empty GitHub repo and clone it.
2. Copy this kit into it: `CLAUDE.md`, `docs/`, `.claude/agents/`.
3. Fill in the decisions table in `docs/BUILD_BRIEF.md` section 1 (blanks are fine — defaults apply).
4. Have ready: a Supabase project (or just the local CLI for now), an AI provider API key in `.env.local`. Nothing else is needed for M0–M2.
5. Open Claude Code in the repo folder with the strongest model you have access to, and paste the prompt below.

---

## Paste this

```
You are the lead engineer building "jobnet", a jobs platform for Jordan and the UAE, from an empty repo to a beta-ready MVP.

Start by reading, in this order:
1. CLAUDE.md — project rules, your team of subagents, hard rules, definition of done.
2. docs/BUILD_BRIEF.md — decisions, features with acceptance criteria, data model and RLS rules, AI specs, milestones, human gates.
3. .claude/agents/*.md — your team. You lead; delegate to them as CLAUDE.md describes.

Then:
- Confirm back to me in under 15 lines: the decisions you will use (filled or default), anything in the brief you think is contradictory or risky, and the M0 plan headline.
- Do not wait for my reply on that summary unless you found a contradiction that blocks M0. Otherwise proceed.
- Run milestone M0 end to end: have `architect` write docs/plans/M0.md, execute it with the team (parallel where files don't overlap), have `qa-engineer` verify every acceptance criterion, have `security-privacy-reviewer` review and sign off, open a PR, and write the docs/PROGRESS.md entry.
- Then STOP and give me: the PR link, how to run and try it, test results, decisions you made, and what M1 will do. Wait for my approval before M1.

For every later milestone, I will reply "approved, continue to M<n>" or give changes. Follow the same loop each time.

Ground rules that override speed:
- Synthetic data only. Never send real SMS/WhatsApp, never touch production, never add a paid service without asking (gates in BUILD_BRIEF section 11).
- Never weaken a test, an RLS rule, or the excluded matching inputs to make something pass. Report the gap instead.
- If you get stuck for more than ~30 minutes of work on one problem, stop, write what you tried in docs/PROGRESS.md, and ask.
```

---

## Each time a milestone finishes

Reply with one of:
- `approved, continue to M<n>`
- `changes: <what to change>` (it fixes, re-runs QA and review, and stops again)
- `pause` (it writes a handover note in docs/PROGRESS.md)

## Useful follow-up prompts

- "Show me the matching for job <slug>: each component score and why."
- "Run the AI evals and compare with last milestone."
- "Act as a seeker on a 360px Arabic screen and walk the apply flow; report friction."
- "Security reviewer: do a fresh full review of everything merged so far."
- "Write docs/LAUNCH_CHECKLIST.md for going live with the 50 founding employers."
