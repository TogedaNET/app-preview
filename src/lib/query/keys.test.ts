import { QueryClient, hashKey } from "@tanstack/react-query";
import { describe, expect, it } from "vitest";
import { userKeys } from "./keys";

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
