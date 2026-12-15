import { NextResponse } from "next/server";
import path from "node:path";
import { addMasterResume } from "@/lib/db/resumes";
import { logActivity } from "@/lib/db/activity";
import { MAX_RESUME_BYTES, saveResumeFile, validateResume } from "@/lib/resume-store";

export async function POST(req: Request) {
  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File) || file.size === 0) return NextResponse.json({ error: "Choose a file." }, { status: 400 });
  if (file.size > MAX_RESUME_BYTES) return NextResponse.json({ error: "File is larger than 5 MB." }, { status: 400 });
  const bytes = Buffer.from(await file.arrayBuffer());
  try {
    const { ext, mime } = validateResume(file.name, bytes);
    const { stored_path, sha256 } = saveResumeFile(bytes, ext);
    const row = addMasterResume({ filename: path.basename(file.name), stored_path, mime, size_bytes: bytes.length, sha256 });
    logActivity({ kind: "resume.uploaded", actor: "user", message: `Master resume set to ${row.filename}`, data: { sha256 } });
    return NextResponse.json({ ok: true, id: row.id });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 400 });
  }
}
