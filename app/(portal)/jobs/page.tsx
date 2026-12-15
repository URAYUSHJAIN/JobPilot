import Link from "next/link";
import { notFound } from "next/navigation";
import { queryJobs, getJob, JOB_SORT_COLUMNS } from "@/lib/db/jobs";
import { listActivity } from "@/lib/db/activity";
import { getSettings } from "@/lib/db/settings";
import { getApplicationByJob } from "@/lib/db/applications";
import { Input, Select } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { StatusDot } from "@/components/status-dot";
import { fmtComp, fmtDateTime } from "@/lib/utils";
import { STATUS_LABELS } from "@/lib/status";
import { prepareAction, requeueAction } from "@/app/actions";
import { JOB_STATUSES } from "@/lib/types";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

type SP = Record<string, string | undefined>;

function href(sp: SP, patch: SP) {
  const merged = { ...sp, ...patch };
  const qs = Object.entries(merged)
    .filter(([, v]) => v !== undefined && v !== "")
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v as string)}`)
    .join("&");
  return `/jobs${qs ? "?" + qs : ""}`;
}

const COLS: { key: string; label: string; sort?: string }[] = [
  { key: "score", label: "Score", sort: "score" },
  { key: "company", label: "Company", sort: "company" },
  { key: "title", label: "Title", sort: "title" },
  { key: "location", label: "Location", sort: "location" },
  { key: "comp", label: "Comp", sort: "comp_max_lpa" },
  { key: "type", label: "Type", sort: "employment_type" },
  { key: "status", label: "Status", sort: "status" },
  { key: "link", label: "Link" },
];

export default async function JobsPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const sort = (JOB_SORT_COLUMNS as readonly string[]).includes(sp.sort ?? "") ? sp.sort : "discovered_at";
  const dir = sp.dir === "asc" ? "asc" : "desc";
  const { rows, total } = queryJobs({
    q: sp.q,
    status: sp.status,
    type: sp.type,
    minScore: sp.minScore ? Number(sp.minScore) : undefined,
    sort,
    dir,
    limit: 300,
  });
  const selected = sp.job ? getJob(sp.job) : null;
  const min = getSettings().min_score;

  return (
    <div className="space-y-5">
      <header className="flex items-end justify-between gap-4">
        <div>
          <h1 className="text-[24px] font-semibold">Jobs</h1>
          <p className="text-[13px] text-muted">{total} shown. Click a row for reasons and actions.</p>
        </div>
      </header>

      <form className="flex flex-wrap items-end gap-3" method="GET">
        <div className="w-[240px]">
          <label className="mb-1 block text-[12px] text-muted" htmlFor="q">Search</label>
          <Input id="q" name="q" defaultValue={sp.q ?? ""} placeholder="Company, title or location" />
        </div>
        <div>
          <label className="mb-1 block text-[12px] text-muted" htmlFor="status">Status</label>
          <Select id="status" name="status" defaultValue={sp.status ?? ""}>
            <option value="">All</option>
            {JOB_STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABELS[s] ?? s}</option>)}
          </Select>
        </div>
        <div>
          <label className="mb-1 block text-[12px] text-muted" htmlFor="type">Type</label>
          <Select id="type" name="type" defaultValue={sp.type ?? ""}>
            <option value="">All</option>
            <option value="full_time">Full time</option>
            <option value="internship">Internship</option>
            <option value="contract">Contract</option>
            <option value="unknown">Unknown</option>
          </Select>
        </div>
        <div className="w-[120px]">
          <label className="mb-1 block text-[12px] text-muted" htmlFor="minScore">Min score</label>
          <Input id="minScore" name="minScore" type="number" min={0} max={100} defaultValue={sp.minScore ?? ""} />
        </div>
        <input type="hidden" name="sort" value={sort} />
        <input type="hidden" name="dir" value={dir} />
        <Button type="submit" variant="outline">Apply</Button>
        <Link href="/jobs" className="self-center text-[13px] text-muted underline">Clear</Link>
      </form>

      {total === 0 ? (
        <div className="rounded-lg border border-border p-6 text-[13px]">
          <p className="font-medium">No jobs yet.</p>
          <p className="text-muted">Run <code>npm run discover</code>, or press Run discover on the Dashboard.</p>
        </div>
      ) : (
        <div className="max-h-[70vh] overflow-auto rounded-lg border border-border">
          <Table>
            <THead>
              <tr>
                {COLS.map((c) => {
                  const active = c.sort && c.sort === sort;
                  const nextDir = active && dir === "desc" ? "asc" : "desc";
                  return (
                    <TH key={c.key}>
                      {c.sort ? (
                        <Link href={href(sp, { sort: c.sort, dir: nextDir })} className={cn("hover:text-foreground", active && "text-foreground")}>
                          {c.label}{active ? (dir === "desc" ? " ↓" : " ↑") : ""}
                        </Link>
                      ) : c.label}
                    </TH>
                  );
                })}
              </tr>
            </THead>
            <TBody>
              {rows.map((j) => (
                <TR key={j.id} className={cn("hover:bg-surface", selected?.id === j.id && "bg-surface")}>
                  <TD className="tabular-nums">
                    <Link href={href(sp, { job: j.id })} className="block">
                      {j.score ?? <span className="text-muted">—</span>}
                    </Link>
                  </TD>
                  <TD><Link href={href(sp, { job: j.id })} className="block">{j.company}</Link></TD>
                  <TD className="max-w-[280px]"><Link href={href(sp, { job: j.id })} className="block">{j.title}</Link></TD>
                  <TD className="text-muted">{j.location || "—"}</TD>
                  <TD className="whitespace-nowrap">{fmtComp(j.comp_min_lpa, j.comp_max_lpa)}</TD>
                  <TD className="whitespace-nowrap text-muted">{j.employment_type.replace("_", " ")}{j.ppo_flag ? " · PPO" : ""}</TD>
                  <TD><StatusDot status={j.status} /></TD>
                  <TD><a href={j.url} target="_blank" rel="noreferrer" className="text-[13px] underline">Open</a></TD>
                </TR>
              ))}
            </TBody>
          </Table>
        </div>
      )}

      {selected && <Drawer id={selected.id} sp={sp} min={min} errorMsg={sp.error} />}
    </div>
  );
}

async function Drawer({ id, sp, min, errorMsg }: { id: string; sp: SP; min: number; errorMsg?: string }) {
  const j = getJob(id);
  if (!j) notFound();
  const app = getApplicationByJob(id);
  const events = listActivity({ job_id: id, limit: 40 });
  const eligible = j.score != null && j.score >= min && (j.status === "matched" || j.status === "salary_unknown") && !app;
  const close = href(sp, { job: undefined, error: undefined });
  const bd = j.score_breakdown;

  return (
    <aside className="fixed right-0 top-0 z-50 h-full w-full max-w-[560px] overflow-y-auto border-l border-border bg-background p-6 shadow-none">
      <div className="mb-4 flex items-start justify-between gap-4">
        <div>
          <p className="text-[13px] text-muted">{j.company}</p>
          <h2 className="text-[16px] font-semibold leading-snug">{j.title}</h2>
        </div>
        <Link href={close} className="rounded-lg px-2 py-1 text-[13px] text-muted hover:bg-surface" aria-label="Close">Close ✕</Link>
      </div>

      <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-[13px]">
        <dt className="text-muted">Status</dt><dd><StatusDot status={j.status} /></dd>
        <dt className="text-muted">Score</dt><dd>{j.score ?? "Not scored"}{j.score != null ? ` / 100 (minimum ${min})` : ""}</dd>
        <dt className="text-muted">Location</dt><dd>{j.location || "—"}</dd>
        <dt className="text-muted">Comp</dt><dd>{fmtComp(j.comp_min_lpa, j.comp_max_lpa)}{j.salary_unknown ? " (not disclosed)" : ""}</dd>
        <dt className="text-muted">Experience</dt><dd>{j.experience_text ?? "Not stated"}</dd>
        <dt className="text-muted">Type</dt><dd>{j.employment_type.replace("_", " ")}{j.ppo_flag ? " · PPO mentioned" : ""}</dd>
        <dt className="text-muted">Source</dt><dd>{j.source}</dd>
        <dt className="text-muted">Discovered</dt><dd>{fmtDateTime(j.discovered_at)}</dd>
      </dl>

      {j.status_reason && (
        <div className="mt-4 rounded-lg border border-border p-3 text-[13px]">
          <p className="text-muted">Filter / status reason</p>
          <p className="mt-1">{j.status_reason}</p>
        </div>
      )}

      {bd && (
        <section className="mt-5">
          <h3 className="mb-2 text-[14px] font-semibold">Score breakdown</h3>
          <table className="w-full text-[13px]">
            <tbody>
              {(Object.keys(bd) as (keyof typeof bd)[]).map((k) => (
                <tr key={k} className="border-b border-border">
                  <td className="py-1 capitalize text-muted">{k}</td>
                  <td className="py-1 text-right tabular-nums">{bd[k]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {j.reasons.length > 0 && (
        <section className="mt-5">
          <h3 className="mb-2 text-[14px] font-semibold">Reasons</h3>
          <ul className="list-disc space-y-1 pl-5 text-[13px]">{j.reasons.map((r, i) => <li key={i}>{r}</li>)}</ul>
        </section>
      )}

      {j.matched_skills.length > 0 && (
        <section className="mt-5 text-[13px]">
          <h3 className="mb-1 text-[14px] font-semibold">Matched skills</h3>
          <p>{j.matched_skills.join(", ")}</p>
        </section>
      )}
      {j.missing_mandatory.length > 0 && (
        <section className="mt-4 text-[13px]">
          <h3 className="mb-1 text-[14px] font-semibold">Missing mandatory</h3>
          <p>{j.missing_mandatory.join(", ")}</p>
        </section>
      )}
      {j.missing_optional.length > 0 && (
        <section className="mt-4 text-[13px]">
          <h3 className="mb-1 text-[14px] font-semibold">Missing optional</h3>
          <p className="text-muted">{j.missing_optional.join(", ")}</p>
        </section>
      )}

      {j.eval_error && <p className="mt-4 text-[13px] text-[#B42318]">Model output error: {j.eval_error}</p>}
      {errorMsg && <p className="mt-4 rounded-lg border border-[#B42318]/40 p-3 text-[13px] text-[#B42318]">{errorMsg}</p>}

      <div className="mt-6 flex flex-wrap gap-2">
        <a href={j.url} target="_blank" rel="noreferrer" className="inline-flex h-9 items-center rounded-lg border border-border px-4 text-[13px] hover:bg-surface">View posting ↗</a>
        {app && (
          <Link href={`/applications/${app.id}`} className="inline-flex h-9 items-center rounded-lg border border-border px-4 text-[13px] hover:bg-surface">
            Application: {STATUS_LABELS[app.status]}
          </Link>
        )}
        {eligible && (
          <form action={prepareAction}>
            <input type="hidden" name="jobId" value={j.id} />
            <Button type="submit">Prepare application</Button>
          </form>
        )}
        {j.status === "needs_review" && (
          <form action={requeueAction}>
            <input type="hidden" name="jobId" value={j.id} />
            <Button type="submit" variant="outline">Evaluate again</Button>
          </form>
        )}
      </div>

      <section className="mt-8">
        <h3 className="mb-2 text-[14px] font-semibold">History</h3>
        {events.length === 0 ? (
          <p className="text-[13px] text-muted">No events yet.</p>
        ) : (
          <ol className="space-y-2 text-[13px]">
            {events.map((e) => (
              <li key={e.id} className="border-l border-border pl-3">
                <div className="text-[12px] text-muted">{fmtDateTime(e.ts)} · {e.kind}</div>
                <div>{e.message}</div>
              </li>
            ))}
          </ol>
        )}
      </section>
    </aside>
  );
}

