import { STATUS_COLORS, STATUS_LABELS } from "@/lib/status";

export function StatusDot({ status }: { status: string }) {
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap text-muted">
      <span className="inline-block h-2 w-2 rounded-full" style={{ background: STATUS_COLORS[status] ?? "#9CA3AF" }} />
      {STATUS_LABELS[status] ?? status}
    </span>
  );
}
