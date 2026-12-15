import { beforeEach, describe, expect, it } from "vitest";
import { getDb, resetDbForTests } from "@/lib/db";
import { logActivity, listActivity } from "@/lib/db/activity";
import { getSettings, setSettings } from "@/lib/db/settings";
import { createRun, finishRun, RunAlreadyRunningError } from "@/lib/db/runs";

beforeEach(() => resetDbForTests());

describe("schema", () => {
  it("creates all required tables", () => {
    const names = (getDb().prepare("SELECT name FROM sqlite_master WHERE type='table'").all() as { name: string }[]).map((r) => r.name);
    for (const t of ["jobs", "applications", "resumes", "settings", "activity_log", "runs"]) expect(names).toContain(t);
  });

  it("activity_log is append-only", () => {
    logActivity({ kind: "test", message: "one" });
    expect(listActivity()).toHaveLength(1);
    expect(() => getDb().prepare("UPDATE activity_log SET message='x'").run()).toThrow(/append-only/);
    expect(() => getDb().prepare("DELETE FROM activity_log").run()).toThrow(/append-only/);
  });
});

describe("settings", () => {
  it("returns SPEC defaults and persists changes", () => {
    const s = getSettings();
    expect(s.min_ctc_lpa).toBe(15);
    expect(s.max_experience_years).toBe(2);
    expect(s.min_score).toBe(75);
    expect(s.paused).toBe(false);
    setSettings({ paused: true, min_score: 80 });
    expect(getSettings().paused).toBe(true);
    expect(getSettings().min_score).toBe(80);
  });
  it("rejects invalid values", () => {
    expect(() => setSettings({ min_score: 500 })).toThrow();
  });
});

describe("runs", () => {
  it("allows only one running run per kind", () => {
    const r = createRun("discover");
    expect(() => createRun("discover")).toThrow(RunAlreadyRunningError);
    expect(() => createRun("evaluate")).not.toThrow();
    finishRun(r.id, { ok: true });
    expect(() => createRun("discover")).not.toThrow();
  });
});
