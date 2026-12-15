import crypto from "node:crypto";
import type { NormalizedJob } from "./types";

const TRACKING_PARAMS = new Set([
  "gh_src", "lever-source", "lever-origin", "source", "src", "ref", "referrer", "referral", "fbclid", "gclid", "msclkid",
  "trk", "trackingid", "tracking_id", "campaign", "cid", "_hsenc", "_hsmi", "mkt_tok", "s", "utm",
]);

/** Strip tracking params, fragments, trailing slashes; lower-case host; sort the rest. gh_jid is kept: it identifies the job. */
export function canonicalUrl(raw: string): string {
  try {
    const u = new URL(raw.trim());
    u.hash = "";
    u.hostname = u.hostname.toLowerCase().replace(/^www\./, "");
    const keep: [string, string][] = [];
    u.searchParams.forEach((v, k) => {
      const lk = k.toLowerCase();
      if (lk.startsWith("utm_") || lk.startsWith("mc_") || TRACKING_PARAMS.has(lk)) return;
      keep.push([k, v]);
    });
    keep.sort((a, b) => a[0].localeCompare(b[0]));
    u.search = "";
    for (const [k, v] of keep) u.searchParams.append(k, v);
    const path = u.pathname.length > 1 ? u.pathname.replace(/\/+$/, "") : u.pathname;
    return `${u.protocol}//${u.host}${path}${u.search}`;
  } catch {
    return raw.trim().toLowerCase();
  }
}

export function urlHash(raw: string): string {
  return crypto.createHash("sha1").update(canonicalUrl(raw)).digest("hex");
}

export function normalizeKey(s: string): string {
  return s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "");
}

const CITY_ALIASES: [RegExp, string][] = [
  [/\bbangalore\b|\bbengaluru\b|\bbengalooru\b/g, "bengaluru"],
  [/\bgurgaon\b|\bgurugram\b/g, "gurugram"],
];

function normalizeLocation(loc: string): string {
  let s = loc.toLowerCase();
  for (const [re, to] of CITY_ALIASES) s = s.replace(re, to);
  const parts = s
    .split(/[;|\n]|\s\/\s/)
    .map((p) => p.split(",")[0].replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim())
    .filter(Boolean);
  return Array.from(new Set(parts)).sort().join("+");
}

/** Same company + title + location (after normalising) is the same posting, even from two sources. */
export function fingerprint(company: string, title: string, location: string): string {
  return `${normalizeKey(company)}|${normalizeKey(title)}|${normalizeLocation(location)}`;
}

export interface DuplicatePair {
  job: NormalizedJob;
  of: NormalizedJob;
  reason: "same_ats_id" | "same_url" | "same_company_title_location";
}

/** Keep the first occurrence of each posting; report the rest with the reason. */
export function dedupeJobs(jobs: NormalizedJob[]): { unique: NormalizedJob[]; duplicates: DuplicatePair[] } {
  const byId = new Map<string, NormalizedJob>();
  const byUrl = new Map<string, NormalizedJob>();
  const byFp = new Map<string, NormalizedJob>();
  const unique: NormalizedJob[] = [];
  const duplicates: DuplicatePair[] = [];
  for (const j of jobs) {
    const idKey = `${j.company_key}:${j.ats_job_id}`;
    const hit =
      (byId.has(idKey) && ({ of: byId.get(idKey)!, reason: "same_ats_id" } as const)) ||
      (byUrl.has(j.url_hash) && ({ of: byUrl.get(j.url_hash)!, reason: "same_url" } as const)) ||
      (byFp.has(j.fingerprint) && ({ of: byFp.get(j.fingerprint)!, reason: "same_company_title_location" } as const));
    if (hit) {
      duplicates.push({ job: j, of: hit.of, reason: hit.reason });
      continue;
    }
    byId.set(idKey, j);
    byUrl.set(j.url_hash, j);
    byFp.set(j.fingerprint, j);
    unique.push(j);
  }
  return { unique, duplicates };
}
