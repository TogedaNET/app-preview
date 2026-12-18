// SPEC rule 20: who moved off the front of the waitlist (`EventViewModel.swift:315-331`).
import { describe, expect, it } from "vitest";
import type { PersonRowData } from "~/lib/app-api/types/events";
import { movedFromWaitlist, waitlistedAsParticipant } from "./waitlist";

const person = (id: string): PersonRowData => ({ id, firstName: id, lastName: "P", userRole: "NORMAL" });
const list = (...ids: string[]) => ids.map(person);
const none = new Set<string>();

describe("movedFromWaitlist", () => {
  it("takes everyone ahead of the new first person", () => {
    expect(movedFromWaitlist(list("a", "b", "c"), list("c"), none)).toEqual(list("a", "b"));
  });

  it("takes nobody when the front has not moved", () => {
    expect(movedFromWaitlist(list("a", "b"), list("a", "b"), none)).toEqual([]);
  });

  it("takes the whole old list when the new page shares nobody with it", () => {
    expect(movedFromWaitlist(list("a", "b"), list("x", "y"), none)).toEqual(list("a", "b"));
  });

  it("takes the whole old list when the waitlist has emptied", () => {
    expect(movedFromWaitlist(list("a", "b"), [], none)).toEqual(list("a", "b"));
  });

  it("takes nobody from an empty old list", () => {
    expect(movedFromWaitlist([], list("a"), none)).toEqual([]);
  });

  it("skips anyone already in the participants list", () => {
    expect(movedFromWaitlist(list("a", "b"), list("c"), new Set(["a"]))).toEqual(list("b"));
  });
});

describe("waitlistedAsParticipant", () => {
  it("starts them unmarked on an ordinary event", () => {
    expect(waitlistedAsParticipant(person("a"), false)).toEqual({
      id: "a",
      firstName: "a",
      lastName: "P",
      userRole: "NORMAL",
      type: "NORMAL",
      locationStatus: "NONE",
      guests: 0,
    });
  });

  it("starts them Not Shown on a check-in event", () => {
    expect(waitlistedAsParticipant(person("a"), true).locationStatus).toBe("NOT_SHOWN");
  });
});
