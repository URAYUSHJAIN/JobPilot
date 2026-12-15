import { describe, expect, it } from "vitest";
import { createSessionToken, passwordMatches, verifySessionToken } from "@/lib/auth";

describe("password gate", () => {
  it("accepts a token signed with the right password", async () => {
    const t = await createSessionToken("hunter2");
    expect(await verifySessionToken(t, "hunter2")).toBe(true);
  });
  it("rejects a token signed with another password, a tampered token, and an expired token", async () => {
    const t = await createSessionToken("hunter2");
    expect(await verifySessionToken(t, "other")).toBe(false);
    const flipped = t.slice(0, -1) + (t.endsWith("0") ? "1" : "0");
    expect(await verifySessionToken(flipped, "hunter2")).toBe(false);
    expect(await verifySessionToken(undefined, "hunter2")).toBe(false);
    const old = await createSessionToken("hunter2", Date.now() - 1000 * 60 * 60 * 24 * 31);
    expect(await verifySessionToken(old, "hunter2")).toBe(false);
  });
  it("never authenticates when no password is configured", async () => {
    expect(await passwordMatches("", "")).toBe(false);
    expect(await verifySessionToken(await createSessionToken(""), "")).toBe(false);
  });
  it("compares passwords exactly", async () => {
    expect(await passwordMatches("abc", "abc")).toBe(true);
    expect(await passwordMatches("abcd", "abc")).toBe(false);
  });
});
