"use client";
import { useTransition, useState } from "react";
import { changeStatusAction } from "@/app/actions";
import { Select } from "@/components/ui/input";
import { STATUS_LABELS } from "@/lib/status";
import type { ApplicationStatus } from "@/lib/types";

export function StatusSelect({ id, current, options }: { id: string; current: ApplicationStatus; options: ApplicationStatus[] }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  if (options.length === 0) return <span className="text-muted">{STATUS_LABELS[current]}</span>;
  return (
    <div>
      <Select
        aria-label="Change status"
        disabled={pending}
        defaultValue=""
        onChange={(e) => {
          const to = e.target.value as ApplicationStatus;
          if (!to) return;
          setError(null);
          start(async () => {
            const r = await changeStatusAction(id, to);
            if (!r.ok) setError(r.error);
          });
        }}
      >
        <option value="">Change…</option>
        {options.map((o) => (
          <option key={o} value={o}>{STATUS_LABELS[o]}</option>
        ))}
      </Select>
      {error && <p className="mt-1 text-[12px] text-[#B42318]">{error}</p>}
    </div>
  );
}
