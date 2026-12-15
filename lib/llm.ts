import { spawn, type ChildProcessWithoutNullStreams, type SpawnOptions } from "node:child_process";
import os from "node:os";
import type { ZodType } from "zod";

/** Every AI call in the app goes through this file. Nothing else may call a model. */

export class LLMError extends Error {
  constructor(message: string, public code: string) {
    super(message);
    this.name = new.target.name;
  }
}
export class ClaudeNotFound extends LLMError {
  constructor() {
    super("The `claude` command was not found on this machine. Install Claude Code, then run `claude` once and `/login`.", "claude_not_found");
  }
}
export class ClaudeNotLoggedIn extends LLMError {
  constructor() {
    super("Claude Code is installed but not logged in. Run `claude` in a terminal, type `/login`, then retry.", "claude_not_logged_in");
  }
}
export class ClaudeTimeout extends LLMError {
  constructor() {
    super("Claude Code did not answer within 4 minutes.", "claude_timeout");
  }
}
export class LLMValidationError extends LLMError {
  constructor(message: string) {
    super(message, "llm_invalid_output");
  }
}

export interface LLM {
  complete<T>(prompt: string, schema: ZodType<T>): Promise<T>;
}

/** Runs one headless call and returns the raw stdout of `claude -p --output-format json`. Injectable for tests. */
export type Runner = (prompt: string) => Promise<string>;

const AUTH_HINT = /not logged in|please run \/login|\/login|invalid api key|api key.*(invalid|missing)|authentication|unauthori[sz]ed|oauth|credit balance/i;

