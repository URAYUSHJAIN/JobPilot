"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function ResumeUpload() {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const ref = useRef<HTMLInputElement>(null);
  const router = useRouter();
  return (
    <form
      className="flex flex-wrap items-center gap-3"
      onSubmit={async (e) => {
        e.preventDefault();
        const f = ref.current?.files?.[0];
        if (!f) return setError("Choose a file first.");
        setBusy(true);
        setError(null);
        const body = new FormData();
        body.append("file", f);
        const res = await fetch("/api/resumes", { method: "POST", body });
        const j = await res.json();
        setBusy(false);
        if (!res.ok) return setError(j.error ?? "Upload failed");
        ref.current!.value = "";
        router.refresh();
      }}
    >
      <Input ref={ref} type="file" accept=".pdf,.docx" className="w-auto" />
      <Button type="submit" disabled={busy}>{busy ? "Uploading…" : "Upload master resume"}</Button>
      {error && <p className="w-full text-[13px] text-[#B42318]">{error}</p>}
    </form>
  );
}
