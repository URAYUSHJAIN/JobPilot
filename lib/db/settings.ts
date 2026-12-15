import { getDb, nowIso } from "./index";
import { DEFAULT_SETTINGS, settingsSchema, type Settings } from "../settings-schema";

export function getSettings(): Settings {
  const rows = getDb().prepare("SELECT key, value FROM settings").all() as { key: string; value: string }[];
  const stored: Record<string, unknown> = {};
  for (const r of rows) {
    try {
      stored[r.key] = JSON.parse(r.value);
    } catch {
      /* ignore corrupt value, fall back to default */
    }
  }
  const merged = { ...DEFAULT_SETTINGS, ...stored };
  const parsed = settingsSchema.safeParse(merged);
  return parsed.success ? parsed.data : DEFAULT_SETTINGS;
}

export function setSettings(patch: Partial<Settings>): Settings {
  const next = settingsSchema.parse({ ...getSettings(), ...patch });
  const db = getDb();
  const stmt = db.prepare(
    "INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at",
  );
  db.transaction(() => {
    for (const [k, v] of Object.entries(patch)) {
      if (k in next) stmt.run(k, JSON.stringify((next as Record<string, unknown>)[k]), nowIso());
    }
  })();
  return next;
}

export function isPaused(): boolean {
  return getSettings().paused;
}
