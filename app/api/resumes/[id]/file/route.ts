import fs from "node:fs";
import path from "node:path";
import { getResume } from "@/lib/db/resumes";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const r = getResume(id);
  if (!r) return new Response("Not found", { status: 404 });
  const abs = path.join(/*turbopackIgnore: true*/ process.cwd(), r.stored_path);
  if (!fs.existsSync(abs)) return new Response("File missing on disk", { status: 404 });
  return new Response(fs.readFileSync(abs), {
    headers: {
      "content-type": r.mime ?? "application/octet-stream",
      "content-disposition": `attachment; filename="${r.filename.replace(/"/g, "")}"`,
    },
  });
}
