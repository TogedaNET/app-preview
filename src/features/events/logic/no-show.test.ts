// SPEC rules 24-27: who sees Apply No-Show, when it works, and what it says when it doesn't.
import { describe, expect, it } from "vitest";
import { noShowState } from "./no-show";

describe("noShowState", () => {
  it("hides the button from everyone but the host (rule 24)", () => {
    expect(noShowState({ isHost: false, hasEnded: true, applied: false })).toEqual({
      visible: false,
      enabled: false,
      hint: null,
    });
  });

  it("enables it only after the end and before it has been applied (rule 25)", () => {
    expect(noShowState({ isHost: true, hasEnded: true, applied: false })).toEqual({
      visible: true,
      enabled: true,
      hint: null,
    });
  });

  it("explains itself before the event ends (rule 26)", () => {
    expect(noShowState({ isHost: true, hasEnded: false, applied: false })).toEqual({
      visible: true,
      enabled: false,
      hint: "Available once the event ends",
    });
  });

  it("explains itself once the no-shows are in", () => {
    expect(noShowState({ isHost: true, hasEnded: true, applied: true })).toEqual({
      visible: true,
      enabled: false,
      hint: "The no-shows were already applied",
    });
  });

  it("says the event has not ended, not that it was applied, when both are true", () => {
    expect(noShowState({ isHost: true, hasEnded: false, applied: true }).hint).toBe(
      "Available once the event ends",
    );
  });
});
