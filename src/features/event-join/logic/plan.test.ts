import { describe, expect, it } from "vitest";
import type { EventViewer } from "~/lib/app-api/types/events";
import type { Prepared } from "../hooks/prepare";
import { planFrom } from "./plan";

const future = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString();

const event = (over: Partial<EventViewer> = {}): EventViewer => ({
  id: "e1",
  title: "Run club",
  status: "NOT_STARTED",
  currentUserStatus: "NOT_PARTICIPATING",
  currentUserArrivalStatus: "NONE",
  askToJoin: false,
  payment: 0,
  toPayment: undefined,
  currency: undefined,
  maximumPeople: undefined,
  participantsCount: 3,
  hostFirstName: "Boris",
  allowJoinAfterStart: undefined,
  needsLocationalConfirmation: false,
  fromDate: future,
  toDate: undefined,
  bannedForCurrentUser: undefined,
  clubId: undefined,
  ownerPaysStripeFee: undefined,
  description: undefined,
  image: null,
  place: "Sofia, Bulgaria",
  venue: null,
  requiredTierIds: [],
  isOwner: false,
  clubBannedForCurrentUser: false,
  ...over,
});

const prepared = (over: Partial<Prepared> = {}): Prepared => ({
  event: event(),
  membership: null,
  tickets: null,
  ticketsError: null,
  blocked: false,
  ...over,
});

describe("planFrom (iOS EventSheetEntry + planJoin)", () => {
  it("opens on the blocked page for a blocked account, whatever else is asked", () => {
    expect(planFrom(prepared({ blocked: true }), { kind: "details" })).toEqual({ stack: [{ kind: "blocked" }], journey: [] });
  });
  it("opens on the page it's asked for", () => {
    expect(planFrom(prepared(), { kind: "askToJoinInfo" })).toEqual({ stack: [{ kind: "askToJoinInfo" }], journey: [] });
  });
  it("opens a free open event on its details step", () => {
    expect(planFrom(prepared(), null)).toEqual({ stack: [{ kind: "details" }], journey: ["details"] });
  });
  it("says the club is unavailable for a members-only event whose club didn't load", () => {
    const gated = prepared({ event: event({ clubId: "c1", requiredTierIds: ["t1"] }) });
    expect(planFrom(gated, null)).toEqual({ stack: [{ kind: "clubUnavailable" }], journey: [] });
  });
});
