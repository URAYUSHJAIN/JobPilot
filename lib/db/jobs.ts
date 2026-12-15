import crypto from "node:crypto";
import { getDb, nowIso } from "./index";
import type { JobRow, JobStatus, NormalizedJob, ScoreBreakdown } from "../types";

function parseJson<T>(s: unknown, fallback: T): T {
  if (typeof s !== "string") return fallback;
  try {
    return JSON.parse(s) as T;
  } catch {
    return fallback;
  }
}

export function rowToJob(r: Record<string, unknown>): JobRow {
  return {
    ...(r as unknown as JobRow),
    ppo_flag: !!r.ppo_flag,
    salary_unknown: !!r.salary_unknown,
    salary_verified: !!r.salary_verified,
    pay_checked: !!r.pay_checked,
    score_breakdown: parseJson<ScoreBreakdown | null>(r.score_breakdown, null),
    matched_skills: parseJson<string[]>(r.matched_skills, []),
    missing_mandatory: parseJson<string[]>(r.missing_mandatory, []),
    missing_optional: parseJson<string[]>(r.missing_optional, []),
    reasons: parseJson<string[]>(r.reasons, []),
  };
}

export function contentHash(j: NormalizedJob): string {
  return crypto
    .createHash("sha1")
    .update([j.title, j.location, j.description, j.compensation_text ?? "", j.employment_type].join("\u0001"))
    .digest("hex");
}

export interface FilterOutcome {
  status: JobStatus;
  reason: string | null;
  salary_unknown: boolean;
  ppo_flag: boolean;
}

export function insertJob(j: NormalizedJob, o: FilterOutcome): JobRow {
  const id = crypto.randomUUID();
  const now = nowIso();
  getDb()
    .prepare(
      `INSERT INTO jobs (id, company, company_key, company_slug, ats_provider, ats_job_id, title, description, location, employment_type,
        experience_text, experience_min_years, compensation_text, comp_min_lpa, comp_max_lpa, posted_at, deadline, url, apply_url, url_hash,
        fingerprint, source, discovered_at, last_seen_at, content_hash, status, status_reason, ppo_flag, salary_unknown, pay_checked)
       VALUES (@id, @company, @company_key, @company_slug, @ats_provider, @ats_job_id, @title, @description, @location, @employment_type,
        @experience_text, @experience_min_years, @compensation_text, @comp_min_lpa, @comp_max_lpa, @posted_at, @deadline, @url, @apply_url, @url_hash,
        @fingerprint, @source, @now, @now, @content_hash, @status, @status_reason, @ppo_flag, @salary_unknown, @pay_checked)`,
    )
    .run({
      ...j,
      id,
      now,
      content_hash: contentHash(j),
      status: o.status,
      status_reason: o.reason,
      ppo_flag: o.ppo_flag ? 1 : 0,
      salary_unknown: o.salary_unknown ? 1 : 0,
      pay_checked: j.ats_provider === "greenhouse" ? 0 : 1,
    });
  return getJob(id)!;
}

export function getJob(id: string): JobRow | null {
  const r = getDb().prepare("SELECT * FROM jobs WHERE id = ?").get(id) as Record<string, unknown> | undefined;
  return r ? rowToJob(r) : null;
}

export function findJobByKey(company_key: string, ats_job_id: string): JobRow | null {
  const r = getDb().prepare("SELECT * FROM jobs WHERE company_key = ? AND ats_job_id = ?").get(company_key, ats_job_id) as Record<string, unknown> | undefined;
  return r ? rowToJob(r) : null;
}

/** An existing job that is the same posting under a different ATS id: same URL hash, or same company+title+location. */
export function findDuplicate(j: Pick<NormalizedJob, "company_key" | "ats_job_id" | "url_hash" | "fingerprint">): JobRow | null {
  const r = getDb()
    .prepare("SELECT * FROM jobs WHERE NOT (company_key = ? AND ats_job_id = ?) AND (url_hash = ? OR fingerprint = ?) LIMIT 1")
    .get(j.company_key, j.ats_job_id, j.url_hash, j.fingerprint) as Record<string, unknown> | undefined;
  return r ? rowToJob(r) : null;
}

export function touchJob(id: string): void {
  getDb().prepare("UPDATE jobs SET last_seen_at = ? WHERE id = ?").run(nowIso(), id);
}

export function updateJobContent(id: string, j: NormalizedJob): void {
  getDb()
    .prepare(
      `UPDATE jobs SET title=@title, description=@description, location=@location, employment_type=@employment_type,
        experience_text=@experience_text, experience_min_years=@experience_min_years, compensation_text=@compensation_text,
        comp_min_lpa=@comp_min_lpa, comp_max_lpa=@comp_max_lpa, posted_at=@posted_at, url=@url, apply_url=@apply_url,
        url_hash=@url_hash, fingerprint=@fingerprint, content_hash=@content_hash, last_seen_at=@now WHERE id=@id`,
    )
    .run({ ...j, id, content_hash: contentHash(j), now: nowIso() });
}

