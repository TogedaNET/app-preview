// Where the feeds are centred, ported from iOS `FeedLocationStore.swift` (the `FeedLocation` enum,
// the recents, the 1 km re-name rule) and `CustomNavBar.swift:154-178` (the city button's label).
// Pure: no React, no fetch. The city place itself is 1.4's `CityPlace`, which is iOS's `FeedPlace`.
import { z } from "zod";
import type { CityPlace } from "~/lib/app-api/types/places";
import { isSameCity } from "~/features/places/logic/place";
import { readStored, removeStored, STORAGE_KEYS, writeStored } from "~/lib/storage/local";

/** A point on the globe, structurally the same as `places`' and `map`'s own. */
export type Point = { latitude: number; longitude: number };

/**
 * Where the feeds are centred (iOS `FeedLocation`):
 * - `current`: on the person, wherever their last fix put them.
 * - `place`: on a city they picked, on the city's own middle.
 */
export type FeedLocation = { kind: "current" } | { kind: "place"; place: CityPlace };

/** How many picked cities are kept (`FeedLocationStore.recentsLimit`). */
export const RECENTS_LIMIT = 5;

/** How far the person moves before their city is looked up again (`renameDistance`). */
export const RENAME_DISTANCE_M = 1000;

const cityPlaceSchema = z.object({
  city: z.string(),
  country: z.string(),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
});

const feedLocationSchema: z.ZodType<FeedLocation> = z.union([
  z.object({ kind: z.literal("current") }),
  z.object({ kind: z.literal("place"), place: cityPlaceSchema }),
]);

/** Longer than the limit is cut back on read as well as on write, so a hand-edited value can't grow it. */
const recentsSchema = z.array(cityPlaceSchema).transform((list) => list.slice(0, RECENTS_LIMIT));

/** The city a picked location is, or null on Current location (`pickedPlace`). */
export function pickedPlace(selection: FeedLocation): CityPlace | null {
  return selection.kind === "place" ? selection.place : null;
}

/**
 * The point the feeds search around: the city's own middle, or the latest fix. Null on Current
 * location before the first fix (`FeedLocation.center(gps:)`).
 */
export function locationCentre(selection: FeedLocation, fix: Point | null): Point | null {
  return selection.kind === "place"
    ? { latitude: selection.place.latitude, longitude: selection.place.longitude }
    : fix;
}

/**
 * The place to name in the UI: the picked city, or the city the person is in — null while that is
 * unknown (`FeedLocation.place(current:)`).
 */
export function locationPlace(selection: FeedLocation, current: CityPlace | null): CityPlace | null {
  return selection.kind === "place" ? selection.place : current;
}

/** The recents after a pick: the city first, the same city dropped from further down, five kept. */
export function addRecent(recents: readonly CityPlace[], place: CityPlace): CityPlace[] {
  return [place, ...recents.filter((kept) => !isSameCity(kept, place))].slice(0, RECENTS_LIMIT);
}

export function withoutRecent(recents: readonly CityPlace[], place: CityPlace): CityPlace[] {
  return recents.filter((kept) => !isSameCity(kept, place));
}

/** `0, 0` is the backend's empty location, not a point in the Gulf of Guinea (2.7's `isSomewhere`). */
export function isSomewhere(point: Point | null | undefined): point is Point {
  return point != null && !(point.latitude === 0 && point.longitude === 0);
}

/**
 * What the feeds are centred on now. The saved choice wins; with nothing saved the profile city is
 * where the web starts, because a browser may not be asked for a position without a press and every
 * account has a city (SPEC D2). iOS has no such default: it forces its city sheet instead.
 */
export function effectiveSelection(saved: FeedLocation | null, profileCity: CityPlace | null): FeedLocation {
  if (saved) return saved;
  return profileCity && isSomewhere(profileCity) ? { kind: "place", place: profileCity } : { kind: "current" };
}

/**
 * What the city button reads, and whether a real city is behind it (iOS greys the label when not).
 * It always names the place the feeds are actually centred on, which on the web can be the profile
 * city even in Current location mode — when no fix can be had, that is where the feeds look (D10).
 */
export function cityButtonLabel({
  selection,
  currentPlace,
  locating,
  fix,
  fallback,
}: {
  selection: FeedLocation;
  /** The city the latest fix was named as, null while that is unknown. */
  currentPlace: CityPlace | null;
  /** A fix is being taken, or the one we have is being named. */
  locating: boolean;
  /** The latest fix: one we hold but cannot name still means "Near you". */
  fix: Point | null;
  /** Where the feeds fall back to: the profile city, when there is one. */
  fallback: CityPlace | null;
}): { text: string; hasCity: boolean } {
  const place = locationPlace(selection, currentPlace);
  if (place) return { text: place.city, hasCity: true };
  if (locating) return { text: "Locating…", hasCity: false };
  // A fix we hold but could not name (iOS: `currentPlaceLookupFailed`).
  if (fix) return { text: "Near you", hasCity: false };
  if (fallback && isSomewhere(fallback)) return { text: fallback.city, hasCity: true };
  // Nothing picked, no profile city and no fix: the feeds have no centre at all (SPEC D2).
  return { text: "Choose a city", hasCity: false };
}

/**
 * Where the feeds search: the picked city, the latest fix, or the profile city when the chosen mode
 * cannot give a point (D10). Null only when there is no city anywhere, which is the feed's own
 * empty state.
 */
export function feedCentre(
  selection: FeedLocation,
  fix: Point | null,
  fallback: CityPlace | null,
): Point | null {
  const centre = locationCentre(selection, fix);
  if (centre) return centre;
  return fallback && isSomewhere(fallback)
    ? { latitude: fallback.latitude, longitude: fallback.longitude }
    : null;
}

/**
 * Whether a new fix should have its city looked up. A fix within 1 km of the city already named, or
 * of the point being named right now, changes nothing — a repeated fix must not restart the lookup
 * (`updateGPS`, `FeedLocationStore.swift:153-166`).
 */
export function shouldRename(
  fix: Point,
  { named, naming }: { named: Point | null; naming: Point | null },
): boolean {
  const near = (other: Point | null) => other !== null && distanceMetres(fix, other) < RENAME_DISTANCE_M;
  return !near(named) && !near(naming);
}

const EARTH_RADIUS_M = 6_371_000;
const radians = (degrees: number) => (degrees * Math.PI) / 180;

/** Great-circle distance in metres — `CLLocation.distance(from:)`. */
export function distanceMetres(a: Point, b: Point): number {
  const dLat = radians(b.latitude - a.latitude);
  const dLon = radians(b.longitude - a.longitude);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(radians(a.latitude)) * Math.cos(radians(b.latitude)) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

// The browser's side of `UserDefaults`: both keys, read through zod and forgotten on sign-out.

/** The saved choice, or null when nothing has been picked or what was there is unreadable. */
export function readFeedLocation(): FeedLocation | null {
  return readStored(STORAGE_KEYS.feedLocation, feedLocationSchema);
}

export function saveFeedLocation(selection: FeedLocation): void {
  writeStored(STORAGE_KEYS.feedLocation, selection);
}

export function readRecents(): CityPlace[] {
  return readStored(STORAGE_KEYS.feedRecents, recentsSchema) ?? [];
}

export function saveRecents(recents: readonly CityPlace[]): void {
  writeStored(STORAGE_KEYS.feedRecents, recents);
}

/** Forgets the pick and the recents (`FeedLocationStore.clear()`, called on logout). */
export function clearFeedLocation(): void {
  removeStored(STORAGE_KEYS.feedLocation);
  removeStored(STORAGE_KEYS.feedRecents);
}
