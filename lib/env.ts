import fs from "node:fs";
import path from "node:path";

let loaded = false;

/** Load .env.local / .env for scripts (Next loads them itself for the portal). Never overrides real env vars. */
export function loadEnv(): void {
  if (loaded) return;
  loaded = true;
  for (const f of [".env.local", ".env"]) {
    const p = path.resolve(/*turbopackIgnore: true*/ process.cwd(), f);
    if (fs.existsSync(p)) {
      try {
        process.loadEnvFile(p);
      } catch {
        /* ignore malformed env files */
      }
    }
  }
}

export function contactEmail(): string {
  loadEnv();
  return (process.env.CONTACT_EMAIL ?? "").trim();
}

export function appPassword(): string {
  loadEnv();
  return process.env.APP_PASSWORD ?? "";
}
