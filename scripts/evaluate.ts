import { loadEnv } from "../lib/env";
loadEnv();
import { getSettings } from "../lib/db/settings";
import { createRun, finishRun, RunAlreadyRunningError, updateRun } from "../lib/db/runs";
import { logActivity } from "../lib/db/activity";
import { jobsToEvaluate, setJobEvalError, setJobScore, countJobsToEvaluate } from "../lib/db/jobs";
import { getLLM, checkClaude, LLMError, LLMValidationError } from "../lib/llm";
import { readCandidate } from "../lib/candidate";
import { scoreJob } from "../lib/matcher";

async function main() {
  if (getSettings().paused) {
    console.log("Paused in Settings. Nothing evaluated.");
    return;
  }

  const claude = await checkClaude({ ping: false });
  if (!claude.ok) {
    logActivity({ kind: "run.evaluate", actor: "evaluate", message: `Evaluate stopped: ${claude.message}` });
    console.error(claude.message);
    try {
      const r = createRun("evaluate");
      finishRun(r.id, { ok: false, error: claude.message, error_code: claude.code });
    } catch (e) {
      if (!(e instanceof RunAlreadyRunningError)) throw e;
    }
    process.exitCode = 1;
    return;
  }

  let runId: string;
  try {
    runId = createRun("evaluate").id;
  } catch (e) {
    if (e instanceof RunAlreadyRunningError) {
      console.log("An evaluate run is already in progress.");
      process.exitCode = 1;
      return;
    }
    throw e;
  }

  const settings = getSettings();
  const candidate = readCandidate();
  const llm = getLLM();
  const jobs = jobsToEvaluate(settings.evaluate_batch_size);
  const total = jobs.length;
  const totals = { scored: 0, matched: 0, below_min: 0, needs_review: 0, errors: 0, remaining_after: 0 };
  let abortMessage: { message: string; code: string } | null = null;

  for (const [i, job] of jobs.entries()) {
    if (getSettings().paused) {
      abortMessage = { message: "Stopped: portal was paused", code: "paused" };
      break;
    }
    updateRun(runId, { current: i, total, message: `Scoring ${i + 1}/${total}: ${job.company} - ${job.title}` });
    try {
      const r = await scoreJob(job, candidate, llm);
      totals.scored++;
      const passed = r.score >= settings.min_score;
      let status = job.status;
      let reason: string | null = null;
      if (passed) {
        if (job.status === "shortlisted") status = "matched";
        totals.matched++;
      } else {
        status = "filtered_out";
        reason = `low_score: ${r.score} < ${settings.min_score}`;
        totals.below_min++;
      }
      setJobScore(job.id, { ...r, matched: r.matched_skills, status, status_reason: reason });
      logActivity({
        kind: "job.scored",
        actor: "evaluate",
        job_id: job.id,
        message: `${job.company} - ${job.title}: ${r.score}/100 (${r.recommendation}), ${passed ? "passes" : "below"} minimum ${settings.min_score}`,
        data: { breakdown: r.breakdown, matched: r.matched_skills, missing_mandatory: r.missing_mandatory },
      });
    } catch (e) {
      if (e instanceof LLMValidationError) {
        totals.needs_review++;
        setJobEvalError(job.id, e.message);
        logActivity({ kind: "job.needs_review", actor: "evaluate", job_id: job.id, message: `${job.company} - ${job.title}: model output invalid after retry, marked needs_review` });
        continue;
      }
      if (e instanceof LLMError && (e.code === "claude_not_found" || e.code === "claude_not_logged_in")) {
        abortMessage = { message: e.message, code: e.code };
        break;
      }
      totals.errors++;
      const msg = e instanceof Error ? e.message : String(e);
      logActivity({ kind: "job.eval_error", actor: "evaluate", job_id: job.id, message: `${job.company} - ${job.title}: ${msg}` });
      if (e instanceof LLMError) {
        abortMessage = { message: msg, code: e.code };
        break;
      }
    }
  }

  totals.remaining_after = countJobsToEvaluate();
  const summary = { ...totals, batch: total };
  if (abortMessage) {
    logActivity({ kind: "run.evaluate", actor: "evaluate", message: `Stopped evaluate: ${abortMessage.message}`, data: summary });
    finishRun(runId, { ok: false, message: `${totals.scored} scored before stopping`, error: abortMessage.message, error_code: abortMessage.code, summary });
    console.error(abortMessage.message);
    process.exitCode = 1;
    return;
  }
  const msg = `${totals.scored} scored: ${totals.matched} passed minimum ${settings.min_score}, ${totals.below_min} below, ${totals.needs_review} needs review, ${totals.remaining_after} still waiting`;
  logActivity({ kind: "run.evaluate", actor: "evaluate", message: msg, data: summary });
  finishRun(runId, { ok: true, message: msg, summary });
  console.log(msg);
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
