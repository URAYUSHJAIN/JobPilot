import type { EmploymentType } from "./types";

const NAMED: Record<string, string> = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ndash: "–", mdash: "—", rsquo: "'", lsquo: "'",
  rdquo: '"', ldquo: '"', hellip: "…", bull: "•", copy: "©", reg: "®", trade: "™", rupee: "₹", euro: "€", pound: "£",
};

export function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
    if (e[0] === "#") {
      const code = e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(code) && code > 0 && code < 0x110000 ? String.fromCodePoint(code) : m;
    }
    return NAMED[e.toLowerCase()] ?? m;
  });
}

/** Greenhouse returns entity-escaped HTML; Lever returns HTML. Both end up as readable plain text. */
export function htmlToText(input: string | null | undefined): string {
  if (!input) return "";
  let s = input;
  // Greenhouse double-escapes: "&lt;p&gt;" → "<p>"
  if (!/<[a-z][\s\S]*>/i.test(s) && /&lt;[a-z]/i.test(s)) s = decodeEntities(s);
  s = s
    .replace(/<\s*(script|style)[\s\S]*?<\/\s*\1\s*>/gi, " ")
    .replace(/<\s*br\s*\/?>/gi, "\n")
    .replace(/<\s*\/\s*(p|div|h[1-6]|ul|ol|section|tr)\s*>/gi, "\n")
    .replace(/<\s*li[^>]*>/gi, "\n- ")
    .replace(/<[^>]+>/g, " ");
  s = decodeEntities(s).replace(/\u00a0/g, " ");
  return s
    .split("\n")
    .map((l) => l.replace(/[ \t]+/g, " ").trim())
    .filter((l, i, a) => l || (a[i - 1] && a[i - 1] !== ""))
    .join("\n")
    .trim();
}

// ---------------------------------------------------------------- experience

const PREFERRED = /\b(prefer(red|ably)?|nice[- ]to[- ]have|bonus|a plus|is a plus|desirable|good to have|ideally|optional|advantage)\b/i;
const EXP_CONTEXT = /(experience|\bexp\b|expertise|professional|industry|software|development|engineering|hands[- ]on|working|building|backend|frontend|full[- ]?stack|programming|coding)/i;

export interface ParsedExperience {
  min_years: number | null;
  snippet: string | null;
}

export function parseExperience(text: string | null | undefined): ParsedExperience {
  if (!text) return { min_years: null, snippet: null };
  const patterns: RegExp[] = [
    /(\d{1,2})(?:\.\d+)?\s*\+?\s*(?:-|–|—|to)\s*\d{1,2}(?:\.\d+)?\s*\+?\s*(?:years?|yrs?)/gi,
    /(\d{1,2})(?:\.\d+)?\s*\+\s*(?:years?|yrs?)/gi,
    /(?:minimum|min\.?|at least|atleast|over|more than)\s*(?:of\s*)?(\d{1,2})(?:\.\d+)?\s*(?:\+\s*)?(?:years?|yrs?)/gi,
    /(\d{1,2})(?:\.\d+)?\s*(?:years?|yrs?)\s*(?:of\s*)?(?:(?:relevant|professional|industry|work|working|hands[- ]on|software|development|engineering|total|overall|prior|related|proven|practical|solid)\s+)*(?:experience|exp\b)/gi,
  ];
  const short = text.trim().length <= 30; // a dedicated "experience" field, not prose
  let best: number | null = null;
  let snippet: string | null = null;
  const consumed: [number, number][] = []; // earlier (more specific) patterns win over later ones on the same text
  for (const re of patterns) {
    re.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text))) {
      const mStart = m.index;
      const mEnd = m.index + m[0].length;
      if (consumed.some(([a, b]) => mStart < b && mEnd > a)) continue;
      consumed.push([mStart, mEnd]);
      const start = text.lastIndexOf("\n", m.index) + 1;
      let end = text.indexOf("\n", m.index);
      if (end === -1) end = text.length;
      const lo = Math.max(start, m.index - 100);
      const hi = Math.min(end, m.index + m[0].length + 100);
      const line = text.slice(lo, hi);
      if (PREFERRED.test(line)) continue;
      if (!short && !EXP_CONTEXT.test(line)) continue;
      const n = parseFloat(m[1]);
      if (best === null || n > best) {
        best = n;
        snippet = m[0].trim();
      }
    }
  }
  return { min_years: best, snippet };
}

