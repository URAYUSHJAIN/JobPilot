import fs from "node:fs";
import path from "node:path";
import { readCompanies } from "../lib/companies";

// Fetches every configured board. Prints status and job count. With --prune, removes boards that fail.
async function check(provider: "greenhouse" | "lever", slug: string): Promise<{ ok: boolean; count: number; note: string }> {
  const url = provider === "greenhouse"
    ? `https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(slug)}/jobs`
    : `https://api.lever.co/v0/postings/${encodeURIComponent(slug)}?mode=json`;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(25_000), headers: { "user-agent": "JobPilot/0.1" } });
    if (!res.ok) return { ok: false, count: 0, note: `HTTP ${res.status}` };
    const data = (await res.json()) as unknown;
    const count = Array.isArray(data) ? data.length : Array.isArray((data as { jobs?: unknown[] }).jobs) ? (data as { jobs: unknown[] }).jobs.length : 0;
    return { ok: count > 0, count, note: count > 0 ? "ok" : "no postings" };
  } catch (e) {
    return { ok: false, count: 0, note: (e as Error).message };
  }
}

async function main() {
  const prune = process.argv.includes("--prune");
  const cfg = readCompanies();
  const keep = { greenhouse: [] as string[], lever: [] as string[] };
  for (const provider of ["greenhouse", "lever"] as const) {
    for (const slug of cfg[provider]) {
      const r = await check(provider, slug);
      console.log(`${r.ok ? "ok  " : "FAIL"} ${provider}:${slug} ${r.ok ? `${r.count} postings` : r.note}`);
      if (r.ok || !prune) keep[provider].push(slug);
    }
  }
  if (prune) {
    const file = path.join(process.cwd(), "config", "companies.json");
    const raw = JSON.parse(fs.readFileSync(file, "utf8"));
    fs.writeFileSync(file, JSON.stringify({ ...raw, ...keep }, null, 2) + "\n");
    console.log("config/companies.json updated (failing boards removed)");
  }
}

main();
