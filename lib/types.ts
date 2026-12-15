export type AtsProvider = "greenhouse" | "lever";
export type EmploymentType = "full_time" | "internship" | "contract" | "unknown";

export const JOB_STATUSES = [
  "discovered", "filtered_out", "salary_unknown", "matched", "shortlisted", "approval_pending", "ready_to_apply",
  "applied", "acknowledged", "recruiter_contacted", "assessment", "interview", "rejected", "offer", "withdrawn",
  "needs_review",
] as const;
export type JobStatus = (typeof JOB_STATUSES)[number];

export const APPLICATION_STATUSES = [
  "approval_pending", "ready_to_apply", "applied", "acknowledged", "recruiter_contacted",
  "assessment", "interview", "offer", "rejected", "withdrawn",
] as const;
export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

/** A job as produced by the ATS adapters, before it has an id or a status. */
export interface NormalizedJob {
  company: string;
  company_key: string;
  company_slug: string;
  ats_provider: AtsProvider;
  ats_job_id: string;
  title: string;
  description: string;
  location: string;
  employment_type: EmploymentType;
  experience_text: string | null;
  experience_min_years: number | null;
  compensation_text: string | null;
  comp_min_lpa: number | null;
  comp_max_lpa: number | null;
  posted_at: string | null;
  deadline: string | null;
  url: string;
  apply_url: string | null;
  url_hash: string;
  fingerprint: string;
  source: string;
  ppo_flag: boolean;
}

export interface ScoreBreakdown {
  skills: number;
  experience: number;
  role: number;
  projects: number;
  location: number;
  type: number;
}

export interface JobRow extends NormalizedJob {
  id: string;
  discovered_at: string;
  last_seen_at: string;
  content_hash: string;
  status: JobStatus;
  status_reason: string | null;
  salary_unknown: boolean;
  salary_verified: boolean;
  pay_checked: boolean;
  score: number | null;
  score_breakdown: ScoreBreakdown | null;
  matched_skills: string[];
  missing_mandatory: string[];
  missing_optional: string[];
  reasons: string[];
  recommendation: string | null;
  evaluated_at: string | null;
  eval_error: string | null;
}

export interface ApplicationRow {
  id: string;
  job_id: string;
  company_key: string;
  ats_job_id: string;
  url_hash: string;
  employment_type: string | null;
  status: ApplicationStatus;
  resume_id: string | null;
  contact_email: string;
  pack: ApplicationPack;
  approved_at: string | null;
  opened_at: string | null;
  applied_at: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface PackAnswer {
  label: string;
  required: boolean;
  kind: "filled" | "blank" | "needs_you";
  answer: string | null;
  source: string | null; // where the answer came from: candidate.json, answers.json, env
  note: string | null;
}

export interface ApplicationPack {
  built_at: string;
  job: { id: string; company: string; title: string; location: string; url: string; apply_url: string };
  contact_email: string;
  candidate: { name: string; links: Record<string, string> };
  resume: { id: string; filename: string; sha256: string } | null;
  answers: PackAnswer[];
  questions_note: string | null;
  warnings: string[];
}

export interface RunRow {
  id: string;
  kind: "discover" | "evaluate";
  status: "running" | "done" | "failed";
  started_at: string;
  finished_at: string | null;
  progress_current: number;
  progress_total: number;
  message: string | null;
  error: string | null;
  error_code: string | null;
  pid: number | null;
  summary: Record<string, unknown> | null;
}

export interface ActivityRow {
  id: number;
  ts: string;
  kind: string;
  actor: string;
  job_id: string | null;
  application_id: string | null;
  message: string;
  data: unknown;
}
