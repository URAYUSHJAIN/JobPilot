import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";

// Test 6: one real Greenhouse board and one real Lever board, stored in a temporary DB and read back.
const tmpDb = path.join(os.tmpdir(), `jobpilot-smoke-${Date.now()}.db`);
process.env.JOBPILOT_DB = tmpDb;

describe("discover smoke (test 6, real network)", () => {
  beforeAll(() => {
    if (fs.existsSync(tmpDb)) fs.unlinkSync(tmpDb);
  });

  it("fetches one Greenhouse and one Lever board, stores jobs, and reads them back from the DB", async () => {
    const { fetchGreenhouse } = await import("@/lib/ats/greenhouse");
    const { fetchLever } = await import("@/lib/ats/lever");
    const { insertJob, queryJobs } = await import("@/lib/db/jobs");
    const { getDb } = await import("@/lib/db");
    const { applyHardFilters } = await import("@/lib/filters");
    const { DEFAULT_SETTINGS } = await import("@/lib/settings-schema");

    const gh = await fetchGreenhouse("groww");
    const lv = await fetchLever("mindtickle");
    expect(gh.length).toBeGreaterThanOrEqual(1);
    expect(lv.length).toBeGreaterThanOrEqual(1);

    for (const j of [gh[0], lv[0]]) {
      const r = applyHardFilters({ ...j }, DEFAULT_SETTINGS);
      insertJob(j, {
        status: r.outcome === "reject" ? "filtered_out" : r.outcome === "salary_unknown" ? "salary_unknown" : "shortlisted",
        reason: r.reasons.join("; ") || null,
        salary_unknown: r.outcome === "salary_unknown",
        ppo_flag: j.ppo_flag,
      });
    }

    const count = (getDb().prepare("SELECT COUNT(*) c FROM jobs").get() as { c: number }).c;
    expect(count).toBe(2);
    const { rows } = queryJobs({ limit: 10 });
    expect(rows.map((r) => r.ats_provider).sort()).toEqual(["greenhouse", "lever"]);
    expect(rows.every((r) => r.url.startsWith("http"))).toBe(true);
  });
});
