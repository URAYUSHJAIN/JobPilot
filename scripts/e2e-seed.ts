// Test helper, used only by the Playwright setup on data/e2e.db. Creates one application in the "applied" state.
import { getDb } from "../lib/db";
import { insertApplication, setApplicationStatus } from "../lib/db/applications";
import { getSettings } from "../lib/db/settings";

const job = getDb().prepare("SELECT * FROM jobs ORDER BY discovered_at LIMIT 1").get() as Record<string, string> | undefined;
if (!job) throw new Error("e2e seed: discover stored no jobs");
const app = insertApplication({
  job_id: job.id,
  company_key: job.company_key,
  ats_job_id: job.ats_job_id,
  url_hash: job.url_hash,
  employment_type: job.employment_type,
  resume_id: null,
  contact_email: "e2e@example.com",
  pack: {
    built_at: new Date().toISOString(),
    job: { id: job.id, company: job.company, title: job.title, location: job.location, url: job.url, apply_url: job.url },
    contact_email: "e2e@example.com",
    candidate: { name: "E2E", links: {} },
    resume: null,
    answers: [],
    questions_note: "e2e fixture",
    warnings: [],
  },
});
setApplicationStatus(app.id, "applied", { applied_at: new Date().toISOString() });
console.log(`seeded application ${app.id} (min score ${getSettings().min_score})`);
