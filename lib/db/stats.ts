import { getDb } from "./index";

/** Dashboard numbers. All come from the DB. */
export function dashboardCounts(minScore: number) {
  const db = getDb();
  const one = (sql: string, ...args: unknown[]) => (db.prepare(sql).get(...args) as { c: number }).c;
  return {
    discovered: one("SELECT COUNT(*) c FROM jobs"),
    matched: one("SELECT COUNT(*) c FROM jobs WHERE score >= ? AND status IN ('matched','salary_unknown')", minScore),
    applied: one("SELECT COUNT(*) c FROM applications WHERE applied_at IS NOT NULL"),
    pending: one("SELECT COUNT(*) c FROM applications WHERE status IN ('approval_pending','ready_to_apply')"),
    interviews: one("SELECT COUNT(*) c FROM applications WHERE status IN ('interview','assessment','recruiter_contacted')"),
    rejections: one("SELECT COUNT(*) c FROM applications WHERE status = 'rejected'"),
  };
}
