"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";

export function ClaudeCheck() {
  const [result, setResult] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function check() {
    setBusy(true);
    const res = await fetch("/api/claude-status", { method: "POST" });
    const j = await res.json();
    setResult(j.ok ? `Connected. ${j.version ?? ""} Logged in.` : `${j.message}`);
    setBusy(false);
  }
  return (
    <div className="space-y-2">
      <Button variant="outline" onClick={check} disabled={busy}>{busy ? "Checking…" : "Check Claude CLI"}</Button>
      <p className="text-[13px] text-muted">Makes one tiny call to confirm you are logged in.</p>
      {result && <p className="text-[13px]">{result}</p>}
    </div>
  );
}
