import { fetchGreenhouse } from "./ats/greenhouse";
import { fetchLever } from "./ats/lever";
import { readCompanies } from "./companies";
import { dedupeJobs } from "./dedupe";
import { contentHash, findDuplicate, findJobByKey, insertJob, setJobFilterOutcome, touchJob, updateJobContent, type FilterOutcome } from "./db/jobs";
import { logActivity } from "./db/activity";
import { getSettings } from "./db/settings";
import { finishRun, updateRun } from "./db/runs";
import { applyHardFilters, type FilterResult } from "./filters";
import type { NormalizedJob } from "./types";

export interface DiscoverSummary {
  sources_ok: number;
  sources_failed: number;
  fetched: number;
  duplicates_in_batch: number;
  already_known: number;
  refiltered: number;
  duplicate_in_db: number;
  new_total: number;
  shortlisted: number;
  salary_unknown: number;
  filtered_out: number;
  ppo_review: number;
  source_errors: string[];
}

export function outcomeFor(j: NormalizedJob, r: FilterResult): FilterOutcome {
  if (r.outcome === "reject") return { status: "filtered_out", reason: r.reasons.join("; "), salary_unknown: false, ppo_flag: j.ppo_flag };
  if (r.outcome === "salary_unknown") return { status: "salary_unknown", reason: "salary_not_disclosed", salary_unknown: true, ppo_flag: j.ppo_flag };
  return {
    status: "shortlisted",
    reason: r.ppo_review ? "ppo_review: confirm conversion terms before applying" : null,
    salary_unknown: false,
    ppo_flag: j.ppo_flag,
  };
}

function filterInput(j: NormalizedJob) {
  return {
    title: j.title,
    description: j.description,
    location: j.location,
    employment_type: j.employment_type,
    experience_min_years: j.experience_min_years,
    comp_min_lpa: j.comp_min_lpa,
    comp_max_lpa: j.comp_max_lpa,
    ppo_flag: j.ppo_flag,
  };
}

/** Fetch every configured board, normalise, dedupe, filter, store. Every decision goes to activity_log. */
export async function discoverAll(opts: { runId: string; only?: string; log?: (m: string) => void }): Promise<DiscoverSummary> {
  const log = opts.log ?? (() => {});
  const cfg = readCompanies();
  const sources = [
    ...cfg.greenhouse.map((slug) => ({ provider: "greenhouse" as const, slug })),
    ...cfg.lever.map((slug) => ({ provider: "lever" as const, slug })),
  ].filter((s) => !opts.only || s.slug.toLowerCase() === opts.only.toLowerCase());

  const summary: DiscoverSummary = {
    sources_ok: 0, sources_failed: 0, fetched: 0, duplicates_in_batch: 0, already_known: 0, refiltered: 0,
    duplicate_in_db: 0, new_total: 0, shortlisted: 0, salary_unknown: 0, filtered_out: 0, ppo_review: 0, source_errors: [],
  };

  const all: NormalizedJob[] = [];
  for (const [i, s] of sources.entries()) {
    updateRun(opts.runId, { current: i, total: sources.length, message: `Fetching ${s.provider} board: ${s.slug}` });
    try {
      const name = cfg.names[s.slug];
      const jobs = s.provider === "greenhouse" ? await fetchGreenhouse(s.slug, name) : await fetchLever(s.slug, name);
      all.push(...jobs);
      summary.sources_ok++;
      summary.fetched += jobs.length;
      logActivity({ kind: "source.fetched", actor: "discover", message: `${s.provider}:${s.slug} returned ${jobs.length} postings`, data: { count: jobs.length } });
      log(`ok   ${s.provider}:${s.slug} ${jobs.length} postings`);
    } catch (e) {
      const msg = (e as Error).message;
      summary.sources_failed++;
      summary.source_errors.push(msg);
      logActivity({ kind: "source.error", actor: "discover", message: `${s.provider}:${s.slug} failed: ${msg}` });
      log(`FAIL ${s.provider}:${s.slug} ${msg}`);
    }
  }

  const settings = getSettings();
  const { unique, duplicates } = dedupeJobs(all);
  summary.duplicates_in_batch = duplicates.length;
  for (const d of duplicates) {
    logActivity({ kind: "job.duplicate", actor: "discover", message: `Skipped duplicate ${d.job.company} - ${d.job.title} (${d.reason})`, data: { reason: d.reason, source: d.job.source, of: d.of.source } });
  }

  for (const [i, j] of unique.entries()) {
    if (getSettings().paused) {
      log("paused: stopping early");
      break;
    }
    if (i % 10 === 0) updateRun(opts.runId, { current: i, total: unique.length, message: `Filtering ${i + 1}/${unique.length}: ${j.company} - ${j.title}` });

    const existing = findJobByKey(j.company_key, j.ats_job_id);
    if (existing) {
      touchJob(existing.id);
      if (contentHash(j) === existing.content_hash) {
        summary.already_known++;
        continue;
      }
      // Same posting, changed content: store the new version and re-run the filters.
      updateJobContent(existing.id, j);
      const r = applyHardFilters(filterInput(j), settings);
      const o = outcomeFor(j, r);
      setJobFilterOutcome(existing.id, o);
      summary.refiltered++;
      logActivity({ kind: "job.refiltered", actor: "discover", job_id: existing.id, message: `${j.company} - ${j.title}: content changed, now ${o.status}${o.reason ? " (" + o.reason + ")" : ""}` });
      continue;
    }

    const other = findDuplicate(j);
    if (other) {
      summary.duplicate_in_db++;
      logActivity({ kind: "job.duplicate", actor: "discover", job_id: other.id, message: `Skipped ${j.company} - ${j.title} from ${j.source}: already stored from ${other.source}` });
      continue;
    }

    const r = applyHardFilters(filterInput(j), settings);
    const o = outcomeFor(j, r);
    const row = insertJob(j, o);
    summary.new_total++;
    if (o.status === "filtered_out") {
      summary.filtered_out++;
      logActivity({ kind: "job.filtered_out", actor: "discover", job_id: row.id, message: `${j.company} - ${j.title}: ${o.reason}`, data: { reasons: r.reasons, location: j.location } });
    } else if (o.status === "salary_unknown") {
      summary.salary_unknown++;
      logActivity({ kind: "job.salary_unknown", actor: "discover", job_id: row.id, message: `${j.company} - ${j.title}: pay not disclosed, sent to verification queue` });
    } else {
      summary.shortlisted++;
      if (r.ppo_review) summary.ppo_review++;
      logActivity({ kind: "job.shortlisted", actor: "discover", job_id: row.id, message: `${j.company} - ${j.title} (${j.location}): passed hard filters${o.reason ? ", " + o.reason : ""}` });
    }
  }

  return summary;
}

export function finishDiscover(runId: string, summary: DiscoverSummary, ok: boolean, message: string, error?: string) {
  logActivity({ kind: "run.discover", actor: "discover", message: `${ok ? "Finished" : "Failed"} discover: ${message}`, data: summary });
  finishRun(runId, { ok, message, error, error_code: ok ? undefined : "discover_failed", summary });
}
