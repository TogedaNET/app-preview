// iOS has no tests for `MapTileCache`, so every case here comes from the rules in its source.
import { beforeEach, describe, expect, it } from "vitest";
import type { MapEvent } from "~/lib/app-api/types/map";
import { MapTileCache, MAX_EVENTS } from "./tile-cache";
import type { TileKey } from "./tiles";

let clock = 1_000_000;
const now = () => clock;
const seconds = (n: number) => {
  clock += n * 1000;
};

const event = (id: string, latitude = 0, longitude = 0): MapEvent => ({
  id,
  title: id,
  status: "NOT_STARTED",
  participantsCount: 1,
  payment: 0,
  image: null,
  currencySymbol: "€",
  latitude,
  longitude,
  address: null,
  place: "Sofia, Bulgaria",
});

const ids = (...names: string[]) => new Set(names);
const tile: TileKey = { z: 10, x: 500, y: 300 };

describe("the tile cache", () => {
  let cache: MapTileCache;

  beforeEach(() => {
    clock = 1_000_000;
    cache = new MapTileCache(now);
  });

  it("trusts a tile for three minutes", () => {
    cache.completeTile(tile, ids("a"), true);
    expect(cache.isFresh(tile)).toBe(true);
    seconds(179);
    expect(cache.isFresh(tile)).toBe(true);
    seconds(2);
    expect(cache.isFresh(tile)).toBe(false);
  });

  it("knows nothing about a tile it has never fetched", () => {
    expect(cache.isFresh(tile)).toBe(false);
    expect(cache.coveredByCompleteAncestor(tile)).toBe(false);
  });

  describe("coveredByCompleteAncestor", () => {
    // Buckets step by two, so each hop up quarters the coordinates: 10/500/300 -> 8/125/75 -> …
    const grandparent: TileKey = { z: 8, x: 125, y: 75 };
    const greatGrandparent: TileKey = { z: 6, x: 31, y: 18 };

    it("is true for a fresh, complete ancestor", () => {
      cache.completeTile(grandparent, ids("a"), true);
      expect(cache.coveredByCompleteAncestor(tile)).toBe(true);
    });

    it("walks further up than one hop", () => {
      cache.completeTile(greatGrandparent, ids("a"), true);
      expect(cache.coveredByCompleteAncestor(tile)).toBe(true);
    });

    it("is false for an ancestor that stopped at the page cap", () => {
      cache.completeTile(grandparent, ids("a"), false);
      expect(cache.coveredByCompleteAncestor(tile)).toBe(false);
    });

    it("is false once the ancestor is stale", () => {
      cache.completeTile(grandparent, ids("a"), true);
      seconds(181);
      expect(cache.coveredByCompleteAncestor(tile)).toBe(false);
    });

    it("is false at the widest bucket, which has no ancestor", () => {
      cache.completeTile({ z: 4, x: 7, y: 4 }, ids("a"), true);
      expect(cache.coveredByCompleteAncestor({ z: 4, x: 31, y: 18 })).toBe(false);
    });
  });

  it("resumes an interrupted tile only while its partial is fresh", () => {
    cache.recordPage(tile, 2, ids("a", "b"));
    expect(cache.partial(tile)?.nextPage).toBe(2);
    seconds(179);
    expect(cache.partial(tile)?.ids).toEqual(ids("a", "b"));
    seconds(2);
    // The server's page listing has likely shifted by now: resuming would skip events.
    expect(cache.partial(tile)).toBeNull();
  });

  it("drops a partial on demand, and when the tile finishes", () => {
    cache.recordPage(tile, 1, ids("a"));
    cache.clearPartials([tile]);
    expect(cache.partial(tile)).toBeNull();

    cache.recordPage(tile, 1, ids("a"));
    cache.completeTile(tile, ids("a"), true);
    expect(cache.partial(tile)).toBeNull();
  });

  it("stores only the events it has not seen", () => {
    expect(cache.insert([event("a"), event("b")]).map((e) => e.id)).toEqual(["a", "b"]);
    expect(cache.insert([event("b"), event("c")]).map((e) => e.id)).toEqual(["c"]);
    expect(cache.insert([event("c")])).toEqual([]);
    expect(cache.size).toBe(3);
  });

  it("reports the events that have left a tile", () => {
    cache.insert([event("a"), event("b")]);
    cache.completeTile(tile, ids("a", "b"), true);
    expect(cache.completeTile(tile, ids("a"), true)).toEqual(["b"]);
    expect(cache.event("b")).toBeUndefined();
    expect(cache.event("a")).toBeDefined();
  });

  it("keeps an event another tile still lists", () => {
    const neighbour: TileKey = { z: 10, x: 501, y: 300 };
    cache.insert([event("a")]);
    cache.completeTile(tile, ids("a"), true);
    cache.completeTile(neighbour, ids("a"), true);
    // An event on a tile boundary comes back in both tiles; losing one must not forget it.
    expect(cache.completeTile(tile, ids(), true)).toEqual([]);
    expect(cache.event("a")).toBeDefined();
  });

  describe("eviction", () => {
    /** Fills a tile with `count` events, named `<prefix>0`, `<prefix>1`, … */
    const fill = (key: TileKey, prefix: string, count: number) => {
      const events = Array.from({ length: count }, (_, i) => event(`${prefix}${i}`));
      cache.insert(events);
      cache.completeTile(key, new Set(events.map((e) => e.id)), true);
    };

    const older: TileKey = { z: 10, x: 1, y: 1 };
    const newer: TileKey = { z: 10, x: 2, y: 2 };
    const onScreen: TileKey = { z: 10, x: 3, y: 3 };

    it("does nothing under the ceiling", () => {
      fill(older, "a", 10);
      expect(cache.evictIfNeeded(new Set())).toEqual([]);
      expect(cache.size).toBe(10);
    });

    it("drops the least-recently-visible off-screen tile", () => {
      fill(older, "a", 200);
      seconds(1);
      fill(newer, "b", 200);
      seconds(1);
      fill(onScreen, "c", 50);
      expect(cache.size).toBe(MAX_EVENTS + 50);

      const removed = cache.evictIfNeeded(new Set(["10/3/3"]));
      expect(removed).toHaveLength(200);
      expect(removed.every((id) => id.startsWith("a"))).toBe(true);
      expect(cache.size).toBe(250);
    });

    it("follows `touch`: a tile seen again is no longer the oldest", () => {
      fill(older, "a", 200);
      seconds(1);
      fill(newer, "b", 200);
      seconds(1);
      cache.touch([older]);
      fill(onScreen, "c", 50);

      expect(cache.evictIfNeeded(new Set(["10/3/3"])).every((id) => id.startsWith("b"))).toBe(true);
    });

    it("stops when every remaining tile is on screen", () => {
      fill(older, "a", 250);
      fill(newer, "b", 250);
      const removed = cache.evictIfNeeded(new Set(["10/1/1", "10/2/2"]));
      // Over the ceiling, but nothing may be dropped: both tiles are what the person is looking at.
      expect(removed).toEqual([]);
      expect(cache.size).toBe(500);
    });
  });
});
