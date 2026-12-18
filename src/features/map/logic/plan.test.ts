// What one camera settle fetches (iOS `fetchTiles`'s opening, which has no tests).
import { beforeEach, describe, expect, it } from "vitest";
import type { MapRegion } from "~/lib/app-api/map";
import type { MapEvent } from "~/lib/app-api/types/map";
import { fetchPlan, regionToFetch, TILE_PAGE_CAP, TILE_PAGE_SIZE, WIDE_PAGE_CAP, WIDE_PAGE_SIZE } from "./plan";
import { MapTileCache } from "./tile-cache";
import { type TileKey, tileRegion, visibleTiles } from "./tiles";

const sofia = (latitudeSpan: number, longitudeSpan = latitudeSpan): MapRegion => ({
  latitude: 42.6977,
  longitude: 23.3219,
  latitudeSpan,
  longitudeSpan,
});

let clock = 1_000_000;

/** A tile holding `count` events, named `<prefix>0`, `<prefix>1`, … */
const event = (id: string): MapEvent => ({
  id,
  title: id,
  status: "NOT_STARTED",
  participantsCount: 1,
  payment: 0,
  image: null,
  currencySymbol: "\u20AC",
  latitude: 0,
  longitude: 0,
  address: null,
  place: "",
});

describe("the fetch plan", () => {
  let cache: MapTileCache;

  beforeEach(() => {
    clock = 1_000_000;
    cache = new MapTileCache(() => clock);
  });

  const fill = (key: TileKey, prefix: string, count: number) => {
    const events = Array.from({ length: count }, (_, i) => event(`${prefix}${i}`));
    cache.insert(events);
    cache.completeTile(key, new Set(events.map((e) => e.id)), true);
  };

  it("plans grid tiles for a city-sized region", () => {
    const plan = fetchPlan(sofia(0.2), cache, false);
    expect(plan.wide).toBe(false);
    expect(plan.pageSize).toBe(TILE_PAGE_SIZE);
    expect(plan.pageCap).toBe(TILE_PAGE_CAP);
    expect(plan.keys.every((key) => key.z === 10)).toBe(true);
    expect(plan.needed).toEqual(plan.keys);
    expect(regionToFetch(plan, plan.keys[0]!)).toEqual(tileRegion(plan.keys[0]!));
  });

  it("plans one coarse request for a country-sized region", () => {
    const plan = fetchPlan(sofia(30), cache, false);
    expect(plan.wide).toBe(true);
    expect(plan.keys).toEqual([{ z: 3, x: 4, y: 2 }]);
    expect(plan.pageSize).toBe(WIDE_PAGE_SIZE);
    expect(plan.pageCap).toBe(WIDE_PAGE_CAP);
    // The raw region, not the bucket-3 cell: the key only exists so the TTL and eviction apply.
    expect(regionToFetch(plan, plan.keys[0]!)).toEqual(sofia(30));
  });

  it("treats a span of exactly one widest tile as narrow", () => {
    expect(fetchPlan(sofia(22.5), cache, false).wide).toBe(false);
    expect(fetchPlan(sofia(22.5000001), cache, false).wide).toBe(true);
    // Either axis can be the wide one.
    expect(fetchPlan(sofia(1, 30), cache, false).wide).toBe(true);
  });

  it("leaves out a tile that is still fresh", () => {
    const [first, ...rest] = visibleTiles(sofia(0.2));
    cache.completeTile(first!, new Set(), false);
    expect(fetchPlan(sofia(0.2), cache, false).needed).toEqual(rest);
  });

  it("leaves out a tile a complete ancestor already covers", () => {
    const keys = visibleTiles(sofia(0.2));
    cache.completeTile({ z: 8, x: Math.floor(keys[0]!.x / 4), y: Math.floor(keys[0]!.y / 4) }, new Set(), true);
    expect(fetchPlan(sofia(0.2), cache, false).needed).not.toContainEqual(keys[0]);
  });

  it("plans nothing when every tile is fresh", () => {
    for (const key of visibleTiles(sofia(0.2))) cache.completeTile(key, new Set(), false);
    expect(fetchPlan(sofia(0.2), cache, false).needed).toEqual([]);
  });

  it("refetches everything when forced, and forgets where paging stopped", () => {
    const keys = visibleTiles(sofia(0.2));
    for (const key of keys) cache.completeTile(key, new Set(), true);
    cache.recordPage(keys[0]!, 2, new Set(["a"]));

    const plan = fetchPlan(sofia(0.2), cache, true);
    expect(plan.needed).toEqual(keys);
    // Refresh starts the tile again from page 0 rather than resuming where it stopped.
    expect(cache.partial(keys[0]!)).toBeNull();
  });

  it("marks the visible tiles as seen, so eviction drops the region left behind", () => {
    const sydney = { latitude: -33.86, longitude: 151.2, latitudeSpan: 0.2, longitudeSpan: 0.2 };
    const here = visibleTiles(sofia(0.2))[0]!;
    const there = visibleTiles(sydney)[0]!;
    fill(here, "sofia", 250);
    clock += 1000;
    fill(there, "sydney", 250);

    // Sofia was fetched first, so without the touch it would be the one to go.
    clock += 1000;
    fetchPlan(sofia(0.2), cache, false);

    const removed = cache.evictIfNeeded(new Set());
    expect(removed.every((id) => id.startsWith("sydney"))).toBe(true);
  });
});
