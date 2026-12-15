import { canonicalUrl, fingerprint, normalizeKey, urlHash } from "../dedupe";
import { detectEmploymentType, detectPpo, parseCompensation, parseExperience } from "../parse";
import type { AtsProvider, NormalizedJob } from "../types";

export interface RawJob {
  provider: AtsProvider;
  slug: string;
  company: string;
  atsJobId: string;
  title: string;
  description: string;
  location: string;
  url: string;
  applyUrl: string;
  postedAt: string | null;
  deadline: string | null;
  commitmentText: string | null;
  compensationText: string | null;
}

/** Turns one ATS posting into the job record from SPEC.md. Parsing only: no decisions are made here. */
export function normalizeJob(r: RawJob): NormalizedJob {
  const exp = parseExperience(r.description);
  const comp = parseCompensation([r.compensationText, r.description].filter(Boolean).join("\n"));
  const company = r.company.trim();
  return {
    company,
    // Keyed by the board slug, not the display name, so renaming a company never creates duplicates.
    company_key: normalizeKey(r.slug),
    company_slug: r.slug,
    ats_provider: r.provider,
    ats_job_id: r.atsJobId,
    title: r.title.trim(),
    description: r.description,
    location: r.location.trim(),
    employment_type: detectEmploymentType(r.title, r.commitmentText),
    experience_text: exp.snippet,
    experience_min_years: exp.min_years,
    compensation_text: comp.snippet ?? r.compensationText ?? null,
    comp_min_lpa: comp.min_lpa,
    comp_max_lpa: comp.max_lpa,
    posted_at: r.postedAt,
    deadline: r.deadline,
    url: canonicalUrl(r.url),
    apply_url: r.applyUrl,
    url_hash: urlHash(r.url),
    fingerprint: fingerprint(company, r.title, r.location),
    source: `${r.provider}:${r.slug}`,
    ppo_flag: detectPpo(r.description),
  };
}
