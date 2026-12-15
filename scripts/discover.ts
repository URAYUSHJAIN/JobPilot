import { loadEnv } from "../lib/env";
loadEnv();
import { getSettings } from "../lib/db/settings";
import { createRun, finishRun, RunAlreadyRunningError } from "../lib/db/runs";
import { logActivity } from "../lib/db/activity";
import { discoverAll, finishDiscover } from "../lib/discover";

async function main() {
  const onlyArg = process.argv.find((a) => a.startsWith("--only="));
  const only = onlyArg?.slice("--only=".length);
  const log = (m: string) => console.log(m);

  if (getSettings().paused) {
    logActivity({ kind: "run.discover", actor: "discover", message: "Discover skipped: portal is paused" });
    console.log("Paused in Settings. Nothing fetched.");
    return;
  }

  let runId: string;
  try {
    runId = createRun("discover").id;
  } catch (e) {
    if (e instanceof RunAlreadyRunningError) {
      console.log("A discover run is already in progress.");
      process.exitCode = 1;
      return;
    }
    throw e;
  }

  try {
    const summary = await discoverAll({ runId, only, log });
    const msg = `${summary.fetched} fetched from ${summary.sources_ok} boards (${summary.sources_failed} failed); ${summary.new_total} new: ${summary.shortlisted} shortlisted, ${summary.salary_unknown} salary unknown, ${summary.filtered_out} filtered out`;
    finishDiscover(runId, summary, true, msg);
    console.log("\n" + msg);
    if (summary.sources_ok === 0) {
      console.log("No board returned data. Check config/companies.json and your network.");
      process.exitCode = 1;
    }
  } catch (e) {
    const msg = (e as Error).message;
    logActivity({ kind: "run.discover", actor: "discover", message: `Failed discover: ${msg}` });
    finishRun(runId, { ok: false, error: msg, error_code: "discover_failed" });
    console.error(msg);
    process.exitCode = 1;
  }
}

main();
