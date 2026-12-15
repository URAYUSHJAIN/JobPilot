import { parseCompensation, parseExperience } from "./parse";
import type { EmploymentType } from "./types";

export interface FilterSettings {
  min_ctc_lpa: number;
  max_experience_years: number;
  locations: string[];
  other_cities_enabled: boolean;
  exclude_titles: string[];
  reject_senior_titles?: boolean;
}

/** Fields are optional: when experience/compensation are `undefined` they are parsed from the description. `null` means "parsed, none found". */
export interface FilterInput {
  title: string;
  description?: string;
  location: string;
  employment_type: EmploymentType;
  experience_min_years?: number | null;
  comp_min_lpa?: number | null;
  comp_max_lpa?: number | null;
  ppo_flag?: boolean;
}

export interface FilterResult {
  outcome: "reject" | "salary_unknown" | "shortlist";
  /** Internship with PPO / full-time conversion: kept, but flagged for the user to review. */
  ppo_review: boolean;
  /** One entry per failed rule, "rule: detail". Empty unless rejected. */
  reasons: string[];
}

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const DEVOPS_KEYWORDS = new Set(["devops", "sre", "site reliability"]);
const SOFTWARE_WORDS = /\b(software|backend|back-end|full[- ]?stack|frontend|front-end|sde|swe|developer|application)\b/i;

export function matchExcludedTitle(title: string, keywords: string[]): string | null {
  for (const kw of keywords) {
    const k = kw.trim().toLowerCase();
    if (!k) continue;
    if (!new RegExp(`(^|[^a-z0-9])${esc(k)}([^a-z0-9]|$)`, "i").test(title)) continue;
    if (DEVOPS_KEYWORDS.has(k) && SOFTWARE_WORDS.test(title)) continue; // only "DevOps-only" roles are excluded
    return kw;
  }
  return null;
}

const SENIOR_TITLE =
  /\b(senior|staff|principal|lead|director|head of|vice president|architect|distinguished|fellow|manager)\b|\bsr\b\.?|\bvp\b|\b(?:sde|swe|mts|engineer|developer|member of technical staff)[\s-]*(?:iii|iv|v|3|4|5|6)\b/i;

const FOREIGN =
  /\b(us|usa|u\.s\.a?|united states|america|americas|north america|uk|united kingdom|london|emea|europe|eu|canada|toronto|vancouver|germany|berlin|munich|france|paris|netherlands|amsterdam|ireland|dublin|spain|poland|warsaw|singapore|apac|latam|australia|sydney|melbourne|japan|tokyo|brazil|mexico|dubai|uae|israel|new york|san francisco|seattle|austin|boston|chicago|los angeles)\b/i;
const INDIA = /\b(india|mumbai|delhi|ncr|gurgaon|gurugram|noida|chennai|kolkata|ahmedabad|jaipur|kochi|indore|chandigarh|coimbatore|nagpur|bengaluru|bangalore|hyderabad|pune)\b/i;

const CITY_ALIASES: Record<string, string[]> = {
  bengaluru: ["bengaluru", "bangalore", "bengalooru"],
  bangalore: ["bengaluru", "bangalore", "bengalooru"],
  gurugram: ["gurugram", "gurgaon"],
  gurgaon: ["gurugram", "gurgaon"],
};

function locationVerdict(location: string, s: FilterSettings): string | null {
  const allowed = s.locations.map((l) => l.trim().toLowerCase()).filter(Boolean);
  const remoteOk = allowed.includes("remote");
  const hybridOk = allowed.includes("hybrid");
  const cities = allowed.filter((l) => l !== "remote" && l !== "hybrid");

  const parts = location.split(/[;|\n]|\s\/\s|\sor\s/i).map((p) => p.trim()).filter(Boolean);
  if (parts.length === 0) return s.other_cities_enabled ? null : "location_missing: no location listed";

  let firstReject: string | null = null;
  for (const raw of parts) {
    const p = raw.toLowerCase();
    const cityHit = cities.some((c) => (CITY_ALIASES[c] ?? [c]).some((a) => p.includes(a)));
    if (cityHit) return null;
    const remote = /remote|work from home|\bwfh\b|anywhere/.test(p);
    const hybrid = /hybrid/.test(p);
    if ((remote && remoteOk) || (hybrid && hybridOk)) {
      if (FOREIGN.test(p) && !INDIA.test(p)) {
        firstReject ??= `remote_outside_india: "${raw}"`;
        continue;
      }
      return null;
    }
    firstReject ??= `location_not_allowed: "${raw}"`;
  }
  return s.other_cities_enabled ? null : (firstReject ?? "location_not_allowed");
}

export function applyHardFilters(job: FilterInput, s: FilterSettings): FilterResult {
  const reasons: string[] = [];
  const desc = job.description ?? "";
  const isIntern = job.employment_type === "internship";

  // 1) excluded titles
  const hit = matchExcludedTitle(job.title, s.exclude_titles);
  if (hit) reasons.push(`title_excluded: "${hit}"`);

  // 2) experience (not applied to internships)
  if (!isIntern) {
    if ((s.reject_senior_titles ?? true) && SENIOR_TITLE.test(job.title)) {
      reasons.push(`seniority_title: "${job.title}" implies more than ${s.max_experience_years} years`);
    }
    const years = job.experience_min_years === undefined ? parseExperience(desc).min_years : job.experience_min_years;
    if (years != null && years > s.max_experience_years) {
      reasons.push(`experience_over_limit: requires ${years}+ years (limit ${s.max_experience_years})`);
    }
  }

  // 3) internships only with PPO / full-time conversion
  let ppoReview = false;
  if (isIntern) {
    if (job.ppo_flag) ppoReview = true;
    else reasons.push("internship_without_ppo: no PPO or full-time conversion mentioned");
  }

  // 4) location
  const loc = locationVerdict(job.location ?? "", s);
  if (loc) reasons.push(loc);

  // 5) compensation (full-time only; a low stipend never auto-rejects an internship)
  let salaryUnknown = false;
  if (!isIntern) {
    let min = job.comp_min_lpa;
    let max = job.comp_max_lpa;
    if (min === undefined && max === undefined) {
      const c = parseCompensation(desc);
      min = c.min_lpa;
      max = c.max_lpa;
    }
    const top = max ?? min ?? null;
    if (top == null) salaryUnknown = true;
    else if (top < s.min_ctc_lpa) reasons.push(`ctc_below_minimum: ${top} LPA < ${s.min_ctc_lpa} LPA`);
  }

  if (reasons.length) return { outcome: "reject", ppo_review: false, reasons };
  return { outcome: salaryUnknown ? "salary_unknown" : "shortlist", ppo_review: ppoReview, reasons: [] };
}
