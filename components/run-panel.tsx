"use client";
import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { fmtDateTime } from "@/lib/utils";

type Run = {
  id: string;
  kind: string;
  status: "running" | "done" | "failed";
  started_at: string;
  finished_at: string | null;
  progress_current: number;
  progress_total: number;
  message: string | null;
  error: string | null;
  error_code: string | null;
  summary: Record<string, unknown> | null;
};

const HINTS: Record<string, string> = {
  claude_not_found: "Install Claude Code, open a terminal, run `claude`, then `/login`.",
  claude_not_logged_in: "Open a terminal, run `claude`, type `/login`, then come back and retry.",
  claude_timeout: "Claude took longer than 4 minutes. Retry, or lower the batch size in Settings.",
  llm_invalid_output: "The model replied in an unexpected format. Affected jobs are marked needs review.",
};

export function RunPanel({ kind, title, waitingLabel }: { kind: "discover" | "evaluate"; title: string; waitingLabel?: string }) {
  const [run, setRun] = useState<Run | null>(null);
  const [problem, setProblem] = useState<{ code: string; message: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch(`/api/runs?kind=${kind}`, { cache: "no-store" });
    if (!res.ok) return;
    const j = await res.json();
    setRun(j.run);
    setProblem(j.problem ?? null);
  }, [kind]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (run?.status !== "running" && !busy) return;
    const t = setInterval(load, 1500);
    return () => clearInterval(t);
  }, [run?.status, busy, load]);

  async function start() {
    setBusy(true);
    setMsg(null);
    const res = await fetch("/api/runs", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ kind }) });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) setMsg(j.error ?? "Could not start");
    await new Promise((r) => setTimeout(r, 800));
    await load();
    setBusy(false);
  }

  const running = run?.status === "running";
  const pct = run && run.progress_total > 0 ? Math.round((run.progress_current / run.progress_total) * 100) : 0;
  const errHint = run?.error_code ? HINTS[run.error_code] : undefined;

  return (
    <section className="rounded-lg border border-border p-4">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h2 className="text-[14px] font-semibold">{title}</h2>
          {waitingLabel && <p className="text-[13px] text-muted">{waitingLabel}</p>}
        </div>
        <Button onClick={start} disabled={busy || running} variant={running ? "outline" : "default"}>
          {running || busy ? "Running…" : `Run ${kind}`}
        </Button>
      </div>

      {(running || run) && (
        <div className="mt-3 space-y-2 text-[13px]">
          <div className="flex items-center gap-2">
            <span className={`inline-block h-2 w-2 rounded-full ${run?.status === "failed" ? "bg-[#B42318]" : run?.status === "done" ? "bg-[#16A34A]" : "bg-[#D97706]"}`} />
            <span className="text-muted">
              {run?.status === "running" ? "Running" : run?.status === "done" ? "Finished" : "Failed"} · started {fmtDateTime(run?.started_at)}
            </span>
          </div>
          {running && (
            <>
              <div className="h-1.5 w-full rounded bg-surface">
                <div className="h-1.5 rounded bg-accent" style={{ width: `${pct}%` }} />
              </div>
              <p className="text-muted">{run?.progress_current}/{run?.progress_total} · {run?.message}</p>
            </>
          )}
          {run?.status === "done" && <p className="text-muted">{run.message}</p>}
          {run?.status === "failed" && (
            <div className="rounded-lg border border-[#B42318]/40 p-3 text-[#B42318]">
              <p>{run.error}</p>
              {errHint && <p className="mt-1 text-muted">{errHint}</p>}
            </div>
          )}
        </div>
      )}
      {!run && <p className="mt-3 text-[13px] text-muted">No runs yet.</p>}
      {problem && run?.status !== "running" && kind === "evaluate" && (
        <p className="mt-3 text-[13px] text-[#B42318]">{problem.message}</p>
      )}
      {msg && <p className="mt-3 text-[13px] text-[#B42318]">{msg}</p>}
    </section>
  );
}
