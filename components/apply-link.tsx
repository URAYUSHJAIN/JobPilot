"use client";
import { useState } from "react";
import { openLinkAction } from "@/app/actions";
import { Button } from "@/components/ui/button";

/** Opens the company's apply page in a new tab. Records that it was opened. Does not mark anything applied. */
export function ApplyLink({ applicationId, href }: { applicationId: string; href: string }) {
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="flex flex-col gap-2">
      <Button
        variant="outline"
        onClick={async () => {
          setError(null);
          const r = await openLinkAction(applicationId);
          if (!r.ok) {
            setError(r.error);
            return;
          }
          window.open(href, "_blank", "noopener,noreferrer");
        }}
      >
        Open apply page ↗
      </Button>
      {error && <p className="text-[12px] text-[#B42318]">{error}</p>}
    </div>
  );
}
