import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";
import { loadEnv } from "../env";

type Db = Database.Database;

const g = globalThis as unknown as { __jobpilotDb?: { db: Db; file: string } };

export function dbFile(): string {
  loadEnv();
  return process.env.JOBPILOT_DB ?? path.join(process.cwd(), "data", "jobpilot.db");
}

function migrate(db: Db): void {
  db.exec("CREATE TABLE IF NOT EXISTS _migrations (name TEXT PRIMARY KEY, applied_at TEXT NOT NULL)");
  const dir = path.join(process.cwd(), "db", "migrations");
  const files = fs.readdirSync(dir).filter((f) => f.endsWith(".sql")).sort();
  const done = new Set((db.prepare("SELECT name FROM _migrations").all() as { name: string }[]).map((r) => r.name));
  for (const f of files) {
    if (done.has(f)) continue;
    const sql = fs.readFileSync(path.join(dir, f), "utf8");
    db.transaction(() => {
      db.exec(sql);
      db.prepare("INSERT INTO _migrations (name, applied_at) VALUES (?, ?)").run(f, new Date().toISOString());
    })();
  }
}

export function getDb(): Db {
  const file = dbFile();
  if (g.__jobpilotDb && g.__jobpilotDb.file === file) return g.__jobpilotDb.db;
  if (g.__jobpilotDb) g.__jobpilotDb.db.close();
  if (file !== ":memory:") fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new Database(file);
  db.pragma("journal_mode = WAL");
  db.pragma("busy_timeout = 5000");
  db.pragma("foreign_keys = ON");
  migrate(db);
  g.__jobpilotDb = { db, file };
  return db;
}

/** Test helper: drop the cached connection so the next getDb() opens a fresh DB. */
export function resetDbForTests(): void {
  if (g.__jobpilotDb) {
    g.__jobpilotDb.db.close();
    g.__jobpilotDb = undefined;
  }
}

export const nowIso = () => new Date().toISOString();
