import fs from "node:fs";
import path from "node:path";

export interface CompanyConfig {
  greenhouse: string[];
  lever: string[];
  /** Optional display names keyed by board slug (Lever feeds do not include the company name). */
  names: Record<string, string>;
}

export function readCompanies(file = path.join(process.cwd(), "config", "companies.json")): CompanyConfig {
  const raw = JSON.parse(fs.readFileSync(file, "utf8")) as Partial<CompanyConfig>;
  const clean = (xs: unknown) =>
    (Array.isArray(xs) ? xs : [])
      .filter((s): s is string => typeof s === "string" && s.trim().length > 0 && !s.startsWith("REPLACE_"))
      .map((s) => s.trim());
  const names = raw.names && typeof raw.names === "object" ? (raw.names as Record<string, string>) : {};
  return { greenhouse: clean(raw.greenhouse), lever: clean(raw.lever), names };
}
