import { describe, expect, it } from "vitest";
import { runFinish, type FinishCalls } from "./finish";

/** Records the order the three calls were made in, so the sequence itself can be asserted. */
function recorder(fail: { likes?: string[]; event?: boolean; clear?: boolean } = {}) {
  const calls: string[] = [];
  const api: FinishCalls = {
    rateParticipant: async (userId, body) => {
      calls.push(`like:${userId}:${body.comment ?? ""}`);
      if (fail.likes?.includes(userId)) throw new Error("refused");
      return { success: true };
    },
    rateEvent: async (body) => {
      calls.push(`event:${body.value}:${body.comment ?? ""}`);
      if (fail.event) throw new Error("refused");
      return { success: true };
    },
    clearNotification: async () => {
      calls.push("clear");
      if (fail.clear) throw new Error("refused");
      return { success: true };
    },
  };
  return { calls, api };
}

const GUEST = {
  likes: [{ userId: "a" }, { userId: "b", comment: "Great company" }],
  rating: { value: 4, comment: "Lovely evening" },
};

describe("runFinish — the order (RateParticipantsView.swift:117-161)", () => {
  it("rates every participant, then the event, then clears the prompt", async () => {
    const { calls, api } = recorder();
    const outcome = await runFinish(GUEST, api);

    expect(calls.slice(0, 2).sort()).toEqual(["like:a:", "like:b:Great company"]);
    expect(calls.slice(2)).toEqual(["event:4:Lovely evening", "clear"]);
    expect(outcome).toEqual({ rated: true, likesFailed: 0, notificationCleared: true });
  });

  it("skips the event rating for a host, and still clears the prompt", async () => {
    const { calls, api } = recorder();
    const outcome = await runFinish({ likes: [{ userId: "a" }], rating: null }, api);

    expect(calls).toEqual(["like:a:", "clear"]);
    expect(calls).not.toContain("event:4:");
    expect(outcome.rated).toBe(true);
  });

  it("makes no participant calls when nobody was liked (RatingViewModel.swift:47)", async () => {
    const { calls, api } = recorder();
    await runFinish({ likes: [], rating: { value: 5 } }, api);

    expect(calls).toEqual(["event:5:", "clear"]);
  });

  it("clears the prompt even when a host liked nobody (SPEC decision D2)", async () => {
    const { calls, api } = recorder();
    const outcome = await runFinish({ likes: [], rating: null }, api);

    expect(calls).toEqual(["clear"]);
    expect(outcome).toEqual({ rated: true, likesFailed: 0, notificationCleared: true });
  });
});

describe("runFinish — what a failure does (SPEC rules 12-13, decision D3)", () => {
  it("counts a refused like and carries on, as iOS tolerates it", async () => {
    const { calls, api } = recorder({ likes: ["a"] });
    const outcome = await runFinish(GUEST, api);

    expect(outcome.likesFailed).toBe(1);
    expect(outcome.rated).toBe(true);
    expect(calls).toContain("event:4:Lovely evening");
    expect(calls).toContain("clear");
  });

  it("counts every refused like", async () => {
    const { api } = recorder({ likes: ["a", "b"] });
    const outcome = await runFinish(GUEST, api);

    expect(outcome.likesFailed).toBe(2);
  });

  it("stops before clearing the prompt when the rating itself was refused", async () => {
    const { calls, api } = recorder({ event: true });

    await expect(runFinish(GUEST, api)).rejects.toThrow("refused");
    expect(calls).not.toContain("clear");
  });

  it("still reports done when only the prompt could not be cleared", async () => {
    const { api } = recorder({ clear: true });
    const outcome = await runFinish(GUEST, api);

    expect(outcome).toEqual({ rated: true, likesFailed: 0, notificationCleared: false });
  });
});
