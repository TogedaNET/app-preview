// SPEC rule 11: the chips under an event card, and ClubCellTags for a club. iOS has no unit test
// for either, so the cases come from the rules and from PostTags.swift / ClubCellTags.swift.
import { describe, expect, it } from "vitest";
import type { FeedClub, FeedEvent } from "~/lib/app-api/types/feed";
import { clubTags, eventTags } from "./tags";

/** Local time, so the formatted date and time are the ones a viewer in this zone would read. */
const at = (y: number, m: number, d: number, h = 0, min = 0) => new Date(y, m - 1, d, h, min).toISOString();

const NOW = new Date(2026, 11, 20, 9, 0);

const event = (over: Partial<FeedEvent> = {}): FeedEvent => ({
  id: "EV1",
  title: "Padel at nine",
  status: "NOT_STARTED",
  currentUserStatus: "NOT_PARTICIPATING",
  accessibility: "PUBLIC",
  askToJoin: false,
  needsLocationalConfirmation: false,
  savedByCurrentUser: false,
  participantsCount: 4,
  image: null,
  owner: { id: "US1", firstName: "Ada", lastName: "Lovelace" },
  isOwner: false,
  price: "Free",
  place: "Sofia, Bulgaria",
  hasTierLimit: false,
  ...over,
});

const labels = (e: FeedEvent) => eventTags(e, NOW).map((tag) => tag.label);

describe("an event's chips", () => {
  it("are price, date, time, who is going, where and how you get in, in that order", () => {
    const tags = eventTags(
      event({ price: "€20", fromDate: at(2026, 12, 24, 18, 30), participantsCount: 4, maximumPeople: 10 }),
      NOW,
    );

    expect(tags).toEqual([
      { icon: "ticket", label: "€20" },
      { icon: "calendar", label: "24.12" },
      { icon: "clock", label: "18:30" },
      { icon: "users", label: "4/10" },
      { icon: "map-pin", label: "Sofia, Bulgaria" },
      { icon: "globe-alt", label: "Public" },
    ]);
  });

  it("says Any Day when the event has no dates, and shows no time", () => {
    expect(labels(event())).toEqual(["Free", "Any Day", "4", "Sofia, Bulgaria", "Public"]);
  });

  it("says Any Day for an end date with no start, as iOS falls through to", () => {
    expect(labels(event({ toDate: at(2026, 12, 24, 20, 0) }))).toContain("Any Day");
  });

  it("writes one date when the event starts and ends on the same day", () => {
    const tags = labels(event({ fromDate: at(2026, 12, 24, 18, 0), toDate: at(2026, 12, 24, 21, 0) }));
    expect(tags).toContain("24.12");
    expect(tags).toContain("18:00 - 21:00");
  });

  it("writes a range when it runs over two days", () => {
    expect(labels(event({ fromDate: at(2026, 12, 24, 18, 0), toDate: at(2026, 12, 26, 18, 0) }))).toContain(
      "24.12 - 26.12",
    );
  });

  it("writes one time when the start and the end are the same minute", () => {
    expect(labels(event({ fromDate: at(2026, 12, 24, 18, 0), toDate: at(2026, 12, 26, 18, 0) }))).toContain("18:00");
  });

  it("writes Today and Tomorrow as iOS does", () => {
    expect(labels(event({ fromDate: at(2026, 12, 20, 19, 0) }))).toContain("Today");
    expect(labels(event({ fromDate: at(2026, 12, 21, 19, 0) }))).toContain("Tomorrow");
  });

  it("counts people through formatBigNumbers", () => {
    expect(labels(event({ participantsCount: 1500 }))).toContain("1.5K");
    expect(labels(event({ participantsCount: 1500, maximumPeople: 2000 }))).toContain("1.5K/2.0K");
  });

  it("cuts the place at 25 characters", () => {
    expect(labels(event({ place: "Veliko Tarnovo, Veliko Tarnovo Province, Bulgaria" }))).toContain(
      "Veliko Tarnovo, Veliko Ta...",
    );
  });

  it("says Ask to join instead of the visibility", () => {
    expect(labels(event({ askToJoin: true, accessibility: "PRIVATE" }))).toContain("Ask to join");
    expect(labels(event({ accessibility: "PRIVATE" }))).toContain("Private");
  });

  it("adds Confirm Location and Tier Limit only when they apply", () => {
    expect(labels(event())).not.toContain("Confirm Location");
    expect(labels(event())).not.toContain("Tier Limit");

    const both = labels(event({ needsLocationalConfirmation: true, hasTierLimit: true }));
    expect(both.slice(-2)).toEqual(["Confirm Location", "Tier Limit"]);
  });
});

const club = (over: Partial<FeedClub> = {}): FeedClub => ({
  id: "CL1",
  title: "Sofia Padel",
  accessibility: "PUBLIC",
  askToJoin: false,
  membersCount: 120,
  image: null,
  owner: { id: "US1", firstName: "Ada", lastName: "Lovelace" },
  isOwner: false,
  hasTiers: false,
  place: "Sofia, Bulgaria",
  members: [],
  memberCountLabel: "",
  coords: { latitude: 42.69, longitude: 23.32 },
  status: {
    currentUserStatus: "NOT_PARTICIPATING",
    currentUserRole: "NORMAL",
    hasTiers: false,
    askToJoin: false,
    bannedForCurrentUser: false,
    subscriptionTierId: null,
    subscriptionTierName: null,
    subscriptionStatus: null,
    isOwner: false,
    membersCount: 120,
  },
  ...over,
});

describe("a club's chips", () => {
  it("are where it is, how you get in and how many are in", () => {
    expect(clubTags(club())).toEqual([
      { icon: "map-pin", label: "Sofia, Bulgaria" },
      { icon: "globe-alt", label: "Public" },
      { icon: "users", label: "120" },
    ]);
  });

  it("adds Has Tiers for a club with tiers", () => {
    expect(clubTags(club({ hasTiers: true })).map((tag) => tag.label)).toEqual([
      "Sofia, Bulgaria",
      "Public",
      "120",
      "Has Tiers",
    ]);
  });

  it("cuts the place and prefers Ask to join, like the event card", () => {
    const tags = clubTags(club({ askToJoin: true, place: "Veliko Tarnovo, Veliko Tarnovo Province, Bulgaria" }));
    expect(tags.map((tag) => tag.label)).toEqual(["Veliko Tarnovo, Veliko Ta...", "Ask to join", "120"]);
  });
});
