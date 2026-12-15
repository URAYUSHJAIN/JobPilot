import Link from "next/link";
import { notFound } from "next/navigation";
import { getApplication } from "@/lib/db/applications";
import { getResume } from "@/lib/db/resumes";
import { listActivity } from "@/lib/db/activity";
import { Button } from "@/components/ui/button";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { StatusDot } from "@/components/status-dot";
import { CopyButton } from "@/components/copy-button";
import { ApplyLink } from "@/components/apply-link";
import { approveAction, confirmAction } from "@/app/actions";
import { fmtDateTime } from "@/lib/utils";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

const KIND: Record<string, { label: string; cls: string }> = {
  filled: { label: "Filled", cls: "text-foreground" },
  blank: { label: "Blank", cls: "text-[#D97706]" },
  needs_you: { label: "You answer", cls: "text-[#B42318]" },
};

export default async function PackPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string }> }) {
  const { id } = await params;
  const { error } = await searchParams;
  const app = getApplication(id);
  if (!app) notFound();
  const pack = app.pack;
  const resume = app.resume_id ? getResume(app.resume_id) : null;
  const events = listActivity({ job_id: app.job_id, limit: 30 });
  const requiredOpen = pack.answers.filter((a) => a.required && a.kind !== "filled").length;

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-[13px] text-muted"><Link href="/applications" className="underline">Applications</Link> / {pack.job.company}</p>
          <h1 className="text-[24px] font-semibold">{pack.job.title}</h1>
          <p className="mt-1 text-[13px] text-muted">{pack.job.location || "Location not listed"}</p>
        </div>
        <StatusDot status={app.status} />
      </header>

      {error && <p className="rounded-lg border border-[#B42318]/40 p-3 text-[13px] text-[#B42318]">{error}</p>}

      <div className="rounded-lg border border-border bg-surface p-4 text-[13px]">
        <p className="font-medium">Nothing is submitted automatically.</p>
        <p className="text-muted">Steps: approve the pack → open the apply page and submit it yourself → come back and confirm. Only the confirm step marks it Applied.</p>
      </div>

      {pack.warnings.length > 0 && (
        <ul className="list-disc space-y-1 pl-5 text-[13px] text-[#D97706]">
          {pack.warnings.map((w, i) => <li key={i}>{w}</li>)}
        </ul>
      )}

      <section className="grid gap-4 md:grid-cols-2">
        <div className="rounded-lg border border-border p-4">
          <h2 className="mb-2 text-[14px] font-semibold">Resume</h2>
          {resume ? (
            <div className="flex items-center justify-between gap-3 text-[13px]">
              <div>
                <div>{resume.filename}</div>
                <div className="text-muted">Stored unchanged · {resume.sha256.slice(0, 12)}…</div>
              </div>
              <a href={`/api/resumes/${resume.id}/file`} className="inline-flex h-8 items-center rounded-lg border border-border px-3 text-[13px] hover:bg-surface">Download</a>
            </div>
          ) : (
            <p className="text-[13px] text-[#B42318]">No master resume. <Link href="/resumes" className="underline">Upload one</Link>.</p>
          )}
        </div>
        <div className="rounded-lg border border-border p-4">
          <h2 className="mb-2 text-[14px] font-semibold">Contact email</h2>
          <div className="flex items-center justify-between gap-3 text-[13px]">
            <span>{pack.contact_email}</span>
            <CopyButton text={pack.contact_email} />
          </div>
          <p className="mt-2 text-[12px] text-muted">From CONTACT_EMAIL in .env.local.</p>
        </div>
      </section>

      <section>
        <div className="mb-2 flex items-baseline justify-between">
          <h2 className="text-[14px] font-semibold">Answers</h2>
          <p className="text-[12px] text-muted">{requiredOpen > 0 ? `${requiredOpen} required field(s) need you` : "All required fields have a value"}</p>
        </div>
        {pack.answers.length === 0 ? (
          <p className="text-[13px] text-muted">The form lists no questions here. Check it on the apply page.</p>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-border">
            <Table>
              <THead><tr><TH>Question</TH><TH>Required</TH><TH>Status</TH><TH>Answer</TH><TH></TH></tr></THead>
              <TBody>
                {pack.answers.map((a, i) => (
                  <TR key={i}>
                    <TD className="max-w-[280px]">{a.label}</TD>
                    <TD className="text-muted">{a.required ? "Yes" : "No"}</TD>
                    <TD className={cn("whitespace-nowrap", KIND[a.kind]?.cls)}>{KIND[a.kind]?.label}</TD>
                    <TD className="max-w-[320px] break-words">
                      {a.answer ?? <span className="text-muted">{a.note}</span>}
                      {a.answer && a.source && <div className="text-[12px] text-muted">from {a.source}</div>}
                    </TD>
                    <TD>{a.answer && <CopyButton text={a.answer} />}</TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          </div>
        )}
        {pack.questions_note && <p className="mt-2 text-[12px] text-muted">{pack.questions_note}</p>}
        <p className="mt-2 text-[12px] text-muted">Answers come only from config/candidate.json and config/answers.json. Nothing is generated.</p>
      </section>

      <section className="flex flex-wrap items-start gap-6">
        <div>
          <h2 className="mb-2 text-[14px] font-semibold">1. Approve</h2>
          {app.status === "approval_pending" ? (
            <form action={approveAction}>
              <input type="hidden" name="id" value={app.id} />
              <Button type="submit">Approve this pack</Button>
            </form>
          ) : (
            <p className="text-[13px] text-muted">Approved {app.approved_at ? fmtDateTime(app.approved_at) : ""}</p>
          )}
        </div>

        <div>
          <h2 className="mb-2 text-[14px] font-semibold">2. Open the apply page</h2>
          {app.status === "ready_to_apply" || app.status === "applied" ? (
            <ApplyLink applicationId={app.id} href={pack.job.apply_url} />
          ) : (
            <p className="text-[13px] text-muted">Available after approval.</p>
          )}
          {app.opened_at && <p className="mt-1 text-[12px] text-muted">Last opened {fmtDateTime(app.opened_at)}</p>}
        </div>

        <div className="min-w-[260px]">
          <h2 className="mb-2 text-[14px] font-semibold">3. Confirm you submitted it</h2>
          {app.status === "ready_to_apply" ? (
            <form action={confirmAction} className="space-y-2 text-[13px]">
              <input type="hidden" name="id" value={app.id} />
              <label className="flex items-start gap-2">
                <input type="checkbox" name="submitted" className="mt-1" />
                <span>I submitted the application on the company&apos;s page.</span>
              </label>
              <Button type="submit">Mark as applied</Button>
            </form>
          ) : app.status === "applied" ? (
            <p className="text-[13px]">Applied {app.applied_at ? fmtDateTime(app.applied_at) : ""}</p>
          ) : (
            <p className="text-[13px] text-muted">Available after you open the apply page.</p>
          )}
        </div>
      </section>

      <section>
        <h2 className="mb-2 text-[14px] font-semibold">Activity</h2>
        <ol className="space-y-2 text-[13px]">
          {events.map((e) => (
            <li key={e.id} className="border-l border-border pl-3">
              <div className="text-[12px] text-muted">{fmtDateTime(e.ts)} · {e.kind}</div>
              <div>{e.message}</div>
            </li>
          ))}
        </ol>
      </section>

      <p className="text-[13px]">
        Job posting: <a href={pack.job.url} target="_blank" rel="noreferrer" className="underline">{pack.job.url}</a>
      </p>
    </div>
  );
}
