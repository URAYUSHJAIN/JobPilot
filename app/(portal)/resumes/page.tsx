import { listResumes } from "@/lib/db/resumes";
import { fmtDateTime } from "@/lib/utils";
import { ResumeUpload } from "@/components/resume-upload";

export const dynamic = "force-dynamic";

export default function ResumesPage() {
  const rows = listResumes();
  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-[24px] font-semibold">Resumes</h1>
        <p className="text-[13px] text-muted">Upload your master resume (PDF or DOCX). It is stored unchanged and attached to every pack. Tailoring is a later phase.</p>
      </header>
      <ResumeUpload />
      {rows.length === 0 ? (
        <p className="text-[13px] text-muted">No resume uploaded yet.</p>
      ) : (
        <table className="w-full text-[13px]">
          <thead className="text-left text-muted">
            <tr className="border-b border-border"><th className="py-2 font-medium">File</th><th className="font-medium">Uploaded</th><th className="font-medium">Size</th><th></th></tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-b border-border">
                <td className="py-2">{r.filename} {r.is_master && <span className="ml-2 rounded border border-border px-1.5 py-0.5 text-[11px]">master</span>}</td>
                <td className="text-muted">{fmtDateTime(r.created_at)}</td>
                <td className="text-muted">{Math.round(r.size_bytes / 1024)} KB</td>
                <td className="text-right"><a href={`/api/resumes/${r.id}/file`} className="underline">Download</a></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
