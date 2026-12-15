import { listActivity, activityKinds } from "@/lib/db/activity";
import { Select } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { fmtDateTime } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function LogsPage({ searchParams }: { searchParams: Promise<{ kind?: string }> }) {
  const sp = await searchParams;
  const kinds = activityKinds();
  const rows = listActivity({ kind: sp.kind || undefined, limit: 300 });
  return (
    <div className="space-y-5">
      <header>
        <h1 className="text-[24px] font-semibold">Logs</h1>
        <p className="text-[13px] text-muted">Append-only activity log. Every filter decision, score, and apply attempt is recorded here.</p>
      </header>
      <form className="flex items-end gap-3" method="GET">
        <div>
          <label htmlFor="kind" className="mb-1 block text-[12px] text-muted">Kind</label>
          <Select id="kind" name="kind" defaultValue={sp.kind ?? ""}>
            <option value="">All</option>
            {kinds.map((k) => <option key={k} value={k}>{k}</option>)}
          </Select>
        </div>
        <Button type="submit" variant="outline">Filter</Button>
      </form>
      {rows.length === 0 ? (
        <p className="text-[13px] text-muted">Nothing logged yet. Run discover to start.</p>
      ) : (
        <ol className="space-y-2 text-[13px]">
          {rows.map((r) => (
            <li key={r.id} className="border-b border-border pb-2">
              <div className="text-[12px] text-muted">{fmtDateTime(r.ts)} · {r.kind} · {r.actor}</div>
              <div>{r.message}</div>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
