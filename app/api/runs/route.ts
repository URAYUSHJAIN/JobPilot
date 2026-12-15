import { NextResponse } from "next/server";
import { latestRun, claudeProblem } from "@/lib/db/runs";
import { startRunProcess, type RunKind } from "@/lib/runner";
import { countJobsToEvaluate } from "@/lib/db/jobs";

export const dynamic = "force-dynamic";

function parseKind(v: string | null): RunKind | null {
  return v === "discover" || v === "evaluate" ? v : null;
}

export async function GET(req: Request) {
  const kind = parseKind(new URL(req.url).searchParams.get("kind"));
  if (!kind) return NextResponse.json({ error: "kind must be discover or evaluate" }, { status: 400 });
  const run = latestRun(kind);
  return NextResponse.json({
    run,
    problem: kind === "evaluate" ? claudeProblem() : null,
    waiting_for_evaluate: kind === "evaluate" ? countJobsToEvaluate() : undefined,
  });
}

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { kind?: string; only?: string };
  const kind = parseKind(body.kind ?? null);
  if (!kind) return NextResponse.json({ error: "kind must be discover or evaluate" }, { status: 400 });
  const res = startRunProcess(kind, body.only ? [`--only=${body.only}`] : []);
  if (!res.started) return NextResponse.json({ error: res.error }, { status: res.status });
  return NextResponse.json({ started: true }, { status: 202 });
}
