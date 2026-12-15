import { htmlToText } from "../parse";
import type { NormalizedJob } from "../types";
import { normalizeJob } from "./normalize";
import { FeedError } from "./greenhouse";

const BASE = "https://api.lever.co/v0/postings";
const UA = "JobPilot/0.1 (personal job search; public feed)";

interface LeverPosting {
  id: string;
  text: string;
  hostedUrl: string;
  applyUrl?: string;
  createdAt?: number;
  descriptionPlain?: string;
  description?: string;
  additionalPlain?: string;
  lists?: { text: string; content: string }[];
  categories?: { commitment?: string; location?: string; allLocations?: string[] };
}

export async function fetchLever(slug: string, displayName?: string): Promise<NormalizedJob[]> {
  const res = await fetch(`${BASE}/${encodeURIComponent(slug)}?mode=json`, {
    headers: { "user-agent": UA, accept: "application/json" },
    signal: AbortSignal.timeout(25_000),
  });
  if (!res.ok) throw new FeedError("lever", slug, `returned HTTP ${res.status}`);
  const postings = ((await res.json()) ?? []) as LeverPosting[];
  return postings.map((p) => {
    const sections = (p.lists ?? []).map((l) => `${l.text}\n${htmlToText(l.content)}`).join("\n\n");
    const description = [p.descriptionPlain ?? htmlToText(p.description), sections, p.additionalPlain ?? ""]
      .filter(Boolean)
      .join("\n\n")
      .trim();
    const allLocs = p.categories?.allLocations?.filter(Boolean) ?? [];
    const location = allLocs.length ? allLocs.join("; ") : (p.categories?.location ?? "");
    const applyUrl = p.applyUrl || `${p.hostedUrl.replace(/\/$/, "")}/apply`;
    return normalizeJob({
      provider: "lever",
      slug,
      company: displayName || slug,
      atsJobId: p.id,
      title: p.text,
      description,
      location,
      url: p.hostedUrl,
      applyUrl,
      postedAt: p.createdAt ? new Date(p.createdAt).toISOString() : null,
      deadline: null,
      commitmentText: p.categories?.commitment ?? null,
      compensationText: p.additionalPlain ?? null,
    });
  });
}
