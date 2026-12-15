import { beforeEach, describe, expect, it } from "vitest";
import { getDb, resetDbForTests } from "@/lib/db";
import { insertJob, setJobScore, getJob } from "@/lib/db/jobs";
import { listActivity } from "@/lib/db/activity";
import { insertApplication } from "@/lib/db/applications";
import { prepareApplication, confirmApplied, approveApplication, ApplyBlockedError } from "@/lib/pack";
import { addMasterResume } from "@/lib/db/resumes";
import { fingerprint, normalizeKey, urlHash } from "@/lib/dedupe";
import type { NormalizedJob } from "@/lib/types";

function job(): NormalizedJob {
  const url = "https://boards.greenhouse.io/acme/jobs/9?utm_source=x";
  return {
    company: "Acme", company_key: normalizeKey("Acme"), company_slug: "acme", ats_provider: "greenhouse", ats_job_id: "9",
    title: "Backend Engineer", description: "Build APIs.", location: "Bengaluru", employment_type: "full_time",
    experience_text: null, experience_min_years: null, compensation_text: null, comp_min_lpa: 20, comp_max_lpa: 24,
    posted_at: null, deadline: null, url, apply_url: url, url_hash: urlHash(url), fingerprint: fingerprint("Acme", "Backend Engineer", "Bengaluru"),
    source: "greenhouse:acme", ppo_flag: false,
  };
}

beforeEach(() => {
  resetDbForTests();
  process.env.CONTACT_EMAIL = "test@example.com";
  const j = insertJob(job(), { status: "shortlisted", reason: null, salary_unknown: false, ppo_flag: false });
  setJobScore(j.id, { score: 82, breakdown: { skills: 25, experience: 15, role: 17, projects: 10, location: 10, type: 5 }, matched: ["TypeScript"], missing_mandatory: [], missing_optional: [], reasons: ["ok"], recommendation: "apply", status: "matched", status_reason: null });
  addMasterResume({ filename: "resume.pdf", stored_path: "data/resumes/x.pdf", mime: "application/pdf", size_bytes: 10, sha256: "abc" });
});

const jobId = (): string => (getDb().prepare("SELECT id FROM jobs LIMIT 1").get() as { id: string }).id;

describe("never apply twice (test 3)", () => {
  it("a second prepare for the same job is blocked and logged", async () => {
    const id = jobId();
    const first = await prepareApplication(id, { fetchQuestions: async () => [] });
    await expect(prepareApplication(id, { fetchQuestions: async () => [] })).rejects.toMatchObject({ code: "already_applied", applicationId: first.id });
    const blocked = listActivity({ kind: "apply.blocked" });
    expect(blocked.length).toBeGreaterThanOrEqual(1);
  });

  it("the same posting from a second source is blocked by URL hash", async () => {
    const id = jobId();
    await prepareApplication(id, { fetchQuestions: async () => [] });
    expect(() =>
      insertApplication({ job_id: id, company_key: "acme", ats_job_id: "other-id", url_hash: job().url_hash, employment_type: "full_time", resume_id: null, contact_email: "x", pack: {} as never }),
    ).toThrow(/UNIQUE/);
  });

  it("confirming twice is blocked and logged; approval is required before confirm", async () => {
    const id = jobId();
    const app = await prepareApplication(id, { fetchQuestions: async () => [] });
    expect(() => confirmApplied(app.id)).toThrow(ApplyBlockedError);
    approveApplication(app.id);
    expect(confirmApplied(app.id).status).toBe("applied");
    expect(() => confirmApplied(app.id)).toThrow(/already marked applied/);
    expect(listActivity({ kind: "apply.blocked" }).some((r) => /already marked applied/.test(r.message))).toBe(true);
    expect(getJob(id)!.status).toBe("applied");
  });

  it("never auto-submits: prepare leaves the job unapplied", async () => {
    const id = jobId();
    await prepareApplication(id, { fetchQuestions: async () => [] });
    expect(getJob(id)!.status).toBe("approval_pending");
  });
});
