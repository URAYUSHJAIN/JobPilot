# TESTING (minimum set)

Use Vitest. Add one Playwright smoke test. Do not write more until the phase needs it.

## Must-have unit tests (no network, no LLM)
1. `filters.test.ts`: reject "Data Analyst", reject "5+ years", reject 12 LPA full-time, `salary_unknown` for no salary, keep a PPO internship for review, reject Delhi when other cities are disabled, accept Remote.
2. `dedupe.test.ts`: same job from two sources yields one record; the same URL with a tracking param yields one record.
3. `idempotency.test.ts`: a second apply for the same job is blocked and logged.
4. `status.test.ts`: only allowed status transitions are accepted.
5. `llm-schema.test.ts`: malformed LLM JSON retries once, then `needs_review`.

## Integration smoke (real network, run manually)
6. `discover.smoke.ts`: fetch one real Greenhouse board and one Lever board, store at least 1 job, and verify it shows in the DB.

## E2E smoke (Playwright, 1 test)
7. Open /jobs, see at least 1 row from the DB, change an application status, reload, and confirm it persisted.

## Phase 5 only
8. `email-classifier.test.ts`: 10 fixture emails mapped to expected labels.

## Done means
`npm test` is green and the smoke tests pass before a phase is reported complete.
