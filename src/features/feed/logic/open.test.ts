// SPEC rule 16: when a card's join icon goes to the event page instead of opening the sheet
// (iOS EventJoinModel.redirectsToEventPage).
import { describe, expect, it } from "vitest";
import type { ClubMembershipResponse } from "~/lib/app-api/types/clubs";
import type { EventViewer } from "~/lib/app-api/types/events";
import { openFromFeed } from "./open";

const NOW = new Date(2026, 11, 20, 9, 0);

const event = (over: Partial<EventViewer> = {}): EventViewer => ({
  id: "EV1",
  title: "Padel at nine",
  hostFirstName: "Ada",
  status: "NOT_STARTED",
  currentUserStatus: "NOT_PARTICIPATING",
  askToJoin: false,
  payment: 0,
  participantsCount: 4,
  needsLocationalConfirmation: false,
  image: null,
  place: "Sofia, Bulgaria",
  venue: null,
  requiredTierIds: [],
  isOwner: false,
  clubBannedForCurrentUser: false,
  ...over,
});

const membership = (): ClubMembershipResponse => ({
  club: {
    id: "CL1",
    title: "Sofia Padel",
    askToJoin: false,
    currentUserStatus: "PARTICIPATING",
    membersCount: 10,
    hasTiers: true,
    bannedForCurrentUser: false,
    image: null,
    place: "Sofia, Bulgaria",
  },
  isOwner: false,
  tiers: [],
  tiersLoadFailed: false,
  subscription: null,
  pendingPriceChange: null,
});

describe("pressing join on a card", () => {
  it("goes to the event page when the viewer was removed", () => {
    expect(openFromFeed(event({ bannedForCurrentUser: true }), null, NOW)).toBe("page");
    expect(openFromFeed(event({ clubBannedForCurrentUser: true }), null, NOW)).toBe("page");
  });

  it("goes to the event page when a members-only event's club could not be read", () => {
    expect(openFromFeed(event({ requiredTierIds: ["T1"], clubId: "CL1" }), null, NOW)).toBe("page");
  });

  it("opens the sheet once that club is in hand", () => {
    expect(openFromFeed(event({ requiredTierIds: ["T1"], clubId: "CL1" }), membership(), NOW)).toBe("sheet");
  });

  it("opens the sheet for an ordinary join", () => {
    expect(openFromFeed(event(), null, NOW)).toBe("sheet");
  });

  it("opens the sheet on a page that needs no club, even without one", () => {
    // Leave, cancel, the host's own actions and an ended event all explain themselves in the sheet.
    expect(openFromFeed(event({ currentUserStatus: "PARTICIPATING" }), null, NOW)).toBe("sheet");
    expect(openFromFeed(event({ currentUserStatus: "IN_QUEUE" }), null, NOW)).toBe("sheet");
    expect(openFromFeed(event({ isOwner: true }), null, NOW)).toBe("sheet");
    expect(openFromFeed(event({ status: "HAS_ENDED" }), null, NOW)).toBe("sheet");
  });

  it("opens the sheet for a tier-gated event the viewer is already in, club or no club", () => {
    expect(
      openFromFeed(event({ requiredTierIds: ["T1"], clubId: "CL1", currentUserStatus: "PARTICIPATING" }), null, NOW),
    ).toBe("sheet");
  });

  it("still goes to the page when the viewer was removed from a tier-gated event", () => {
    expect(
      openFromFeed(event({ requiredTierIds: ["T1"], clubId: "CL1", bannedForCurrentUser: true }), membership(), NOW),
    ).toBe("page");
  });
});
