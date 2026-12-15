import { htmlToText } from "../parse";
import type { NormalizedJob } from "../types";
import { normalizeJob } from "./normalize";

const BASE = "https://boards-api.greenhouse.io/v1/boards";
const UA = "JobPilot/0.1 (personal job search; public feed)";

interface GhJob {
  id: number;
  title: string;
  absolute_url: string;
  location?: { name?: string };
  content?: string;
  first_published?: string;
  updated_at?: string;
  application_deadline?: string | null;
  company_name?: string;
}

export class FeedError extends Error {
  constructor(public provider: string, public slug: string, message: string) {
    super(`${provider}:${slug} ${message}`);
  }
}

async function getJson<T>(url: string, timeoutMs = 25_000): Promise<T> {
  const res = await fetch(url, { headers: { "user-agent": UA, accept: "application/json" }, signal: AbortSignal.timeout(timeoutMs) });
  if (!res.ok) throw new FeedError("http", url, `returned HTTP ${res.status}`);
  return (await res.json()) as T;
}

export async function fetchGreenhouse(slug: string, displayName?: string): Promise<NormalizedJob[]> {
  const data = await getJson<{ jobs?: GhJob[] }>(`${BASE}/${encodeURIComponent(slug)}/jobs?content=true`);
  const jobs = data.jobs ?? [];
  return jobs.map((j) => {
    const description = htmlToText(j.content);
    const location = j.location?.name ?? "";
    return normalizeJob({
      provider: "greenhouse",
      slug,
      company: displayName || j.company_name || slug,
      atsJobId: String(j.id),
      title: j.title,
      description,
      location,
      url: j.absolute_url,
      applyUrl: j.absolute_url,
      postedAt: j.first_published ?? j.updated_at ?? null,
      deadline: j.application_deadline ?? null,
      commitmentText: null,
      compensationText: null,
    });
  });
}

/** Questions for one job, used when preparing an application pack. Public, read-only. */
export interface GhQuestion {
  label: string;
  required: boolean;
  fields: { name: string; type: string; values?: { label: string; value: string }[] }[];
}

export async function fetchGreenhouseQuestions(slug: string, atsJobId: string): Promise<GhQuestion[]> {
  const data = await getJson<{ questions?: GhQuestion[] }>(`${BASE}/${encodeURIComponent(slug)}/jobs/${encodeURIComponent(atsJobId)}?questions=true`);
  return data.questions ?? [];
}
