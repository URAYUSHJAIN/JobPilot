import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

// Fresh e2e database, filled by a real discover run of one real board, plus one application for the status test.
export default async function globalSetup() {
  const db = path.join(process.cwd(), "data", "e2e.db");
  for (const f of [db, `${db}-wal`, `${db}-shm`]) if (fs.existsSync(f)) fs.unlinkSync(f);
  const env = { ...process.env, JOBPILOT_DB: "data/e2e.db" };
  const tsx = path.join(process.cwd(), "node_modules", "tsx", "dist", "cli.mjs");
  execFileSync(process.execPath, [tsx, "scripts/discover.ts", "--only=groww"], { env, stdio: "inherit" });
  execFileSync(process.execPath, [tsx, "scripts/e2e-seed.ts"], { env, stdio: "inherit" });
}
