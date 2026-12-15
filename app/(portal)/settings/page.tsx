import { getSettings } from "@/lib/db/settings";
import { contactEmail } from "@/lib/env";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { saveSettingsAction, togglePauseAction } from "@/app/actions";
import { ClaudeCheck } from "@/components/claude-check";

export const dynamic = "force-dynamic";

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ saved?: string; error?: string }> }) {
  const sp = await searchParams;
  const s = getSettings();
  const email = contactEmail();

  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-[24px] font-semibold">Settings</h1>
        <p className="text-[13px] text-muted">Changes apply to the next run.</p>
      </header>

      {/* Emergency pause */}
      <section className="rounded-lg border border-border p-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-[14px] font-semibold">{s.paused ? "Portal is paused" : "Portal is running"}</h2>
            <p className="text-[13px] text-muted">Pause stops discover, evaluate and all apply actions immediately.</p>
          </div>
          <form action={togglePauseAction}>
            <input type="hidden" name="pause" value={s.paused ? "0" : "1"} />
            <Button type="submit" variant={s.paused ? "outline" : "danger"} size="lg">
              {s.paused ? "Resume" : "Pause everything"}
            </Button>
          </form>
        </div>
      </section>

      {sp.saved && <p className="text-[13px]">Saved.</p>}
      {sp.error && <p className="text-[13px] text-[#B42318]">{sp.error}</p>}

      <form action={saveSettingsAction} className="space-y-8">
        <section className="space-y-4">
          <h2 className="text-[14px] font-semibold">Contact</h2>
          <div className="max-w-[420px]">
            <Label htmlFor="contact">Contact email (used on every application)</Label>
            <Input id="contact" value={email || "Not set: add CONTACT_EMAIL to .env.local"} readOnly disabled />
            <p className="mt-1 text-[12px] text-muted">Read from CONTACT_EMAIL in .env.local. Change it there and restart.</p>
          </div>
        </section>

        <section className="grid gap-4 md:grid-cols-3">
          <div>
            <Label htmlFor="min_ctc_lpa">Minimum full-time CTC (LPA)</Label>
            <Input id="min_ctc_lpa" name="min_ctc_lpa" type="number" step="0.5" defaultValue={s.min_ctc_lpa} />
          </div>
          <div>
            <Label htmlFor="max_experience_years">Max experience (years)</Label>
            <Input id="max_experience_years" name="max_experience_years" type="number" step="0.5" defaultValue={s.max_experience_years} />
          </div>
          <div>
            <Label htmlFor="min_score">Minimum match score</Label>
            <Input id="min_score" name="min_score" type="number" min={0} max={100} defaultValue={s.min_score} />
          </div>
          <div>
            <Label htmlFor="daily_limit">Daily application limit</Label>
            <Input id="daily_limit" name="daily_limit" type="number" min={1} defaultValue={s.daily_limit} />
          </div>
          <div>
            <Label htmlFor="internship_cap_pct">Internship cap (% of daily apps)</Label>
            <Input id="internship_cap_pct" name="internship_cap_pct" type="number" min={0} max={100} defaultValue={s.internship_cap_pct} />
          </div>
          <div>
            <Label htmlFor="evaluate_batch_size">Jobs per evaluate run</Label>
            <Input id="evaluate_batch_size" name="evaluate_batch_size" type="number" min={1} max={500} defaultValue={s.evaluate_batch_size} />
          </div>
        </section>

        <section className="grid gap-4 md:grid-cols-2">
          <div>
            <Label htmlFor="locations">Locations (comma separated)</Label>
            <Textarea id="locations" name="locations" rows={3} defaultValue={s.locations.join(", ")} />
          </div>
          <div>
            <Label htmlFor="exclude_titles">Excluded title keywords (comma separated)</Label>
            <Textarea id="exclude_titles" name="exclude_titles" rows={3} defaultValue={s.exclude_titles.join(", ")} />
          </div>
        </section>

        <section className="space-y-2 text-[13px]">
          <label className="flex items-center gap-2">
            <input type="checkbox" name="other_cities_enabled" defaultChecked={s.other_cities_enabled} />
            Allow cities outside the list above
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" name="reject_senior_titles" defaultChecked={s.reject_senior_titles} />
            Reject senior titles (Senior, Staff, Lead, Principal, SDE III and above)
          </label>
        </section>

        <Button type="submit">Save settings</Button>
      </form>

      <section className="space-y-3">
        <h2 className="text-[14px] font-semibold">Claude Code</h2>
        <p className="text-[13px] text-muted">Matching uses the Claude Code CLI on your logged-in subscription. There is no API key.</p>
        <ClaudeCheck />
      </section>

      <section className="space-y-1 text-[13px] text-muted">
        <h2 className="text-[14px] font-semibold text-foreground">Mode</h2>
        <p>Assisted only. The portal prepares packs and opens apply pages. You submit every application yourself.</p>
      </section>
    </div>
  );
}
