import { describe, expect, it } from "vitest";
import { applyHardFilters, type FilterSettings } from "@/lib/filters";
import { parseCompensation, parseExperience, detectPpo, htmlToText } from "@/lib/parse";

const S: FilterSettings = {
  min_ctc_lpa: 15,
  max_experience_years: 2,
  locations: ["Pune", "Hyderabad", "Bengaluru", "Remote", "Hybrid"],
  other_cities_enabled: false,
  reject_senior_titles: true,
  exclude_titles: ["analyst", "data scientist", "manual qa", "support", "sales", "business development", "bd", "product manager", "pm", "designer", "devops", "sre", "site reliability", "cloud support"],
};

const base = { title: "Software Engineer", description: "Build APIs.", location: "Bengaluru", employment_type: "full_time" as const, comp_max_lpa: 20, comp_min_lpa: 18 };

describe("hard filters (test 1)", () => {
  it('rejects "Data Analyst"', () => {
    const r = applyHardFilters({ ...base, title: "Data Analyst" }, S);
    expect(r.outcome).toBe("reject");
    expect(r.reasons.join()).toMatch(/title_excluded/);
  });

  it('rejects "5+ years" (from structured field and from description text)', () => {
    expect(applyHardFilters({ ...base, experience_min_years: 5 }, S).outcome).toBe("reject");
    const r = applyHardFilters({ ...base, experience_min_years: undefined, description: "You have 5+ years of experience building backend systems." }, S);
    expect(r.outcome).toBe("reject");
    expect(r.reasons.join()).toMatch(/experience_over_limit/);
  });

  it("rejects 12 LPA full-time", () => {
    const r = applyHardFilters({ ...base, comp_min_lpa: 12, comp_max_lpa: 12 }, S);
    expect(r.outcome).toBe("reject");
    expect(r.reasons.join()).toMatch(/ctc_below_minimum/);
  });

  it("marks salary_unknown when no salary is disclosed", () => {
    const r = applyHardFilters({ ...base, comp_min_lpa: null, comp_max_lpa: null }, S);
    expect(r.outcome).toBe("salary_unknown");
  });

  it("keeps a PPO internship for review (and does not reject on low or missing stipend)", () => {
    const r = applyHardFilters({ ...base, title: "Software Engineer Intern", employment_type: "internship", ppo_flag: true, comp_min_lpa: null, comp_max_lpa: null }, S);
    expect(r.outcome).toBe("shortlist");
    expect(r.ppo_review).toBe(true);
  });

  it("rejects an internship with no PPO / conversion", () => {
    const r = applyHardFilters({ ...base, title: "Software Engineer Intern", employment_type: "internship", ppo_flag: false }, S);
    expect(r.outcome).toBe("reject");
  });

  it("rejects Delhi when other cities are disabled, accepts it when enabled", () => {
    expect(applyHardFilters({ ...base, location: "New Delhi, India" }, S).outcome).toBe("reject");
    expect(applyHardFilters({ ...base, location: "New Delhi, India" }, { ...S, other_cities_enabled: true }).outcome).toBe("shortlist");
  });

  it("accepts Remote, Hybrid, Bangalore spelling, and multi-location strings", () => {
    expect(applyHardFilters({ ...base, location: "Remote" }, S).outcome).toBe("shortlist");
    expect(applyHardFilters({ ...base, location: "Remote - India" }, S).outcome).toBe("shortlist");
    expect(applyHardFilters({ ...base, location: "Bangalore, Karnataka, India" }, S).outcome).toBe("shortlist");
    expect(applyHardFilters({ ...base, location: "Mumbai; Pune, India" }, S).outcome).toBe("shortlist");
  });

  it("rejects remote roles restricted to other regions", () => {
    expect(applyHardFilters({ ...base, location: "Remote - US" }, S).outcome).toBe("reject");
    expect(applyHardFilters({ ...base, location: "Hybrid - London" }, S).outcome).toBe("reject");
  });

  it("hard filters override a good fit: senior titles are rejected", () => {
    expect(applyHardFilters({ ...base, title: "Senior Software Engineer" }, S).outcome).toBe("reject");
    expect(applyHardFilters({ ...base, title: "Software Engineer III" }, S).outcome).toBe("reject");
    expect(applyHardFilters({ ...base, title: "Software Engineer II" }, S).outcome).toBe("shortlist");
  });

  it("only excludes DevOps-only titles", () => {
    expect(applyHardFilters({ ...base, title: "DevOps Engineer" }, S).outcome).toBe("reject");
    expect(applyHardFilters({ ...base, title: "Software Engineer, DevOps Tooling" }, S).outcome).toBe("shortlist");
  });

  it("does not match 'sales' inside 'Salesforce' or 'pm' inside 'Developer'", () => {
    expect(applyHardFilters({ ...base, title: "Salesforce Developer" }, S).outcome).toBe("shortlist");
  });

  it("thresholds come from settings", () => {
    expect(applyHardFilters({ ...base, comp_min_lpa: 12, comp_max_lpa: 12 }, { ...S, min_ctc_lpa: 10 }).outcome).toBe("shortlist");
  });

  it("uses the top of a salary range (12-20 LPA is not 'confirmed below 15')", () => {
    expect(applyHardFilters({ ...base, comp_min_lpa: 12, comp_max_lpa: 20 }, S).outcome).toBe("shortlist");
  });
});

describe("parsers", () => {
  it("parses experience ranges and ignores preferred / unrelated numbers", () => {
    expect(parseExperience("3-5 years of experience in backend").min_years).toBe(3);
    expect(parseExperience("Minimum 4 years of professional experience").min_years).toBe(4);
    expect(parseExperience("0-2 years").min_years).toBe(0);
    expect(parseExperience("5+ years of experience preferred").min_years).toBeNull();
    expect(parseExperience("We have been serving customers for 20+ years.").min_years).toBeNull();
    expect(parseExperience("Fresh graduates welcome").min_years).toBeNull();
  });

  it("parses LPA, lakh and rupee amounts, ignores monthly figures and foreign currency", () => {
    expect(parseCompensation("CTC: 18-25 LPA").max_lpa).toBe(25);
    expect(parseCompensation("₹12 LPA").min_lpa).toBe(12);
    expect(parseCompensation("INR 18,00,000 - 25,00,000 per year").min_lpa).toBe(18);
    expect(parseCompensation("Stipend ₹50,000 per month").max_lpa).toBeNull();
    expect(parseCompensation("$120,000 - $150,000").max_lpa).toBeNull();
  });

  it("detects PPO / conversion", () => {
    expect(detectPpo("Strong performers receive a PPO")).toBe(true);
    expect(detectPpo("Opportunity for full-time conversion")).toBe(true);
    expect(detectPpo("3 month internship")).toBe(false);
  });

  it("turns escaped Greenhouse HTML into plain text", () => {
    expect(htmlToText("&lt;p&gt;Hello &amp;amp; welcome&lt;/p&gt;&lt;ul&gt;&lt;li&gt;One&lt;/li&gt;&lt;/ul&gt;")).toContain("- One");
  });
});
