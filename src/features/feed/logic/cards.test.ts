// SPEC rules 12, 13, 18, 24: what a card's buttons do and what its member line reads.
import { describe, expect, it } from "vitest";
import type { ClubStatusResponse } from "~/lib/app-api/types/clubs";
import { clubCardAction, directionsAllowed, joinIconFilled, memberCountLabel, participantsLabel } from "./cards";

describe("the join icon", () => {
  it("is filled once the viewer is in or waiting", () => {
    expect(joinIconFilled("PARTICIPATING")).toBe(true);
    expect(joinIconFilled("IN_QUEUE")).toBe(true);
  });

  it("is empty for anyone else", () => {
    expect(joinIconFilled("NOT_PARTICIPATING")).toBe(false);
    expect(joinIconFilled("NONE")).toBe(false);
  });
});

describe("directions", () => {
  it("are offered to someone who has joined, whatever kind of event it is", () => {
    expect(directionsAllowed({ currentUserStatus: "PARTICIPATING", askToJoin: true })).toBe(true);
    expect(directionsAllowed({ currentUserStatus: "PARTICIPATING", askToJoin: false })).toBe(true);
  });

  it("are offered on an event that takes anyone", () => {
    expect(directionsAllowed({ currentUserStatus: "NOT_PARTICIPATING", askToJoin: false })).toBe(true);
  });

  it("are refused to someone outside an ask-to-join event, including one still waiting", () => {
    expect(directionsAllowed({ currentUserStatus: "NOT_PARTICIPATING", askToJoin: true })).toBe(false);
    expect(directionsAllowed({ currentUserStatus: "IN_QUEUE", askToJoin: true })).toBe(false);
    expect(directionsAllowed({ currentUserStatus: "NONE", askToJoin: true })).toBe(false);
  });
});

describe("a club's member line", () => {
  it("names two and says there are more", () => {
    expect(memberCountLabel(["Ada", "Grace", "Alan"])).toBe("Ada, Grace and more");
    expect(memberCountLabel(["Ada", "Grace", "Alan", "Edsger"])).toBe("Ada, Grace and more");
  });

  it("names both when there are exactly two", () => {
    expect(memberCountLabel(["Ada", "Grace"])).toBe("Ada, Grace");
  });

  it("names the one, and says nothing for none", () => {
    expect(memberCountLabel(["Ada"])).toBe("Ada");
    expect(memberCountLabel([])).toBe("");
  });
});

const status = (over: Partial<ClubStatusResponse> = {}): ClubStatusResponse => ({
  currentUserStatus: "NOT_PARTICIPATING",
  currentUserRole: "NORMAL",
  hasTiers: false,
  askToJoin: false,
  bannedForCurrentUser: false,
  subscriptionTierId: null,
  subscriptionTierName: null,
  subscriptionStatus: null,
  isOwner: false,
  membersCount: 10,
  ...over,
});

describe("a club card's join icon", () => {
  it("takes the owner to their club", () => {
    expect(clubCardAction(status({ isOwner: true }))).toBe("page");
    expect(clubCardAction(status({ isOwner: true, hasTiers: true, currentUserStatus: "PARTICIPATING" }))).toBe("page");
  });

  it("gives a member of a club with tiers the tier manager", () => {
    expect(clubCardAction(status({ currentUserStatus: "PARTICIPATING", hasTiers: true }))).toBe("manager");
  });

  it("gives everyone else the join sheet", () => {
    expect(clubCardAction(status({ currentUserStatus: "PARTICIPATING" }))).toBe("join");
    expect(clubCardAction(status({ currentUserStatus: "IN_QUEUE", hasTiers: true }))).toBe("join");
    expect(clubCardAction(status())).toBe("join");
  });
});

describe("how many are going", () => {
  it("is the count alone, or the count out of the maximum", () => {
    expect(participantsLabel("4", null)).toBe("4");
    expect(participantsLabel("4", "10")).toBe("4/10");
  });
});
