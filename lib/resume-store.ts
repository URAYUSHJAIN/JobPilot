import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

export const RESUME_DIR = path.join(process.cwd(), "data", "resumes");
export const MAX_RESUME_BYTES = 5 * 1024 * 1024;

export function validateResume(name: string, bytes: Buffer): { ext: "pdf" | "docx"; mime: string } {
  const ext = path.extname(name).toLowerCase().replace(".", "");
  if (ext === "pdf") {
    if (bytes.subarray(0, 4).toString("latin1") !== "%PDF") throw new Error("This file is not a valid PDF.");
    return { ext: "pdf", mime: "application/pdf" };
  }
  if (ext === "docx") {
    if (bytes.subarray(0, 2).toString("latin1") !== "PK") throw new Error("This file is not a valid DOCX.");
    return { ext: "docx", mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" };
  }
  throw new Error("Upload a PDF or DOCX file.");
}

/** Stores the file under its hash. Existing files are never overwritten or edited. */
export function saveResumeFile(bytes: Buffer, ext: string): { stored_path: string; sha256: string } {
  const sha256 = crypto.createHash("sha256").update(bytes).digest("hex");
  fs.mkdirSync(RESUME_DIR, { recursive: true });
  const rel = path.join("data", "resumes", `${sha256}.${ext}`);
  const abs = path.join(process.cwd(), rel);
  if (!fs.existsSync(abs)) fs.writeFileSync(abs, bytes, { flag: "wx" });
  return { stored_path: rel.replace(/\\/g, "/"), sha256 };
}