/** Pulls the JSON value out of a model reply (handles ```json fences and stray prose). */
export function extractJson(text: string): unknown {
  const t = text.trim();
  const fenced = /```(?:json)?\s*([\s\S]*?)```/i.exec(t);
  const body = fenced ? fenced[1].trim() : t;
  const start = body.search(/[{[]/);
  if (start === -1) throw new Error("no JSON object in the reply");
  const open = body[start];
  const close = open === "{" ? "}" : "]";
  const end = body.lastIndexOf(close);
  if (end <= start) throw new Error("JSON object is not closed");
  return JSON.parse(body.slice(start, end + 1));
}

function cleanEnv(): NodeJS.ProcessEnv {
  const env = { ...process.env };
  // Force the logged-in subscription: never bill an API key, even if one is set in the shell.
  delete env.ANTHROPIC_API_KEY;
  delete env.ANTHROPIC_AUTH_TOKEN;
  return env;
}

function claudeBin(): string {
  const bin = process.env.CLAUDE_BIN?.trim();
  return bin && bin.length > 0 ? bin : "claude";
}

/**
 * Spawns the Claude CLI. On Windows the npm install is claude.cmd, which must run through cmd.exe.
 * The command is built from fixed arguments only, and the prompt always goes through stdin.
 */
function spawnClaude(args: string[], opts: SpawnOptions): ChildProcessWithoutNullStreams {
  if (process.platform !== "win32") return spawn(/*turbopackIgnore: true*/ claudeBin(), args, opts) as ChildProcessWithoutNullStreams;
  const quote = (a: string) => (/[\s"&()^]/.test(a) ? `"${a.replace(/"/g, '\\"')}"` : a);
  const line = [claudeBin(), ...args].map(quote).join(" ");
  return spawn(/*turbopackIgnore: true*/ process.env.ComSpec || "cmd.exe", ["/d", "/s", "/c", `"${line}"`], { ...opts, windowsVerbatimArguments: true }) as ChildProcessWithoutNullStreams;
}

/** Default runner: spawns Claude Code headless with the prompt on stdin. */
export const runClaude: Runner = (prompt) =>
  new Promise((resolve, reject) => {
    const args = [
      "-p",
      "--output-format",
      "json",
      // This is a text-only call: no tools, no file or network access.
      "--disallowedTools",
      "Bash",
      "Edit",
      "Write",
      "Read",
      "Glob",
      "Grep",
      "WebFetch",
      "WebSearch",
      "Task",
    ];
    const child = spawnClaude(args, {
      cwd: os.tmpdir(), // not the project: avoids loading the project CLAUDE.md into the call
      env: cleanEnv(),
      windowsHide: true,
      stdio: ["pipe", "pipe", "pipe"],
    });
    let stdout = "";
    let stderr = "";
    const timer = setTimeout(() => {
      child.kill();
      reject(new ClaudeTimeout());
    }, 240_000);
    child.stdout.on("data", (d) => (stdout += d.toString()));
    child.stderr.on("data", (d) => (stderr += d.toString()));
    child.on("error", (e: NodeJS.ErrnoException) => {
      clearTimeout(timer);
      reject(e.code === "ENOENT" ? new ClaudeNotFound() : new LLMError(e.message, "claude_failed"));
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      let envelope: { is_error?: boolean; result?: string; subtype?: string } | null = null;
      try {
        envelope = JSON.parse(stdout);
      } catch {
        /* not JSON: fall through to the error path */
      }
      if (envelope && !envelope.is_error && typeof envelope.result === "string") return resolve(envelope.result);
      const detail = `${envelope?.result ?? ""}\n${stdout}\n${stderr}`.trim();
      if (AUTH_HINT.test(detail)) return reject(new ClaudeNotLoggedIn());
      if (/is not recognized|command not found|not found/i.test(stderr) && code !== 0) return reject(new ClaudeNotFound());
      const shown = (envelope?.result ?? (stderr || stdout)).slice(0, 300);
      reject(new LLMError(`claude exited with code ${code}: ${shown}`, "claude_failed"));
    });
    child.stdin.on("error", () => {
      /* the process may exit before reading stdin; the close handler reports the real error */
    });
    child.stdin.end(prompt);
  });

export class ClaudeCliLLM implements LLM {
  constructor(private run: Runner = runClaude) {}

  /**
   * Calls the model, validates the JSON with zod. On invalid output: retry once with the error fed back.
   * Still invalid after the retry: throws LLMValidationError (the caller marks the job needs_review).
   * Missing CLI / not logged in are not retried; they are thrown immediately.
   */
  async complete<T>(prompt: string, schema: ZodType<T>): Promise<T> {
    let prompt2 = prompt;
    let lastError = "";
    for (let attempt = 1; attempt <= 2; attempt++) {
      const raw = await this.run(prompt2);
      try {
        const value = extractJson(raw);
        const parsed = schema.safeParse(value);
        if (parsed.success) return parsed.data;
        lastError = parsed.error.issues.map((i) => `${i.path.join(".") || "root"}: ${i.message}`).join("; ");
      } catch (e) {
        lastError = (e as Error).message;
      }
      prompt2 = `${prompt}\n\nYour previous reply was rejected (${lastError}). Reply with ONLY one valid JSON value that matches the requested shape. No prose, no code fences.`;
    }
    throw new LLMValidationError(`Model output failed validation after one retry: ${lastError}`);
  }
}

/** Stub behind the same interface, for later. Not used now: there is no API key. */
export class ApiKeyLLM implements LLM {
  async complete<T>(): Promise<T> {
    throw new LLMError("The API-key provider is not configured. This project runs on the Claude Code subscription (ClaudeCliLLM).", "api_key_not_configured");
  }
}

export function getLLM(): LLM {
  return process.env.LLM_PROVIDER === "api" ? new ApiKeyLLM() : new ClaudeCliLLM();
}

/**
 * Checks the CLI is installed and logged in. `ping` makes one tiny real call (uses a little subscription quota).
 */
export async function checkClaude(opts: { ping: boolean }): Promise<{ ok: true; version?: string } | { ok: false; code: string; message: string }> {
  const version = await new Promise<string | null>((resolve) => {
    const c = spawnClaude(["--version"], { env: cleanEnv(), windowsHide: true });
    let out = "";
    c.stdout.on("data", (d) => (out += d.toString()));
    c.on("error", () => resolve(null));
    c.on("close", (code) => resolve(code === 0 ? out.trim() : null));
  });
  if (!version) {
    const e = new ClaudeNotFound();
    return { ok: false, code: e.code, message: e.message };
  }
  if (!opts.ping) return { ok: true, version };
  try {
    await runClaude("Reply with exactly: OK");
    return { ok: true, version };
  } catch (e) {
    const err = e instanceof LLMError ? e : new LLMError((e as Error).message, "claude_failed");
    return { ok: false, code: err.code, message: err.message };
  }
}
