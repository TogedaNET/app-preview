import { QueryClient, hashKey } from "@tanstack/react-query";
import { describe, expect, it } from "vitest";
import { feedKeys, userKeys } from "./keys";

/**
 * The profile's strips and the full list pages read the same two lists in two different shapes: a
 * plain query holding `{ items, listCount, lastPage }`, and an infinite query holding
 * `{ pages, pageParams }`. Sharing a cache key handed whichever mounted second the other's data,
 * and TanStack reads `pages.length` while building the infinite observer — so the page threw during
 * render. Clicking View All on a profile was enough to hit it.
 */
describe("userKeys: the paged lists do not share the strips' keys", () => {
  const id = "US1";

  it("keeps the strip and the paged list apart", () => {
    expect(hashKey(userKeys.userEvents(id))).not.toBe(hashKey(userKeys.userEventsPaged(id)));
    expect(hashKey(userKeys.userClubs(id))).not.toBe(hashKey(userKeys.userClubsPaged(id)));
  });

  it("keeps all four apart from each other", () => {
    const hashes = [
      userKeys.userEvents(id),
      userKeys.userClubs(id),
      userKeys.userEventsPaged(id),
      userKeys.userClubsPaged(id),
    ].map(hashKey);
    expect(new Set(hashes).size).toBe(4);
  });

  it("still clears both when the profile is invalidated", () => {
    const client = new QueryClient();
    for (const key of [
      userKeys.user(id),
      userKeys.userStats(id),
      userKeys.userEvents(id),
      userKeys.userEventsPaged(id),
      userKeys.userClubs(id),
      userKeys.userClubsPaged(id),
    ]) {
      client.setQueryData(key, { marker: true });
    }

    void client.invalidateQueries({ queryKey: userKeys.user(id) });
    const stale = client
      .getQueryCache()
      .getAll()
      .filter((query) => query.isStaleByTime(Infinity));
    expect(stale).toHaveLength(6);
  });

  it("does not reach another person's profile", () => {
    const client = new QueryClient();
    client.setQueryData(userKeys.userEventsPaged("US1"), { marker: true });
    client.setQueryData(userKeys.userEventsPaged("US2"), { marker: true });

    void client.invalidateQueries({ queryKey: userKeys.user("US1") });
    const fresh = client
      .getQueryCache()
      .getAll()
      .filter((query) => !query.isStaleByTime(Infinity));
    expect(fresh).toHaveLength(1);
    expect(fresh[0]?.queryKey).toEqual(userKeys.userEventsPaged("US2"));
  });
});

/**
 * The feeds (ticket 2.1). Each search is its own list, so changing the city or the sort does not
 * overwrite the rows somebody has scrolled through — and the three feeds never share an entry.
 */
describe("feedKeys", () => {
  const sofia = { latitude: 42.6977, longitude: 23.3219, distance: 3_000_000, sortBy: "NEARBY_NEWEST" } as const;

  it("gives a different search a different list", () => {
    expect(hashKey(feedKeys.events(sofia))).not.toBe(hashKey(feedKeys.events({ ...sofia, sortBy: "TRENDING" })));
    expect(hashKey(feedKeys.events(sofia))).not.toBe(hashKey(feedKeys.events({ ...sofia, latitude: 51.5 })));
    expect(hashKey(feedKeys.events(sofia))).not.toBe(hashKey(feedKeys.events({ ...sofia, distance: 50_000 })));
  });

  it("gives the same search the same list", () => {
    expect(hashKey(feedKeys.events({ ...sofia }))).toBe(hashKey(feedKeys.events({ ...sofia })));
  });

  it("keeps the three feeds apart", () => {
    const hashes = [feedKeys.events(sofia), feedKeys.clubs(sofia), feedKeys.activity()].map(hashKey);
    expect(new Set(hashes).size).toBe(3);
  });
});
