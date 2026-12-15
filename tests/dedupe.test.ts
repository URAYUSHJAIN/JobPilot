import { describe, expect, it } from "vitest";
import { canonicalUrl, dedupeJobs, fingerprint, normalizeKey, urlHash } from "@/lib/dedupe";
import type { NormalizedJob } from "@/lib/types";

function job(p: Partial<NormalizedJob> & { company: string; title: string; location: string; url: string; ats_job_id: string }): NormalizedJob {
  return {
    company_key: normalizeKey(p.company),
    company_slug: p.company.toLowerCase(),
    ats_provider: "greenhouse",
    description: "",
    employment_type: "full_time",
    experience_text: null,
    experience_min_years: null,
    compensation_text: null,
    comp_min_lpa: null,
    comp_max_lpa: null,
    posted_at: null,
    deadline: null,
    apply_url: null,
    source: "test",
    ppo_flag: false,
    ...p,
    url_hash: urlHash(p.url),
    fingerprint: fingerprint(p.company, p.title, p.location),
  } as NormalizedJob;
}

describe("dedupe (test 2)", () => {
  it("same job from two sources yields one record", () => {
    const gh = job({ company: "Acme", title: "Backend Engineer", location: "Bengaluru, India", url: "https://boards.greenhouse.io/acme/jobs/1", ats_job_id: "1" });
    const lever = job({ company: "Acme", title: "Backend  Engineer", location: "Bangalore", url: "https://jobs.lever.co/acme/abc-123", ats_job_id: "abc-123", ats_provider: "lever" });
    const { unique, duplicates } = dedupeJobs([gh, lever]);
    expect(unique).toHaveLength(1);
    expect(unique[0].ats_job_id).toBe("1");
    expect(duplicates).toHaveLength(1);
    expect(duplicates[0].reason).toBe("same_company_title_location");
  });

  it("same URL with a tracking param yields one record", () => {
    const a = job({ company: "Acme", title: "Frontend Engineer", location: "Pune", url: "https://jobs.lever.co/acme/abc-123", ats_job_id: "abc-123" });
    const b = job({ company: "Acme", title: "Frontend Engineer II", location: "Pune", url: "https://jobs.lever.co/acme/abc-123?utm_source=linkedin&lever-source=Naukri#apply", ats_job_id: "other" });
    const { unique, duplicates } = dedupeJobs([a, b]);
    expect(unique).toHaveLength(1);
    expect(duplicates[0].reason).toBe("same_url");
  });

  it("keeps genuinely different jobs", () => {
    const a = job({ company: "Acme", title: "Backend Engineer", location: "Pune", url: "https://x.com/1", ats_job_id: "1" });
    const b = job({ company: "Acme", title: "Frontend Engineer", location: "Pune", url: "https://x.com/2", ats_job_id: "2" });
    const c = job({ company: "Acme", title: "Backend Engineer", location: "Hyderabad", url: "https://x.com/3", ats_job_id: "3" });
    expect(dedupeJobs([a, b, c]).unique).toHaveLength(3);
  });

  it("catches the same ATS id seen twice", () => {
    const a = job({ company: "Acme", title: "A", location: "Pune", url: "https://x.com/1", ats_job_id: "1" });
    expect(dedupeJobs([a, { ...a }]).duplicates[0].reason).toBe("same_ats_id");
  });

  it("canonicalUrl strips tracking but keeps the job-identifying gh_jid", () => {
    expect(canonicalUrl("https://www.Example.com/careers/?gh_jid=123&utm_medium=x&gh_src=abc#top")).toBe("https://example.com/careers?gh_jid=123");
    expect(canonicalUrl("https://a.com/x/")).toBe(canonicalUrl("https://a.com/x"));
  });
});
