import { spawn } from "node:child_process";
import path from "node:path";
import { getSettings } from "./db/settings";
import { latestRun } from "./db/runs";

export type RunKind = "discover" | "evaluate";

/** Starts scripts/<kind>.ts as a detached child, the same as `npm run <kind>`. The script owns its run row. */
export function startRunProcess(kind: RunKind, extraArgs: string[] = []): { started: true } | { started: false; error: string; status: number } {
  if (getSettings().paused) return { started: false, error: "The portal is paused. Resume it in Settings first.", status: 409 };
  const current = latestRun(kind);
  if (current && current.status === "running") return { started: false, error: `A ${kind} run is already in progress.`, status: 409 };

  const tsx = path.join(process.cwd(), "node_modules", "tsx", "dist", "cli.mjs");
  const script = path.join(process.cwd(), "scripts", `${kind}.ts`);
  const child = spawn(process.execPath, [tsx, script, ...extraArgs], {
    cwd: process.cwd(),
    detached: true,
    stdio: "ignore",
    windowsHide: true,
    env: { ...process.env },
  });
  child.unref();
  return { started: true };
}
