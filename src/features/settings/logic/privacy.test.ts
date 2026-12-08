import { describe, expect, it } from "vitest";
import { choicesFrom, flagsFrom, hasChanges } from "./privacy";

describe("privacy choices", () => {
  it("reads both flags, a missing one meaning Everyone (iOS onAppear)", () => {
    expect(choicesFrom({ eventsVisibleToFriendsOnly: true, clubsVisibleToFriendsOnly: false })).toEqual({
      events: "friendsOnly",
      clubs: "everyone",
    });
    expect(choicesFrom({})).toEqual({ events: "everyone", clubs: "everyone" });
  });

  it("sends both flags together, whatever changed", () => {
    expect(flagsFrom({ events: "everyone", clubs: "friendsOnly" })).toEqual({
      eventsVisibleToFriendsOnly: false,
      clubsVisibleToFriendsOnly: true,
    });
  });

  it("round-trips", () => {
    const flags = { eventsVisibleToFriendsOnly: true, clubsVisibleToFriendsOnly: true };
    expect(flagsFrom(choicesFrom(flags))).toEqual(flags);
  });

  it("enables Save only once something changed (iOS hasChanges)", () => {
    const saved = { events: "everyone", clubs: "everyone" } as const;
    expect(hasChanges(saved, saved)).toBe(false);
    expect(hasChanges({ events: "friendsOnly", clubs: "everyone" }, saved)).toBe(true);
    expect(hasChanges({ events: "everyone", clubs: "friendsOnly" }, saved)).toBe(true);
  });
});
