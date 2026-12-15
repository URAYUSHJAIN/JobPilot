import { getDb, nowIso } from "./index";
import type { ActivityRow } from "../types";

export interface LogInput {
  kind: string;
  message: string;
  actor?: "system" | "discover" | "evaluate" | "user";
  job_id?: string | null;
  application_id?: string | null;
  data?: unknown;
}

/** Append-only (enforced by triggers in the schema). */
export function logActivity(e: LogInput): void {
  getDb()
    .prepare("INSERT INTO activity_log (ts, kind, actor, job_id, application_id, message, data) VALUES (?, ?, ?, ?, ?, ?, ?)")
    .run(nowIso(), e.kind, e.actor ?? "system", e.job_id ?? null, e.application_id ?? null, e.message, e.data === undefined ? null : JSON.stringify(e.data));
}

export function activityExists(kind: string, message: string): boolean {
  return !!getDb().prepare("SELECT 1 FROM activity_log WHERE kind = ? AND message = ? LIMIT 1").get(kind, message);
}

function parse(r: Record<string, unknown>): ActivityRow {
  return { ...(r as unknown as ActivityRow), data: r.data ? safeJson(r.data as string) : null };
}

function safeJson(s: string): unknown {
  try {
    return JSON.parse(s);
  } catch {
    return s;
  }
}

export function listActivity(opts: { kind?: string; job_id?: string; limit?: number; offset?: number } = {}): ActivityRow[] {
  const where: string[] = [];
  const args: unknown[] = [];
  if (opts.kind) { where.push("kind = ?"); args.push(opts.kind); }
  if (opts.job_id) { where.push("job_id = ?"); args.push(opts.job_id); }
  const sql = `SELECT * FROM activity_log ${where.length ? "WHERE " + where.join(" AND ") : ""} ORDER BY id DESC LIMIT ? OFFSET ?`;
  return (getDb().prepare(sql).all(...args, opts.limit ?? 200, opts.offset ?? 0) as Record<string, unknown>[]).map(parse);
}

export function activityKinds(): string[] {
  return (getDb().prepare("SELECT DISTINCT kind FROM activity_log ORDER BY kind").all() as { kind: string }[]).map((r) => r.kind);
}

export function countActivitySince(kind: string, sinceIso: string): number {
  return (getDb().prepare("SELECT COUNT(*) c FROM activity_log WHERE kind = ? AND ts >= ?").get(kind, sinceIso) as { c: number }).c;
}
