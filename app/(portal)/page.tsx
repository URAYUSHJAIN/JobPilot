import Link from "next/link";
import { RunPanel } from "@/components/run-panel";
import { dashboardCounts } from "@/lib/db/stats";
import { getSettings } from "@/lib/db/settings";
import { countJobs, jobStatusCounts } from "@/lib/db/jobs";
import { claudeProblem } from "@/lib/db/runs";
import { STATUS_LABELS } from "@/lib/status";
import { readCandidate, candidateVerifyItems } from "@/lib/candidate";
import { StatusDot } from "@/components/status-dot";

export const dynamic = "force-dynamic";

export default function Dashboard() {
  const s = getSettings();
  const c = dashboardCounts(s.min_score);
  const byStatus = jobStatusCounts();
  const problem = claudeProblem();
  const verify = candidateVerifyItems(readCandidate());
  const cards: [string, number, string][] = [
    ["Discovered", c.discovered, "/jobs"],
    ["Matched", c.matched, "/jobs?status=matched"],
    ["Applied", c.applied, "/applications?status=applied"],
    ["Pending approval", c.pending, "/applications"],
    ["Interviews", c.interviews, "/applications"],
    ["Rejections", c.rejections, "/applications?status=rejected"],
  ];
  const statusOrder = Object.keys(STATUS_LABELS).filter((k) => byStatus[k]);

  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-[24px] font-semibold">Dashboard</h1>
        <p className="text-[13px] text-muted">Numbers come from the local database. Nothing here is sample data.</p>
      </header>

      {problem && (
        <div className="rounded-lg border border-[#B42318]/40 p-4 text-[13px]">
          <p className="font-medium text-[#B42318]">Claude is not ready: {problem.message}</p>
          <p className="mt-1 text-muted">Evaluation is paused until this is fixed. Discovery still works.</p>
        </div>
      )}

      {verify.length > 0 && (
        <div className="rounded-lg border border-border bg-surface p-4 text-[13px]">
          <p className="font-medium">Please confirm these before relying on matches</p>
          <ul className="mt-1 list-disc pl-5 text-muted">
            {verify.map((v) => <li key={v}>{v} (config/candidate.json)</li>)}
          </ul>
        </div>
      )}

      {countJobs() === 0 && (
        <div className="rounded-lg border border-border p-6 text-[13px]">
          <p className="font-medium">No jobs yet.</p>
          <p className="text-muted">Run <code>npm run discover</code> or use the button below.</p>
        </div>
      )}

      <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
        {cards.map(([label, value, href]) => (
          <Link key={label} href={href} className="rounded-lg border border-border p-4 hover:bg-surface">
            <div className="text-[13px] text-muted">{label}</div>
            <div className="mt-1 text-[24px] font-semibold tabular-nums">{value}</div>
          </Link>
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <RunPanel kind="discover" title="Discover jobs" waitingLabel="Fetches the configured Greenhouse and Lever boards." />
        <RunPanel kind="evaluate" title="Evaluate jobs" waitingLabel="Scores jobs that passed the filters, using your Claude subscription." />
      </div>

      <section>
        <h2 className="mb-2 text-[14px] font-semibold">Jobs by status</h2>
        {statusOrder.length === 0 ? (
          <p className="text-[13px] text-muted">Nothing stored yet.</p>
        ) : (
          <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
            {statusOrder.map((st) => (
              <Link key={st} href={`/jobs?status=${st}`} className="flex items-center justify-between rounded-lg border border-border px-3 py-2 text-[13px] hover:bg-surface">
                <StatusDot status={st} />
                <span className="tabular-nums">{byStatus[st]}</span>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
