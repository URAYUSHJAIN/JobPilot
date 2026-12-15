import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function fmtDate(iso?: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toISOString().slice(0, 10);
}

export function fmtDateTime(iso?: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toISOString().replace("T", " ").slice(0, 16) + " UTC";
}

export function fmtComp(min: number | null, max: number | null): string {
  if (min == null && max == null) return "—";
  const f = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));
  if (min == null || max == null || min === max) return `${f((max ?? min) as number)} LPA`;
  return `${f(min)}–${f(max)} LPA`;
}
