import crypto from "node:crypto";
import { getDb, nowIso } from "./index";
import type { RunRow } from "../types";

function toRow(r: Record<string, unknown>): RunRow {
  let summary: Record<string, unknown> | null = null;
  try {
    summary = r.summary ? JSON.parse(r.summary as string) : null;
  } catch {
    summary = null;
  }
  return { ...(r as unknown as RunRow), summary };
}

function pidAlive(pid: number | null): boolean {
  if (!pid) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

/** Mark runs whose process died (crash, closed terminal) as failed so the lock is released. */
export function reapDeadRuns(): void {
  const rows = getDb().prepare("SELECT * FROM runs WHERE status='running'").all() as Record<string, unknown>[];
  for (const r of rows) {
    const pid = r.pid as number | null;
    const ageMs = Date.now() - new Date(r.started_at as string).getTime();
    // A run with no pid yet gets 30s of grace while the child is being spawned.
    if ((pid && !pidAlive(pid)) || (!pid && ageMs > 30_000)) {
      getDb()
        .prepare("UPDATE runs SET status='failed', finished_at=?, error=COALESCE(error,'The process stopped unexpectedly'), error_code=COALESCE(error_code,'process_died') WHERE id=?")
        .run(nowIso(), r.id);
    }
  }
}

export class RunAlreadyRunningError extends Error {
  constructor(public kind: string) {
    super(`A ${kind} run is already in progress`);
  }
}

export function createRun(kind: "discover" | "evaluate", pid: number | null = process.pid): RunRow {
  reapDeadRuns();
  const id = crypto.randomUUID();
  try {
    getDb().prepare("INSERT INTO runs (id, kind, status, started_at, pid) VALUES (?, ?, 'running', ?, ?)").run(id, kind, nowIso(), pid);
  } catch (e) {
    if (String((e as Error).message).includes("UNIQUE")) throw new RunAlreadyRunningError(kind);
    throw e;
  }
  return getRun(id)!;
}

export function getRun(id: string): RunRow | null {
  const r = getDb().prepare("SELECT * FROM runs WHERE id = ?").get(id) as Record<string, unknown> | undefined;
  return r ? toRow(r) : null;
}

export function setRunPid(id: string, pid: number | null): void {
  getDb().prepare("UPDATE runs SET pid=? WHERE id=?").run(pid, id);
}

export function updateRun(id: string, p: { current?: number; total?: number; message?: string }): void {
  getDb()
    .prepare("UPDATE runs SET progress_current=COALESCE(?, progress_current), progress_total=COALESCE(?, progress_total), message=COALESCE(?, message) WHERE id=?")
    .run(p.current ?? null, p.total ?? null, p.message ?? null, id);
}

export function finishRun(id: string, r: { ok: boolean; message?: string; error?: string; error_code?: string; summary?: unknown }): void {
  getDb()
    .prepare("UPDATE runs SET status=?, finished_at=?, message=COALESCE(?, message), error=?, error_code=?, summary=? WHERE id=?")
    .run(r.ok ? "done" : "failed", nowIso(), r.message ?? null, r.error ?? null, r.error_code ?? null, r.summary === undefined ? null : JSON.stringify(r.summary), id);
}

export function latestRun(kind: "discover" | "evaluate"): RunRow | null {
  reapDeadRuns();
  const r = getDb().prepare("SELECT * FROM runs WHERE kind = ? ORDER BY started_at DESC LIMIT 1").get(kind) as Record<string, unknown> | undefined;
  return r ? toRow(r) : null;
}

/** Most recent run (any kind) that failed because the Claude CLI is missing or logged out, if it is still the latest evaluate run. */
export function claudeProblem(): { code: string; message: string } | null {
  const r = latestRun("evaluate");
  if (r && r.status === "failed" && r.error_code && r.error_code.startsWith("claude_")) {
    return { code: r.error_code, message: r.error ?? "Claude CLI problem" };
  }
  return null;
}
