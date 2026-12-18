// The world grid the map's data layer is built on, ported from iOS `TileKey` (MapTileCache.swift).
// A tile is a plain bounding box, which is exactly the shape the region search accepts.
import type { MapRegion } from "~/lib/app-api/map";

export type TileKey = { z: number; x: number; y: number };

/** A point on the map. The same shape every event, city and fix arrives in. */
export type Point = { latitude: number; longitude: number };

export const MIN_ZOOM = 4;
export const MAX_ZOOM = 14;

/** A tile's side in degrees, on both axes (`TileKey.span`). */
export function span(z: number): number {
  return 360 / 2 ** z;
}

/**
 * The bucket a region is served from, sized so a tile is at least as wide as the viewport on both
 * axes — a viewport then touches at most 2 × 2 tiles. Buckets advance in even steps (4, 6, 8, …) so
 * zooming inside a two-level band keeps hitting cached tiles instead of fetching a new grid per
 * zoom level (`TileKey.zoomBucket`).
 */
export function zoomBucket(region: MapRegion): number {
  const maxDelta = Math.max(region.latitudeSpan, region.longitudeSpan);
  const z = Math.floor(Math.log2(360 / maxDelta) / 2) * 2;
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, z));
}

/** The tile a point falls in at bucket `z` (`TileKey.key`). */
export function tileKey(z: number, point: Point): TileKey {
  const size = span(z);
  return {
    z,
    x: Math.floor((point.longitude + 180) / size),
    y: Math.floor((point.latitude + 90) / size),
  };
}

/**
 * Every tile the region touches (`TileKey.visibleTiles`). Longitude is clamped to
 * [−180, 179.999999] and latitude to [−90, 89.999999], so a viewport across the antimeridian is
 * clamped rather than wrapped — iOS does the same and it is ported as is.
 */
export function visibleTiles(region: MapRegion): TileKey[] {
  const z = zoomBucket(region);
  const size = span(z);
  const minLon = Math.max(region.longitude - region.longitudeSpan / 2, -180);
  const maxLon = Math.min(region.longitude + region.longitudeSpan / 2, 179.999999);
  const minLat = Math.max(region.latitude - region.latitudeSpan / 2, -90);
  const maxLat = Math.min(region.latitude + region.latitudeSpan / 2, 89.999999);
  const x0 = Math.floor((minLon + 180) / size);
  const x1 = Math.floor((maxLon + 180) / size);
  const y0 = Math.floor((minLat + 90) / size);
  const y1 = Math.floor((maxLat + 90) / size);
  const keys: TileKey[] = [];
  for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) keys.push({ z, x, y });
  return keys;
}

/** The region a tile covers: its centre and its side on both axes (`TileKey.region`). */
export function tileRegion({ z, x, y }: TileKey): MapRegion {
  const size = span(z);
  return {
    latitude: y * size - 90 + size / 2,
    longitude: x * size - 180 + size / 2,
    latitudeSpan: size,
    longitudeSpan: size,
  };
}

/** A tile's identity as a string, because a Map cannot key on an object (iOS keys on the struct). */
export function tileId({ z, x, y }: TileKey): string {
  return `${z}/${x}/${y}`;
}
