# JobPilot

A personal, single-user job search assistant. It finds jobs on public Greenhouse and Lever boards, filters them with hard rules, scores them with Claude Code on your own subscription, and prepares application packs. **It never submits an application for you.** You approve, open the company's apply page, submit it yourself, and then confirm.

Not a SaaS. No API keys. Local SQLite database.

## Requirements

- Node.js 22 or newer
- [Claude Code](https://claude.com/claude-code) installed, with `claude` on your PATH, then run `claude` once and type `/login`
- Windows, macOS or Linux

## Setup

```bash
npm install
cp .env.example .env.local     # Windows: copy .env.example .env.local
```

Edit `.env.local`:

| Variable | Required | Purpose |
|---|---|---|
| `CONTACT_EMAIL` | yes | Shown and used on every application pack |
| `APP_PASSWORD` | yes | Single password for the portal. The app refuses to run without it |
| `CLAUDE_BIN` | no | Full path to `claude` if it is not on PATH |
| `JOBPILOT_DB` | no | Database file (default `data/jobpilot.db`) |

Then start the portal:

```bash
npm run dev          # http://localhost:3000
```

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Portal |
| `npm run discover` | Fetch configured boards, dedupe, apply hard filters, store, log every decision |
| `npm run evaluate` | Score jobs that passed filters through `claude -p` (one call per job) |
| `npm test` | Unit tests 1–5 from `docs/TESTING.md`. Offline |
| `npm run test:smoke` | Test 6: one real Greenhouse and one real Lever board, real network |
| `npm run test:e2e` | Test 7: Playwright against `data/e2e.db`, never your real database |
| `npm run verify-companies` | Check every configured board. Add `-- --prune` to remove failing ones |

The Dashboard, Jobs and Settings pages have Run buttons for discover and evaluate. They show live progress.

## How it works

1. **Discover.** Reads `config/companies.json`, fetches each public feed, normalises it, and dedupes on company + ATS id, canonical URL, and company + title + location. Hard filters from `docs/SPEC.md` run before any AI call. Filters are in `lib/filters.ts`, and thresholds are editable in Settings.
2. **Evaluate.** `lib/matcher.ts` sends one job and the candidate profile (`config/candidate.json`) through `lib/llm.ts`. The reply must match a zod schema. Invalid output is retried once, then the job is marked `needs_review`.
3. **Apply (assisted).** Prepare builds a pack: resume, contact email, answers, job link. Approve → open the apply page → confirm. Only the confirm step marks a job Applied. A job can have at most one application (enforced by unique constraints and checked before every prepare).

### AI rules

- All model calls go through `lib/llm.ts`. Nothing else calls a model.
- The default adapter runs `claude -p --output-format json` with tools disabled. It removes `ANTHROPIC_API_KEY` from the child process so the call always uses your subscription.
- If `claude` is missing or not logged in, the run stops with a clear message in the portal. The app does not crash.

## Your data

- `config/candidate.json`: your profile. Items marked `verify` need checking against your resume. The matcher only credits skills listed there.
- `config/answers.json`: your own answers to recurring form questions. A field is filled only when a key here matches the question. Nothing is generated.
- `data/`: the SQLite database and uploaded resumes. Git-ignored.
- `.env.local`: secrets. Git-ignored.

Sensitive questions (work authorisation, sponsorship, legal declarations, EEO, expected salary, notice period) are never filled. They show as "You answer".

## Database

Schema: `db/migrations/*.sql`, applied in order on startup. It uses portable types (TEXT, INTEGER, REAL, JSON as text) so it can move to Supabase/Postgres later. All queries go through `lib/db/*`.

`activity_log` is append-only, enforced by triggers.

## Project layout

```
app/                 Next.js pages, server actions, API routes
  (portal)/          Dashboard, Jobs, Applications, Resumes, Settings, Logs
lib/
  ats/               Greenhouse and Lever adapters, normalisation
  db/                Repositories (the only code that writes SQL)
  filters.ts         Hard filters        dedupe.ts   Dedupe and URL canonicalisation
  llm.ts             The only AI entry point
  matcher.ts         Job-matcher prompt and scoring
  pack.ts            Prepare / approve / confirm, never-apply-twice guards
  status.ts          Allowed status transitions
scripts/             discover, evaluate, verify-companies, e2e seed
config/              companies.json, candidate.json, answers.json
db/migrations/       SQL schema
tests/, e2e/         Vitest and Playwright
docs/                SPEC, DESIGN, TESTING, PHASES
.claude/agents/      Subagent prompts. job-matcher's prompt is used by lib/matcher.ts
```

## Not yet built

Phase 3 (resume tailoring and diffs), Phase 5 (Gmail), Phase 6 (deploy). See `docs/PHASES.md`.