// ---------------------------------------------------------------- compensation

export interface ParsedComp {
  min_lpa: number | null;
  max_lpa: number | null;
  snippet: string | null;
}

const NO_COMP: ParsedComp = { min_lpa: null, max_lpa: null, snippet: null };

export function parseCompensation(text: string | null | undefined): ParsedComp {
  if (!text) return NO_COMP;
  // 1) "18-25 LPA", "₹12 LPA", "15 - 20 lakhs"
  const lpaRange = /(?:₹|INR|Rs\.?)?\s*(\d{1,3}(?:\.\d+)?)\s*(?:-|–|—|to)\s*(?:₹|INR|Rs\.?)?\s*(\d{1,3}(?:\.\d+)?)\s*(?:LPA|lakhs?|lacs?)\b/i.exec(text);
  if (lpaRange) {
    const a = parseFloat(lpaRange[1]);
    const b = parseFloat(lpaRange[2]);
    return { min_lpa: Math.min(a, b), max_lpa: Math.max(a, b), snippet: lpaRange[0].trim() };
  }
  const lpaOne = /(?:₹|INR|Rs\.?)?\s*(\d{1,3}(?:\.\d+)?)\s*(?:LPA|lakhs?(?:\s+per\s+annum)?|lacs?)\b/i.exec(text);
  if (lpaOne) {
    const v = parseFloat(lpaOne[1]);
    return { min_lpa: v, max_lpa: v, snippet: lpaOne[0].trim() };
  }
  // 2) absolute rupees: "INR 18,00,000 - 25,00,000", "₹1800000"
  const abs = /(?:₹|INR|Rs\.?)\s*([\d,]{5,})(?:\s*(?:-|–|—|to)\s*(?:₹|INR|Rs\.?)?\s*([\d,]{5,}))?/i.exec(text);
  if (abs) {
    const window = text.slice(Math.max(0, abs.index - 40), abs.index + abs[0].length + 40);
    if (/per\s+month|\/\s*month|monthly|\bpm\b|stipend/i.test(window)) return NO_COMP; // not an annual CTC
    const a = parseInt(abs[1].replace(/,/g, ""), 10);
    const b = abs[2] ? parseInt(abs[2].replace(/,/g, ""), 10) : a;
    if (a >= 100000 && b >= 100000) {
      return { min_lpa: Math.min(a, b) / 100000, max_lpa: Math.max(a, b) / 100000, snippet: abs[0].trim() };
    }
  }
  return NO_COMP;
}

// ---------------------------------------------------------------- misc detectors

export function detectPpo(text: string | null | undefined): boolean {
  if (!text) return false;
  return /\bppo\b|pre-?placement\s+offer|full[- ]?time\s+(conversion|offer|opportunit|role|employment)|convert(ed)?\s+(in)?to\s+(a\s+)?full[- ]?time|conversion\s+(in)?to\s+full[- ]?time|permanent\s+(role|employment)\s+(after|upon|based)/i.test(text);
}

export function detectEmploymentType(title: string, commitment?: string | null): EmploymentType {
  const t = `${title} ${commitment ?? ""}`;
  if (/\bintern(ship)?s?\b/i.test(t)) return "internship";
  if (/\b(contract|contractor|freelance|temporary)\b/i.test(t)) return "contract";
  if (/full[- ]?time|permanent/i.test(commitment ?? "")) return "full_time";
  return "unknown";
}
