// What one camera settle has to fetch, ported from iOS `MapViewModel.fetchTiles`'s opening.
import type { MapRegion } from "~/lib/app-api/map";
import type { MapTileCache } from "./tile-cache";
import { MIN_ZOOM, span, type TileKey, tileKey, tileRegion, visibleTiles } from "./tiles";

/** Per grid tile (iOS `pageSize`, `pageCap`). */
export const TILE_PAGE_SIZE = 30;
export const TILE_PAGE_CAP = 3;

/** A country-or-wider region: one bigger page, and only one (iOS's wide branch). */
export const WIDE_PAGE_SIZE = 50;
export const WIDE_PAGE_CAP = 1;

export type FetchPlan = {
  /** The region the camera settled on. */
  region: MapRegion;
  /** True for a span wider than a bucket-4 tile: country and world zoom. */
  wide: boolean;
  /** Every tile on screen, fresh or not. */
  keys: TileKey[];
  /** The tiles this settle has to fetch. Empty means nothing to do. */
  needed: TileKey[];
  pageSize: number;
  pageCap: number;
};

/**
 * The plan for a settled camera, and the two bookkeeping steps that go with it: the visible tiles
 * are marked as seen (so eviction spares them) and, when forced, their partials are dropped so a
 * Refresh really refetches rather than resuming.
 *
 * A wide region is fetched as a single request for the raw region, keyed as the bucket-3 cell of its
 * centre so the TTL and eviction still apply to it.
 */
export function fetchPlan(region: MapRegion, cache: MapTileCache, force: boolean): FetchPlan {
  const wide = Math.max(region.latitudeSpan, region.longitudeSpan) > span(MIN_ZOOM);
  const keys = wide ? [tileKey(MIN_ZOOM - 1, { latitude: region.latitude, longitude: region.longitude })] : visibleTiles(region);
  cache.touch(keys);
  if (force) cache.clearPartials(keys);
  const needed = keys.filter((key) => force || (!cache.isFresh(key) && !cache.coveredByCompleteAncestor(key)));
  return {
    region,
    wide,
    keys,
    needed,
    pageSize: wide ? WIDE_PAGE_SIZE : TILE_PAGE_SIZE,
    pageCap: wide ? WIDE_PAGE_CAP : TILE_PAGE_CAP,
  };
}

/** What to ask the server for: the raw region when wide, else the tile's own bounds. */
export function regionToFetch(plan: FetchPlan, key: TileKey): MapRegion {
  return plan.wide ? plan.region : tileRegion(key);
}
