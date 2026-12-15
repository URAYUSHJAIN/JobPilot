Read CLAUDE.md, docs/SPEC.md, docs/DESIGN.md, docs/TESTING.md and docs/PHASES.md.

Build P0 and P1 only.

1. Scaffold Next.js (App Router, TypeScript, Tailwind, shadcn/ui) in this folder.
2. Create the Supabase schema as SQL migrations: jobs, applications, resumes, settings, activity_log (append-only).
3. Implement `npm run discover`: read config/companies.json, fetch Greenhouse and Lever public feeds, normalize to the job record, dedupe, apply hard filters from settings, store results, and log every decision.
4. Build the Dashboard, Jobs, and Settings pages in the white minimal style from docs/DESIGN.md. All numbers come from the DB. Include the Pause button and the contact email field.
5. Add a simple single-password gate via env.
6. Write tests 1, 2, 4, 6 and 7 from docs/TESTING.md.

Rules: show me your plan and the file list first and wait for my OK. No mock jobs. No LLM calls yet. Stop when `npm test` is green and I can see real jobs in the portal.
