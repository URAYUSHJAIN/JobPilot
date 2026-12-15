import fs from "node:fs";
import path from "node:path";

export interface Candidate {
  name: string;
  education: string;
  current_role: { title: string; company: string; start: string; verify: boolean };
  past_roles: { company: string; role: string; verify: boolean }[];
  links: Record<string, string>;
  skills: { items: string[]; verified: boolean; verify_note: string };
  projects: string[];
  patents: { status: string; note: string }[];
  targets: { full_time: string[]; internship: string };
  limits: { max_experience_years: number; min_ctc_lpa: number };
}

/** Your real profile is config/candidate.json (git-ignored). Falls back to the blank template in a fresh clone. */
export function readCandidate(): Candidate {
  const real = path.join(process.cwd(), "config", "candidate.json");
  const file = fs.existsSync(/*turbopackIgnore: true*/ real) ? real : path.join(process.cwd(), "config", "candidate.example.json");
  return JSON.parse(fs.readFileSync(/*turbopackIgnore: true*/ file, "utf8")) as Candidate;
}

/** Items the user has to confirm before the matcher and the pack rely on them. */
export function candidateVerifyItems(c: Candidate): string[] {
  const out: string[] = [];
  if (c.current_role.verify) out.push(`Current role: ${c.current_role.company}`);
  for (const r of c.past_roles) if (r.verify) out.push(`Past role: ${r.company}`);
  if (!c.skills.verified) out.push("Skills list");
  return out;
}
