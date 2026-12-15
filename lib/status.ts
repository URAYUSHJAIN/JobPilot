import type { ApplicationStatus } from "./types";

/** All legal application transitions. Anything else is rejected. */
export const ALLOWED_TRANSITIONS: Record<ApplicationStatus, ApplicationStatus[]> = {
  approval_pending: ["ready_to_apply", "withdrawn"],
  ready_to_apply: ["applied", "approval_pending", "withdrawn"],
  applied: ["acknowledged", "recruiter_contacted", "assessment", "interview", "rejected", "offer", "withdrawn"],
  acknowledged: ["recruiter_contacted", "assessment", "interview", "rejected", "withdrawn"],
  recruiter_contacted: ["assessment", "interview", "rejected", "offer", "withdrawn"],
  assessment: ["interview", "rejected", "withdrawn"],
  interview: ["assessment", "offer", "rejected", "withdrawn"],
  offer: ["withdrawn", "rejected"],
  rejected: [],
  withdrawn: [],
};

export function canTransition(from: ApplicationStatus, to: ApplicationStatus): boolean {
  return ALLOWED_TRANSITIONS[from]?.includes(to) ?? false;
}

/**
 * Transitions the user may make from the Applications table dropdown.
 * Approving and "applied" go through the application pack (approve, open link, confirm), never a dropdown.
 */
export function manualTransitions(from: ApplicationStatus): ApplicationStatus[] {
  return ALLOWED_TRANSITIONS[from].filter((to) => to !== "ready_to_apply" && to !== "applied" && to !== "approval_pending");
}

export class InvalidTransitionError extends Error {
  constructor(public from: string, public to: string) {
    super(`Transition ${from} → ${to} is not allowed`);
  }
}

export function assertTransition(from: ApplicationStatus, to: ApplicationStatus): void {
  if (!canTransition(from, to)) throw new InvalidTransitionError(from, to);
}

export const STATUS_LABELS: Record<string, string> = {
  discovered: "Discovered",
  filtered_out: "Filtered out",
  salary_unknown: "Salary unknown",
  matched: "Matched",
  shortlisted: "Shortlisted",
  needs_review: "Needs review",
  approval_pending: "Approval pending",
  ready_to_apply: "Ready to apply",
  applied: "Applied",
  acknowledged: "Acknowledged",
  recruiter_contacted: "Recruiter contacted",
  assessment: "Assessment",
  interview: "Interview",
  rejected: "Rejected",
  offer: "Offer",
  withdrawn: "Withdrawn",
};

/** Dot colour per status (design: small coloured dot plus gray text). */
export const STATUS_COLORS: Record<string, string> = {
  discovered: "#9CA3AF",
  filtered_out: "#D1D5DB",
  salary_unknown: "#D97706",
  matched: "#16A34A",
  shortlisted: "#2563EB",
  needs_review: "#D97706",
  approval_pending: "#D97706",
  ready_to_apply: "#2563EB",
  applied: "#16A34A",
  acknowledged: "#16A34A",
  recruiter_contacted: "#16A34A",
  assessment: "#7C3AED",
  interview: "#7C3AED",
  rejected: "#DC2626",
  offer: "#16A34A",
  withdrawn: "#9CA3AF",
};
