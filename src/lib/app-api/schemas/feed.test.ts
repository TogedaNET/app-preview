// What each feed asks for by default, and what it refuses to pass on.
//
// The defaults are the one case of `UnitTests/FeedSortTests.swift` that belongs to ticket 2.1 —
// `testSortsMapToServerSortBy`, the half about each feed's own "Newest" (`GeneralData.swift:139-140`
// with `FilterViewModel.swift:26-46`). Its other cases are the filter sheet's, which 2.3 ports.
import { describe, expect, it } from "vitest";
import {
  ACTIVITY_PAGE_SIZE,
  ANY_DISTANCE,
  CLUBS_PAGE_SIZE,
  EVENTS_PAGE_SIZE,
  activityFeedQuery,
  clubsFeedQuery,
  eventsFeedQuery,
  saveEventSchema,
} from "./feed";

const where = { latitude: "42.6977", longitude: "23.3219" };

describe("what each feed asks for", () => {
  it("is iOS's page size and iOS's own Newest", () => {
    expect(eventsFeedQuery.parse(where)).toEqual({
      page: 0,
      size: EVENTS_PAGE_SIZE,
      sortBy: "NEARBY_NEWEST",
      latitude: 42.6977,
      longitude: 23.3219,
      distance: ANY_DISTANCE,
    });

    expect(clubsFeedQuery.parse(where)).toEqual({
      page: 0,
      size: CLUBS_PAGE_SIZE,
      sortBy: "CREATED_AT",
      latitude: 42.6977,
      longitude: 23.3219,
      distance: ANY_DISTANCE,
    });

    expect(activityFeedQuery.parse({})).toEqual({ page: 0, size: ACTIVITY_PAGE_SIZE });
  });

  it("is 15 events and 30 clubs", () => {
    expect(EVENTS_PAGE_SIZE).toBe(15);
    expect(CLUBS_PAGE_SIZE).toBe(30);
    expect(ACTIVITY_PAGE_SIZE).toBe(30);
  });

  it("takes the sorts the backend knows, and refuses anything else", () => {
    for (const sortBy of ["CREATED_AT", "LOCATION", "TRENDING", "NEARBY_NEWEST"]) {
      expect(eventsFeedQuery.parse({ ...where, sortBy }).sortBy).toBe(sortBy);
    }
    expect(eventsFeedQuery.safeParse({ ...where, sortBy: "CHEAPEST" }).success).toBe(false);
  });
});

describe("what a feed refuses to pass on", () => {
  it("a place that is not on the globe", () => {
    expect(eventsFeedQuery.safeParse({ latitude: "91", longitude: "0" }).success).toBe(false);
    expect(eventsFeedQuery.safeParse({ latitude: "0", longitude: "181" }).success).toBe(false);
    expect(eventsFeedQuery.safeParse({ latitude: "nowhere", longitude: "0" }).success).toBe(false);
  });

  it("a missing centre: the feeds must be told where to look", () => {
    expect(eventsFeedQuery.safeParse({}).success).toBe(false);
    expect(clubsFeedQuery.safeParse({}).success).toBe(false);
  });

  it("a distance past iOS's own Any distance, or none at all", () => {
    expect(eventsFeedQuery.safeParse({ ...where, distance: "0" }).success).toBe(false);
    expect(eventsFeedQuery.safeParse({ ...where, distance: String(ANY_DISTANCE + 1) }).success).toBe(false);
    expect(eventsFeedQuery.parse({ ...where, distance: "5000" }).distance).toBe(5000);
  });

  it("a page or a page size outside what a feed can use", () => {
    expect(eventsFeedQuery.safeParse({ ...where, page: "-1" }).success).toBe(false);
    expect(eventsFeedQuery.safeParse({ ...where, size: "0" }).success).toBe(false);
    expect(eventsFeedQuery.safeParse({ ...where, size: "500" }).success).toBe(false);
    expect(activityFeedQuery.safeParse({ size: "500" }).success).toBe(false);
  });
});

describe("the bookmark", () => {
  it("takes one direction and nothing else", () => {
    expect(saveEventSchema.parse({ save: true })).toEqual({ save: true });
    expect(saveEventSchema.safeParse({ save: "yes" }).success).toBe(false);
    expect(saveEventSchema.safeParse({}).success).toBe(false);
  });
});
