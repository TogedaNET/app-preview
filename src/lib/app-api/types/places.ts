// Our own /api/places routes: what the browser receives. Types only, safe for client components.
// Nothing of Google's own shape is here; the routes map every answer into these (ticket 1.4).

/** Which places a search offers: cities and towns only, or venues and addresses as well. */
export type PlaceSearchMode = "cities" | "places";

/** One row of the suggestion list while the person types. */
export type PlaceSuggestion = {
  /** Google's place id. Opaque to us: only the resolve route reads it. */
  id: string;
  /** The first line, e.g. "Sofia". Never empty. */
  main: string;
  /** The second line, e.g. "Bulgaria". Empty when Google sends none. */
  secondary: string;
};

/** A picked place, in our own shape. `address` is left out for a city (iOS sends none). */
export type ResolvedPlace = {
  name: string;
  address?: string;
  city: string;
  state: string;
  country: string;
  latitude: number;
  longitude: number;
};

/** A city or town and its point: iOS's `FeedPlace`. The feed centre (2.2) and reverse geocoding. */
export type CityPlace = {
  city: string;
  country: string;
  latitude: number;
  longitude: number;
};

export type PlaceSuggestionsResponse = { suggestions: PlaceSuggestion[] };
export type PlaceResolveResponse = { place: ResolvedPlace };
/** `null` when nothing is known at that point: every caller shows "unknown" either way. */
export type PlaceReverseResponse = { place: CityPlace | null };
