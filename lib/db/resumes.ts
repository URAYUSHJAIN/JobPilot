import crypto from "node:crypto";
import { getDb, nowIso } from "./index";

export interface ResumeRow {
  id: string;
  label: string;
  filename: string;
  stored_path: string;
  mime: string | null;
  size_bytes: number;
  sha256: string;
  is_master: boolean;
  created_at: string;
}

const toRow = (r: Record<string, unknown>): ResumeRow => ({ ...(r as unknown as ResumeRow), is_master: !!r.is_master });

export function listResumes(): ResumeRow[] {
  return (getDb().prepare("SELECT * FROM resumes ORDER BY created_at DESC").all() as Record<string, unknown>[]).map(toRow);
}

export function getMasterResume(): ResumeRow | null {
  const r = getDb().prepare("SELECT * FROM resumes WHERE is_master = 1 ORDER BY created_at DESC LIMIT 1").get() as Record<string, unknown> | undefined;
  return r ? toRow(r) : null;
}

export function getResume(id: string): ResumeRow | null {
  const r = getDb().prepare("SELECT * FROM resumes WHERE id = ?").get(id) as Record<string, unknown> | undefined;
  return r ? toRow(r) : null;
}

/** A new upload becomes the master; earlier files stay on disk and in the table (never modified). */
export function addMasterResume(r: { filename: string; stored_path: string; mime: string | null; size_bytes: number; sha256: string }): ResumeRow {
  const id = crypto.randomUUID();
  const db = getDb();
  db.transaction(() => {
    db.prepare("UPDATE resumes SET is_master = 0").run();
    db.prepare("INSERT INTO resumes (id, label, filename, stored_path, mime, size_bytes, sha256, is_master, created_at) VALUES (?, 'master', ?, ?, ?, ?, ?, 1, ?)")
      .run(id, r.filename, r.stored_path, r.mime, r.size_bytes, r.sha256, nowIso());
  })();
  return getResume(id)!;
}
