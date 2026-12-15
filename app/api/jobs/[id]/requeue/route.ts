import { NextResponse } from "next/server";
import { requeueJob, getJob } from "@/lib/db/jobs";
import { logActivity } from "@/lib/db/activity";

/** Sends a needs_review job back into the evaluation queue. */
export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const job = getJob(id);
  if (!job) return NextResponse.json({ error: "Job not found" }, { status: 404 });
  requeueJob(id);
  logActivity({ kind: "job.requeued", actor: "user", job_id: id, message: `${job.company} - ${job.title} sent back for evaluation` });
  return NextResponse.json({ ok: true });
}
