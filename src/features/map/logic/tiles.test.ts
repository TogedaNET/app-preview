// iOS has no tests for `TileKey`, so every case here comes from the rules in MapTileCache.swift.
import { describe, expect, it } from "vitest";
import type { MapRegion } from "~/lib/app-api/map";
import { MAX_ZOOM, MIN_ZOOM, span, tileKey, tileRegion, visibleTiles, zoomBucket } from "./tiles";

const region = (latitudeSpan: number, longitudeSpan = latitudeSpan, latitude = 0, longitude = 0): MapRegion => ({
  latitude,
  longitude,
  latitudeSpan,
  longitudeSpan,
});

describe("the tile grid", () => {
  it("sizes a tile at 360 / 2^z degrees", () => {
    expect(span(4)).toBe(22.5);
    expect(span(10)).toBe(0.3515625);
    expect(span(14)).toBe(360 / 16384);
  });

  it("picks an even bucket from the wider span, clamped to 4…14", () => {
    expect(zoomBucket(region(0.2))).toBe(10);
    expect(zoomBucket(region(0.8))).toBe(8);
    expect(zoomBucket(region(180))).toBe(4);
    expect(zoomBucket(region(0.001))).toBe(14);
    // The larger span decides: a wide, short viewport is served from the wide bucket.
    expect(zoomBucket(region(0.2, 0.8))).toBe(8);
    expect(zoomBucket(region(0.8, 0.2))).toBe(8);
  });

  it("chooses a tile at least as wide as the region, up to the widest bucket", () => {
    // The invariant the comment in MapTileCache claims, and the reason a viewport touches at most
    // 2 x 2 tiles: bucket = floor(z / 2) * 2 <= z, so the tile is never narrower than the span.
    // It holds between the two clamps. Past span(4) the bucket can no longer keep up, which is
    // exactly the case `fetchPlan` sends down its wide branch instead of asking for a grid.
    for (let degrees = 0.005; degrees <= span(MIN_ZOOM); degrees *= 1.17) {
      const z = zoomBucket(region(degrees));
      if (z === MAX_ZOOM) continue;
      expect(span(z), `${degrees}°`).toBeGreaterThanOrEqual(degrees);
    }
    // Above it, the clamp bites: a 30 degree viewport is served by a 22.5 degree tile.
    expect(span(zoomBucket(region(30)))).toBeLessThan(30);
  });

  it("keys a point by its grid cell", () => {
    expect(tileKey(4, { latitude: 0, longitude: 0 })).toEqual({ z: 4, x: 8, y: 4 });
    expect(tileKey(4, { latitude: 0, longitude: -180 }).x).toBe(0);
    expect(tileKey(4, { latitude: -90, longitude: 0 }).y).toBe(0);
  });

  it("round-trips a key through its own region", () => {
    for (const key of [
      { z: 4, x: 0, y: 0 },
      { z: 8, x: 137, y: 61 },
      { z: 14, x: 9001, y: 7300 },
    ]) {
      const centre = tileRegion(key);
      expect(tileKey(key.z, { latitude: centre.latitude, longitude: centre.longitude })).toEqual(key);
    }
  });

  it("covers one tile, two across a boundary and four across both", () => {
    // Bucket 10 tiles are 0.3515625° wide; 0.2° fits inside one, two or four of them.
    const inside = visibleTiles(region(0.2, 0.2, 0.17578125, 0.17578125));
    expect(inside).toHaveLength(1);
    const acrossOne = visibleTiles(region(0.2, 0.2, 0.17578125, 0.3515625));
    expect(acrossOne).toHaveLength(2);
    const acrossBoth = visibleTiles(region(0.2, 0.2, 0.3515625, 0.3515625));
    expect(acrossBoth).toHaveLength(4);
  });

  it("clamps a viewport at the antimeridian instead of wrapping it", () => {
    const keys = visibleTiles(region(1, 1, 0, 179.9));
    // Bucket 8: 256 columns, so the last one is 255. Nothing wraps round to column 0.
    expect([...new Set(keys.map((key) => key.x))]).toEqual([255]);
    expect(keys).toHaveLength(2);
  });
});
