# JobPilot

Personal, single-user job search agent for Ayush Jain. Not a SaaS. Read docs/SPEC.md, docs/DESIGN.md, docs/TESTING.md before building anything.

## Stack
- Next.js (App Router) + TypeScript + Tailwind + shadcn/ui
- Supabase Postgres + Storage (resumes)
- Vitest for tests, one Playwright smoke test
- Scheduling for non-LLM steps: GitHub Actions cron or Vercel cron
- NO n8n and NO OpenAI. Do not add them.

## LLM rule (important)
There is NO Anthropic API key. LLM work goes through `lib/llm.ts`:
`complete<T>(prompt: string, schema: ZodSchema<T>): Promise<T>`
- Default implementation spawns Claude Code headless (`claude -p --output-format json`) using the logged-in subscription.
- Keep an `ApiKeyLLM` stub behind the same interface for later. Never call a model from anywhere else.
- Always validate LLM output with zod. On invalid JSON: retry once, then mark the job `needs_review`.

## Hard rules (never violate)
1. Never fabricate skills, employers, dates, salary, or answers to application questions.
2. Never apply twice to the same job (unique key: company + ats_job_id, plus URL hash).
3. Never apply to excluded roles. Hard filters override match score.
4. Never submit without explicit approval while `mode = assisted` (default).
5. Never attest work authorization, sponsorship, or legal declarations. Pause and ask.
6. Never scrape LinkedIn. Respect ToS and robots. Use public feeds only.
7. Secrets only in env vars, server-side. Never in client code or git.
8. Every filter decision, score, and submission attempt is written to `activity_log` (append-only).
9. Dashboard numbers come from the DB only. No mock data in the app.
10. Emergency pause: `settings.paused = true` stops all workers immediately.

## Commands
- `npm run dev`: portal
- `npm run discover`: fetch jobs, normalize, dedupe, filter, store
- `npm run evaluate`: LLM-score shortlisted jobs
- `npm test`: Vitest
- `npm run test:e2e`: Playwright smoke

## Working style
Plan first and list files to create. Make small changes. Run `npm test` after each step. Ask before adding a dependency or integration. Stop at the end of each phase in docs/PHASES.md and wait for review.
