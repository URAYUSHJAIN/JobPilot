import { describe, expect, it } from "vitest";
import { canTransition, assertTransition, InvalidTransitionError, manualTransitions } from "@/lib/status";

describe("status transitions (test 4)", () => {
  it("accepts allowed transitions", () => {
    expect(canTransition("approval_pending", "ready_to_apply")).toBe(true);
    expect(canTransition("ready_to_apply", "applied")).toBe(true);
    expect(canTransition("applied", "interview")).toBe(true);
    expect(canTransition("interview", "offer")).toBe(true);
  });
  it("rejects skipped or backwards transitions", () => {
    expect(canTransition("approval_pending", "applied")).toBe(false); // must be approved and confirmed
    expect(canTransition("applied", "approval_pending")).toBe(false);
    expect(canTransition("rejected", "interview")).toBe(false); // terminal
    expect(canTransition("withdrawn", "applied")).toBe(false);
    expect(() => assertTransition("approval_pending", "offer")).toThrow(InvalidTransitionError);
  });
  it("dropdown never offers approve or applied", () => {
    const opts = manualTransitions("applied");
    expect(opts).not.toContain("applied");
    expect(opts).toContain("interview");
    expect(manualTransitions("rejected")).toEqual([]);
  });
});
