"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { setSettings, getSettings } from "@/lib/db/settings";
import { settingsSchema } from "@/lib/settings-schema";
import { logActivity } from "@/lib/db/activity";
import { requeueJob, getJob } from "@/lib/db/jobs";
import { ApplyBlockedError, approveApplication, changeStatus, confirmApplied, prepareApplication, recordOpenedApplyLink } from "@/lib/pack";
import type { ApplicationStatus } from "@/lib/types";

export type ActionResult = { ok: true } | { ok: false; error: string };

function fail(e: unknown): { ok: false; error: string } {
  return { ok: false, error: e instanceof Error ? e.message : String(e) };
}

export async function saveSettingsAction(formData: FormData) {
  const list = (k: string) =>
    String(formData.get(k) ?? "")
      .split(/[,\n]/)
      .map((s) => s.trim())
      .filter(Boolean);
  const num = (k: string) => Number(formData.get(k));
  const current = getSettings();
  const parsed = settingsSchema.safeParse({
    ...current,
    min_ctc_lpa: num("min_ctc_lpa"),
    max_experience_years: num("max_experience_years"),
    min_score: num("min_score"),
    locations: list("locations"),
    other_cities_enabled: formData.get("other_cities_enabled") === "on",
    reject_senior_titles: formData.get("reject_senior_titles") === "on",
    exclude_titles: list("exclude_titles"),
    daily_limit: num("daily_limit"),
    internship_cap_pct: num("internship_cap_pct"),
    evaluate_batch_size: num("evaluate_batch_size"),
  });
  if (!parsed.success) {
    redirect(`/settings?error=${encodeURIComponent(parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "))}`);
  }
  setSettings(parsed.data);
  logActivity({ kind: "settings.changed", actor: "user", message: "Settings saved" });
  revalidatePath("/settings");
  redirect("/settings?saved=1");
}

export async function togglePauseAction(formData: FormData) {
  const pause = formData.get("pause") === "1";
  setSettings({ paused: pause });
  logActivity({ kind: "settings.paused", actor: "user", message: pause ? "PAUSED: all workers stop" : "Resumed" });
  revalidatePath("/", "layout");
  redirect("/settings");
}

export async function prepareAction(formData: FormData) {
  const jobId = String(formData.get("jobId"));
  try {
    const app = await prepareApplication(jobId);
    revalidatePath("/applications");
    redirect(`/applications/${app.id}`);
  } catch (e) {
    if (e instanceof ApplyBlockedError && e.applicationId) redirect(`/applications/${e.applicationId}`);
    if (e instanceof ApplyBlockedError) redirect(`/jobs?job=${jobId}&error=${encodeURIComponent(e.message)}`);
    throw e;
  }
}

export async function approveAction(formData: FormData) {
  const id = String(formData.get("id"));
  try {
    approveApplication(id);
  } catch (e) {
    if (e instanceof ApplyBlockedError) redirect(`/applications/${id}?error=${encodeURIComponent(e.message)}`);
    throw e;
  }
  revalidatePath(`/applications/${id}`);
  redirect(`/applications/${id}`);
}

export async function openLinkAction(id: string): Promise<ActionResult> {
  try {
    recordOpenedApplyLink(id);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

export async function confirmAction(formData: FormData) {
  const id = String(formData.get("id"));
  if (formData.get("submitted") !== "on") redirect(`/applications/${id}?error=${encodeURIComponent("Tick the box to confirm you submitted it on the company's page.")}`);
  try {
    confirmApplied(id);
  } catch (e) {
    if (e instanceof ApplyBlockedError) redirect(`/applications/${id}?error=${encodeURIComponent(e.message)}`);
    throw e;
  }
  revalidatePath("/applications");
  redirect(`/applications/${id}`);
}

export async function changeStatusAction(id: string, to: ApplicationStatus): Promise<ActionResult> {
  try {
    changeStatus(id, to);
    revalidatePath("/applications");
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

export async function requeueAction(formData: FormData) {
  const id = String(formData.get("jobId"));
  if (!getJob(id)) redirect("/jobs");
  requeueJob(id);
  logActivity({ kind: "job.requeued", actor: "user", job_id: id, message: "Sent back for evaluation" });
  revalidatePath("/jobs");
  redirect(`/jobs?job=${id}`);
}
