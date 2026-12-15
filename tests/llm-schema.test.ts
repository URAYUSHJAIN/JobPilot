import { describe, expect, it } from "vitest";
import { z } from "zod";
import { ClaudeCliLLM, LLMValidationError, extractJson } from "@/lib/llm";

const schema = z.object({ score: z.number().min(0).max(100) });

describe("LLM output validation (test 5)", () => {
  it("malformed JSON retries once, then fails with llm_invalid_output", async () => {
    let calls = 0;
    const llm = new ClaudeCliLLM(async () => {
      calls++;
      return "this is not json {";
    });
    await expect(llm.complete("p", schema)).rejects.toBeInstanceOf(LLMValidationError);
    expect(calls).toBe(2);
  });

  it("succeeds when the retry is valid", async () => {
    const replies = ["{bad", '```json\n{"score": 82}\n```'];
    const seen: string[] = [];
    const llm = new ClaudeCliLLM(async (p) => {
      seen.push(p);
      return replies[seen.length - 1];
    });
    expect(await llm.complete("p", schema)).toEqual({ score: 82 });
    expect(seen).toHaveLength(2);
    expect(seen[1]).toMatch(/previous reply was rejected/);
  });

  it("schema violations count as invalid output", async () => {
    let calls = 0;
    const llm = new ClaudeCliLLM(async () => {
      calls++;
      return '{"score": 250}';
    });
    await expect(llm.complete("p", schema)).rejects.toBeInstanceOf(LLMValidationError);
    expect(calls).toBe(2);
  });

  it("extractJson handles prose around the object", () => {
    expect(extractJson('Here you go: {"a": 1} thanks')).toEqual({ a: 1 });
    expect(() => extractJson("no json here")).toThrow();
  });
});
