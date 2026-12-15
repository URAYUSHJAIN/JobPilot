import fs from "node:fs";
import path from "node:path";
import { z } from "zod";
import type { Candidate } from "./candidate";
import type { JobRow, ScoreBreakdown } from "./types";
import type { LLM } from "./llm";

/** Output contract from .claude/agents/job-matcher.md. Caps mirror docs/SPEC.md. */
export const matcherSchema = z.object({
  score: z.number().min(0).max(100),
  breakdown: z.object({
    skills: z.number().min(0).max(30),
    experience: z.number().min(0).max(20),
    role: z.number().min(0).max(20),
    projects: z.number().min(0).max(15),
    location: z.number().min(0).max(10),
    type: z.number().min(0).max(5),
  }),
  matched_skills: z.array(z.string()).max(60),
  missing_mandatory: z.array(z.string()).max(60),
  missing_optional: z.array(z.string()).max(60),
  reasons: z.array(z.string()).max(15),
  recommendation: z.enum(["apply", "review", "reject"]),
});

export type MatcherOutput = z.infer<typeof matcherSchema>;

export interface MatchResult {
  score: number; // sum of the breakdown; the model's own total is ignored so the number always matches its parts
  breakdown: ScoreBreakdown;
  matched_skills: string[];
  missing_mandatory: string[];
  missing_optional: string[];
  reasons: string[];
  recommendation: "apply" | "review" | "reject";
  model_total: number;
}

function agentPrompt(): string {
  const file = path.join(process.cwd(), ".claude", "agents", "job-matcher.md");
  return fs.readFileSync(file, "utf8").replace(/^---[\s\S]*?---\s*/, "").trim();
}

export function buildMatcherPrompt(job: JobRow, c: Candidate, scoring: string): string {
  const desc = (job.description ?? "").slice(0, 6000);
  return [
    agentPrompt(),
    "",
    "Scoring weights and bands (docs/SPEC.md): skills 30, experience 20, role 20, projects 15, location 10, employment type 5.",
    scoring,
    "",
    "CANDIDATE PROFILE (config/candidate.json). Credit only what is listed here:",
    JSON.stringify(c, null, 2),
    "",
    "JOB:",
    `Company: ${job.company}`,
    `Title: ${job.title}`,
    `Location: ${job.location}`,
    `Employment type: ${job.employment_type}`,
    `Experience (parsed from posting): ${job.experience_text ?? "not stated"}`,
    `Compensation (parsed from posting): ${job.compensation_text ?? "not disclosed"}`,
    `Description:\n${desc}`,
  ].join("\n");
}

const SCORING_NOTE =
  "Hard filters have already passed. Do not re-score them. Unknown salary is not a reason to reject. Keep the lists short and factual.";

export async function scoreJob(job: JobRow, c: Candidate, llm: LLM): Promise<MatchResult> {
  const prompt = buildMatcherPrompt(job, c, SCORING_NOTE);
  const out = await llm.complete(prompt, matcherSchema);
  const b = out.breakdown;
  const sum = b.skills + b.experience + b.role + b.projects + b.location + b.type;
  return {
    score: Math.round(sum),
    breakdown: b,
    matched_skills: out.matched_skills,
    missing_mandatory: out.missing_mandatory,
    missing_optional: out.missing_optional,
    reasons: out.reasons,
    recommendation: out.recommendation,
    model_total: out.score,
  };
}
