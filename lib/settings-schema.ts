import { z } from "zod";

export const DEFAULT_EXCLUDE_TITLES = [
  "analyst", "data scientist", "data science", "manual qa", "manual test", "support", "sales", "business development",
  "bd", "product manager", "program manager", "project manager", "pm", "designer", "devops", "sre",
  "site reliability", "cloud support",
];

export const settingsSchema = z.object({
  paused: z.boolean(),
  mode: z.literal("assisted"),
  min_ctc_lpa: z.number().min(0).max(1000),
  max_experience_years: z.number().min(0).max(30),
  min_score: z.number().int().min(0).max(100),
  locations: z.array(z.string().min(1)).min(1),
  other_cities_enabled: z.boolean(),
  reject_senior_titles: z.boolean(),
  exclude_titles: z.array(z.string().min(1)),
  daily_limit: z.number().int().min(1).max(500),
  internship_cap_pct: z.number().min(0).max(100),
  evaluate_batch_size: z.number().int().min(1).max(500),
});

export type Settings = z.infer<typeof settingsSchema>;

export const DEFAULT_SETTINGS: Settings = {
  paused: false,
  mode: "assisted",
  min_ctc_lpa: 15,
  max_experience_years: 2,
  min_score: 75,
  locations: ["Pune", "Hyderabad", "Bengaluru", "Remote", "Hybrid"],
  other_cities_enabled: false,
  reject_senior_titles: true,
  exclude_titles: DEFAULT_EXCLUDE_TITLES,
  daily_limit: 10,
  internship_cap_pct: 30,
  evaluate_batch_size: 40,
};
