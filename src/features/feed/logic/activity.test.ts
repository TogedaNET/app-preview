// SPEC rule 19: what a friend's row says above their card. iOS's words, verbatim.
import { describe, expect, it } from "vitest";
import { activitySentence } from "./activity";

describe("a friend's activity", () => {
  it("reads as iOS writes it, for all four kinds", () => {
    expect(activitySentence("JOINED_EVENT")).toBe("Joined this event.");
    expect(activitySentence("CREATED_EVENT")).toBe("Created this event.");
    expect(activitySentence("JOINED_CLUB")).toBe("Joined this club.");
    expect(activitySentence("CREATED_CLUB")).toBe("Created this club.");
  });
});
