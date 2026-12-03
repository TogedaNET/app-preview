import { describe, expect, it } from "vitest";
import type { ClubEntryFacts } from "./entry";
import { assumeJoined, assumeLeft, assumeRequestCancelled, CLUB_REMOVED_MESSAGE, clubSheetEntry, progress } from "./entry";

const club = (over: Partial<ClubEntryFacts> = {}): ClubEntryFacts => ({
  currentUserStatus: "NOT_PARTICIPATING",
  askToJoin: false,
  hasTiers: false,
  bannedForCurrentUser: false,
  membersCount: 5,
  ...over,
});

describe("clubSheetEntry (ClubSheetEntry.make, R69)", () => {
  it("opens the owner page for the owner", () => {
    expect(clubSheetEntry(club({ currentUserStatus: "PARTICIPATING" }), true)).toEqual({ first: "owner", journey: [] });
  });
  it("opens cancel for a queued request and leave for a member", () => {
    expect(clubSheetEntry(club({ currentUserStatus: "IN_QUEUE" }), false).first).toBe("cancelRequest");
    expect(clubSheetEntry(club({ currentUserStatus: "PARTICIPATING" }), false).first).toBe("leave");
  });
  it("opens removed for a banned non-member", () => {
    expect(clubSheetEntry(club({ bannedForCurrentUser: true }), false)).toEqual({ first: "removed", journey: [] });
    expect(CLUB_REMOVED_MESSAGE).toBe("You can't join this club again unless an admin lets you back in.");
  });
  it("takes a plain request for an approval club, even with tiers", () => {
    expect(clubSheetEntry(club({ askToJoin: true, hasTiers: true }), false)).toEqual({ first: "request", journey: ["request"] });
  });
  it("walks tiers then review for a tier club", () => {
    expect(clubSheetEntry(club({ hasTiers: true }), false)).toEqual({ first: "tiers", journey: ["tiers", "review"] });
  });
  it("joins a free open club, also for a signed-out visitor", () => {
    expect(clubSheetEntry(club(), false)).toEqual({ first: "join", journey: ["join"] });
    expect(clubSheetEntry(club({ currentUserStatus: "NONE" }), false).first).toBe("join");
  });
});

describe("progress", () => {
  it("has no bar for one-step journeys", () => {
    expect(progress(["request"], ["request"])).toBeNull();
    expect(progress([], ["leave"])).toBeNull();
  });
  it("counts tiers 1/2, review 2/2 and a result as the last step", () => {
    expect(progress(["tiers", "review"], ["tiers"])).toEqual({ step: 1, count: 2 });
    expect(progress(["tiers", "review"], ["tiers", "review"])).toEqual({ step: 2, count: 2 });
    expect(progress(["tiers", "review"], ["resultJoined"])).toEqual({ step: 2, count: 2 });
  });
});

describe("assumed results", () => {
  it("queues an ask-to-join club without counting a member", () => {
    expect(assumeJoined(club({ askToJoin: true }))).toMatchObject({ currentUserStatus: "IN_QUEUE", membersCount: 5 });
  });
  it("lets the user into an open club and counts them", () => {
    expect(assumeJoined(club())).toMatchObject({ currentUserStatus: "PARTICIPATING", membersCount: 6 });
  });
  it("leaves with one member fewer, never below 0, and no role", () => {
    expect(assumeLeft({ ...club({ currentUserStatus: "PARTICIPATING" }), currentUserRole: "MEMBER" })).toMatchObject({
      currentUserStatus: "NOT_PARTICIPATING",
      membersCount: 4,
      currentUserRole: undefined,
    });
    expect(assumeLeft(club({ membersCount: 0 })).membersCount).toBe(0);
  });
  it("cancels a request back to not participating", () => {
    expect(assumeRequestCancelled(club({ currentUserStatus: "IN_QUEUE" })).currentUserStatus).toBe("NOT_PARTICIPATING");
  });
});
