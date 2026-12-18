// Where the camera starts and where a picked place puts it (iOS `MapView.setLocation`, the search
// overlay's 5 km box).
import type { MapRegion } from "~/lib/app-api/map";
import type { Point } from "./tiles";

/** iOS's starting span, close enough to read a city's streets (`setLocation`). */
export const CITY_SPAN = 0.2;

/** The box a picked place gets: 5 km on both sides (`latitudinalMeters: 5000`). */
export const PLACE_BOX_METERS = 5000;

/** One degree of latitude, near enough everywhere (WGS84 mean). */
const METERS_PER_DEGREE = 111_320;

/**
 * Nothing to centre on: the whole world, so the map is never blank. Unreachable in practice —
 * `UserInfoDto.location` is required, so every onboarded account has a city.
 */
const WORLD: MapRegion = { latitude: 20, longitude: 0, latitudeSpan: 120, longitudeSpan: 360 };

/** `0, 0` is the backend's empty location, not a point in the Gulf of Guinea. */
const isSomewhere = (point: Point | null | undefined): point is Point =>
  point != null && !(point.latitude === 0 && point.longitude === 0);

/**
 * Where the map opens. iOS starts on the GPS fix and falls back to the feed city; the web may not
 * ask for a position without a press (CLAUDE.md § Product rules), so it starts on a city and the
 * Locate button moves it.
 *
 * `feedCity` is the seam for ticket 2.2, which owns the feed's location store; until then it is
 * always absent and the profile city is where the map opens.
 */
export function startingView(feedCity: Point | null | undefined, profileCity: Point | null | undefined): MapRegion {
  const centre = isSomewhere(feedCity) ? feedCity : isSomewhere(profileCity) ? profileCity : null;
  if (!centre) return WORLD;
  return {
    latitude: centre.latitude,
    longitude: centre.longitude,
    latitudeSpan: CITY_SPAN,
    longitudeSpan: CITY_SPAN,
  };
}

/** A box of `meters` on both sides, as degrees at that latitude: longitude narrows as you go north. */
export function metersToSpan(meters: number, latitude: number): { latitudeSpan: number; longitudeSpan: number } {
  const latitudeSpan = meters / METERS_PER_DEGREE;
  const cos = Math.cos((latitude * Math.PI) / 180);
  return {
    latitudeSpan,
    // At the poles the cosine collapses; the whole world is the honest answer there.
    longitudeSpan: cos < 0.01 ? 360 : Math.min(360, latitudeSpan / cos),
  };
}

/** The camera to use for a picked place (SPEC rule 22). */
export function placeView(point: Point): MapRegion {
  return { latitude: point.latitude, longitude: point.longitude, ...metersToSpan(PLACE_BOX_METERS, point.latitude) };
}

/** Google's bounds, as the centre-and-span the region search takes. */
export function regionFromBounds(bounds: { north: number; south: number; east: number; west: number }): MapRegion {
  const latitudeSpan = bounds.north - bounds.south;
  // A viewport across the antimeridian reports west > east.
  const longitudeSpan = bounds.east >= bounds.west ? bounds.east - bounds.west : bounds.east - bounds.west + 360;
  const longitude = bounds.west + longitudeSpan / 2;
  return {
    latitude: (bounds.north + bounds.south) / 2,
    longitude: longitude > 180 ? longitude - 360 : longitude,
    latitudeSpan,
    longitudeSpan,
  };
}
