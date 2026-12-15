# PHASES (stop after each for review)

**P0 Setup**: Next.js + Tailwind + shadcn, Supabase schema (jobs, applications, resumes, settings, activity_log), env, simple password gate, Vitest.
**P1 MVP (no LLM)**: Greenhouse + Lever discovery, normalize, dedupe, hard filters, Jobs and Dashboard and Settings pages with real data, pause button. Tests 1, 2, 4, 6, 7.
**P2 Matching**: `lib/llm.ts` Claude Code CLI adapter, job-matcher subagent, scores and reasons in UI. Test 5.
**P3 Resume**: upload PDF/DOCX master, extract profile, tailor, diff view, version history.
**P4 Assisted apply**: application pack, approval queue, statuses, idempotency (test 3), activity log.
**P5 Gmail**: OAuth (read, labels, drafts only), classifier, status updates, draft replies. Test 8.
**P6 Deploy**: Vercel + Supabase, cron for discovery, security review, start the 30-day campaign.