export function setJobFilterOutcome(id: string, o: FilterOutcome): void {
  getDb()
    .prepare("UPDATE jobs SET status=?, status_reason=?, ppo_flag=?, salary_unknown=? WHERE id=?")
    .run(o.status, o.reason, o.ppo_flag ? 1 : 0, o.salary_unknown ? 1 : 0, id);
}

export function setJobStatus(id: string, status: JobStatus, reason: string | null = null): void {
  getDb().prepare("UPDATE jobs SET status=?, status_reason=? WHERE id=?").run(status, reason, id);
}

export function setJobScore(
  id: string,
  s: { score: number; breakdown: ScoreBreakdown; matched: string[]; missing_mandatory: string[]; missing_optional: string[]; reasons: string[]; recommendation: string; status: JobStatus; status_reason: string | null },
): void {
  getDb()
    .prepare(
      `UPDATE jobs SET score=?, score_breakdown=?, matched_skills=?, missing_mandatory=?, missing_optional=?, reasons=?,
        recommendation=?, evaluated_at=?, eval_error=NULL, status=?, status_reason=? WHERE id=?`,
    )
    .run(s.score, JSON.stringify(s.breakdown), JSON.stringify(s.matched), JSON.stringify(s.missing_mandatory), JSON.stringify(s.missing_optional),
      JSON.stringify(s.reasons), s.recommendation, nowIso(), s.status, s.status_reason, id);
}

export function setJobEvalError(id: string, error: string): void {
  getDb().prepare("UPDATE jobs SET status='needs_review', status_reason='llm_invalid_output', eval_error=?, evaluated_at=? WHERE id=?").run(error, nowIso(), id);
}

/** Put a needs_review job back into the evaluation queue. */
export function requeueJob(id: string): void {
  getDb().prepare("UPDATE jobs SET status = CASE WHEN salary_unknown = 1 THEN 'salary_unknown' ELSE 'shortlisted' END, status_reason=NULL, eval_error=NULL, score=NULL WHERE id=? AND status='needs_review'").run(id);
}

export function jobsToEvaluate(limit: number): JobRow[] {
  const rows = getDb()
    .prepare("SELECT * FROM jobs WHERE status IN ('shortlisted','salary_unknown') AND score IS NULL ORDER BY discovered_at DESC LIMIT ?")
    .all(limit) as Record<string, unknown>[];
  return rows.map(rowToJob);
}

export function countJobsToEvaluate(): number {
  return (getDb().prepare("SELECT COUNT(*) c FROM jobs WHERE status IN ('shortlisted','salary_unknown') AND score IS NULL").get() as { c: number }).c;
}

export const JOB_SORT_COLUMNS = ["score", "company", "title", "location", "comp_max_lpa", "employment_type", "status", "discovered_at"] as const;

export interface JobQuery {
  q?: string;
  status?: string;
  type?: string;
  minScore?: number;
  sort?: string;
  dir?: "asc" | "desc";
  limit?: number;
  offset?: number;
}

export function queryJobs(q: JobQuery): { rows: JobRow[]; total: number } {
  const where: string[] = [];
  const args: unknown[] = [];
  if (q.q) {
    where.push("(company LIKE ? OR title LIKE ? OR location LIKE ?)");
    const like = `%${q.q}%`;
    args.push(like, like, like);
  }
  if (q.status) { where.push("status = ?"); args.push(q.status); }
  if (q.type) { where.push("employment_type = ?"); args.push(q.type); }
  if (q.minScore != null && !Number.isNaN(q.minScore)) { where.push("score >= ?"); args.push(q.minScore); }
  const sort = (JOB_SORT_COLUMNS as readonly string[]).includes(q.sort ?? "") ? q.sort! : "discovered_at";
  const dir = q.dir === "asc" ? "ASC" : "DESC";
  const w = where.length ? "WHERE " + where.join(" AND ") : "";
  const db = getDb();
  const total = (db.prepare(`SELECT COUNT(*) c FROM jobs ${w}`).get(...args) as { c: number }).c;
  // NULLs (unscored) always last.
  const rows = db
    .prepare(`SELECT * FROM jobs ${w} ORDER BY ${sort} IS NULL, ${sort} ${dir}, discovered_at DESC LIMIT ? OFFSET ?`)
    .all(...args, q.limit ?? 100, q.offset ?? 0) as Record<string, unknown>[];
  return { rows: rows.map(rowToJob), total };
}

export function jobStatusCounts(): Record<string, number> {
  const rows = getDb().prepare("SELECT status, COUNT(*) c FROM jobs GROUP BY status").all() as { status: string; c: number }[];
  return Object.fromEntries(rows.map((r) => [r.status, r.c]));
}

export function countJobs(): number {
  return (getDb().prepare("SELECT COUNT(*) c FROM jobs").get() as { c: number }).c;
}

