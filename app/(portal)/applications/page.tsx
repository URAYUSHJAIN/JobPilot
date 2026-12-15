import Link from "next/link";
import { listApplications, applicationStatusCounts } from "@/lib/db/applications";
import { APPLICATION_STATUSES, type ApplicationStatus } from "@/lib/types";
import { manualTransitions, STATUS_LABELS } from "@/lib/status";
import { Select } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { StatusDot } from "@/components/status-dot";
import { StatusSelect } from "@/components/status-select";
import { fmtDate } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function ApplicationsPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const sp = await searchParams;
  const status = (APPLICATION_STATUSES as readonly string[]).includes(sp.status ?? "") ? sp.status : undefined;
  const rows = listApplications(status);
  const counts = applicationStatusCounts();

  return (
    <div className="space-y-5">
      <header>
        <h1 className="text-[24px] font-semibold">Applications</h1>
        <p className="text-[13px] text-muted">Nothing is submitted from here. Open a pack to approve, then confirm after you apply on the company's page.</p>
      </header>

      <form className="flex items-end gap-3" method="GET">
        <div>
          <label htmlFor="status" className="mb-1 block text-[12px] text-muted">Status</label>
          <Select id="status" name="status" defaultValue={status ?? ""}>
            <option value="">All ({Object.values(counts).reduce((a, b) => a + b, 0)})</option>
            {APPLICATION_STATUSES.map((s) => (
              <option key={s} value={s}>{STATUS_LABELS[s]} ({counts[s] ?? 0})</option>
            ))}
          </Select>
        </div>
        <Button type="submit" variant="outline">Filter</Button>
        {status && <Link href="/applications" className="self-center text-[13px] text-muted underline">Clear</Link>}
      </form>

      {rows.length === 0 ? (
        <div className="rounded-lg border border-border p-6 text-[13px]">
          <p className="font-medium">No applications yet.</p>
          <p className="text-muted">Open a matched job on the Jobs page and press Prepare application.</p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-border">
          <Table>
            <THead>
              <tr>
                <TH>Company</TH><TH>Title</TH><TH>Location</TH><TH>Status</TH><TH>Updated</TH><TH>Change status</TH><TH>Pack</TH>
              </tr>
            </THead>
            <TBody>
              {rows.map((a) => (
                <TR key={a.id}>
                  <TD>{a.company}</TD>
                  <TD className="max-w-[280px]">{a.title}</TD>
                  <TD className="text-muted">{a.location || "—"}</TD>
                  <TD><StatusDot status={a.status} /></TD>
                  <TD className="whitespace-nowrap text-muted">{fmtDate(a.updated_at)}</TD>
                  <TD>
                    <StatusSelect id={a.id} current={a.status as ApplicationStatus} options={manualTransitions(a.status as ApplicationStatus)} />
                  </TD>
                  <TD><Link href={`/applications/${a.id}`} className="underline">Open</Link></TD>
                </TR>
              ))}
            </TBody>
          </Table>
        </div>
      )}
    </div>
  );
}
