import crypto from "node:crypto";
import { getDb, nowIso } from "./index";
import type { ApplicationPack, ApplicationRow, ApplicationStatus } from "../types";

export function rowToApplication(r: Record<string, unknown>): ApplicationRow {
  let pack: ApplicationPack;
  try {
    pack = JSON.parse(r.pack_json as string);
  } catch {
    pack = null as unknown as ApplicationPack;
  }
  const { pack_json: _omit, ...rest } = r;
  void _omit;
  return { ...(rest as unknown as ApplicationRow), pack };
}

export function getApplication(id: string): ApplicationRow | null {
  const r = getDb().prepare("SELECT * FROM applications WHERE id = ?").get(id) as Record<string, unknown> | undefined;
  return r ? rowToApplication(r) : null;
}

export function getApplicationByJob(job_id: string): ApplicationRow | null {
  const r = getDb().prepare("SELECT * FROM applications WHERE job_id = ?").get(job_id) as Record<string, unknown> | undefined;
  return r ? rowToApplication(r) : null;
}

/** Any application for this same posting, found by company+ATS id or by URL hash (never apply twice). */
export function findApplicationForPosting(p: { company_key: string; ats_job_id: string; url_hash: string }): ApplicationRow | null {
  const r = getDb()
    .prepare("SELECT * FROM applications WHERE (company_key = ? AND ats_job_id = ?) OR url_hash = ? LIMIT 1")
    .get(p.company_key, p.ats_job_id, p.url_hash) as Record<string, unknown> | undefined;
  return r ? rowToApplication(r) : null;
}

export function insertApplication(a: {
  job_id: string;
  company_key: string;
  ats_job_id: string;
  url_hash: string;
  employment_type: string | null;
  resume_id: string | null;
  contact_email: string;
  pack: ApplicationPack;
}): ApplicationRow {
  const id = crypto.randomUUID();
  const now = nowIso();
  getDb()
    .prepare(
      `INSERT INTO applications (id, job_id, company_key, ats_job_id, url_hash, employment_type, status, resume_id, contact_email, pack_json, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, 'approval_pending', ?, ?, ?, ?, ?)`,
    )
    .run(id, a.job_id, a.company_key, a.ats_job_id, a.url_hash, a.employment_type, a.resume_id, a.contact_email, JSON.stringify(a.pack), now, now);
  return getApplication(id)!;
}

export function resetApplicationPack(id: string, resume_id: string | null, contact_email: string, pack: ApplicationPack): void {
  getDb()
    .prepare("UPDATE applications SET status='approval_pending', resume_id=?, contact_email=?, pack_json=?, approved_at=NULL, opened_at=NULL, updated_at=? WHERE id=?")
    .run(resume_id, contact_email, JSON.stringify(pack), nowIso(), id);
}

export function setApplicationStatus(id: string, status: ApplicationStatus, extra: { approved_at?: string; applied_at?: string } = {}): void {
  getDb()
    .prepare("UPDATE applications SET status=?, approved_at=COALESCE(?, approved_at), applied_at=COALESCE(?, applied_at), updated_at=? WHERE id=?")
    .run(status, extra.approved_at ?? null, extra.applied_at ?? null, nowIso(), id);
}

export function markApplicationOpened(id: string): void {
  getDb().prepare("UPDATE applications SET opened_at=COALESCE(opened_at, ?), updated_at=? WHERE id=?").run(nowIso(), nowIso(), id);
}

export interface ApplicationListItem extends ApplicationRow {
  company: string;
  title: string;
  location: string;
  url: string;
}

export function listApplications(status?: string): ApplicationListItem[] {
  const sql = `SELECT a.*, j.company, j.title, j.location, j.url FROM applications a JOIN jobs j ON j.id = a.job_id
    ${status ? "WHERE a.status = ?" : ""} ORDER BY a.updated_at DESC`;
  const rows = (status ? getDb().prepare(sql).all(status) : getDb().prepare(sql).all()) as Record<string, unknown>[];
  return rows.map((r) => {
    const { company, title, location, url, ...rest } = r;
    return { ...rowToApplication(rest), company, title, location, url } as ApplicationListItem;
  });
}

export function applicationStatusCounts(): Record<string, number> {
  const rows = getDb().prepare("SELECT status, COUNT(*) c FROM applications GROUP BY status").all() as { status: string; c: number }[];
  return Object.fromEntries(rows.map((r) => [r.status, r.c]));
}

/** Applications created on the given UTC day (prepared or applied; withdrawn ones do not count). */
export function applicationsCreatedSince(sinceIso: string): { total: number; internships: number } {
  const r = getDb()
    .prepare(
      `SELECT COUNT(*) total, COALESCE(SUM(CASE WHEN employment_type='internship' THEN 1 ELSE 0 END),0) internships
       FROM applications WHERE created_at >= ? AND status <> 'withdrawn'`,
    )
    .get(sinceIso) as { total: number; internships: number };
  return r;
}

export function countApplied(): number {
  return (getDb().prepare("SELECT COUNT(*) c FROM applications WHERE applied_at IS NOT NULL").get() as { c: number }).c;
}
