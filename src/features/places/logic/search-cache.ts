// A field's memory of the answers it has had, so going back a character doesn't buy the same
// search from Google twice. In memory only, for the life of the component: Google's terms allow
// caching autocomplete answers within a session, and nothing here is written to storage.
import type { PlaceSearchMode, PlaceSuggestion } from "~/lib/app-api/types/places";
import type { Point } from "./place";

/** The newest answers a field keeps. */
export const CACHE_LIMIT = 20;

/** One answer is one query in one mode around one centre; the typed case doesn't change it. */
export function searchCacheKey(mode: PlaceSearchMode, bias: Point | undefined, query: string): string {
  const centre = bias ? `${bias.latitude},${bias.longitude}` : "";
  return `${mode}|${centre}|${query.trim().toLowerCase()}`;
}

/** Keeps this answer and drops the oldest once there are more than `CACHE_LIMIT`. */
export function rememberAnswer(
  cache: Map<string, PlaceSuggestion[]>,
  key: string,
  rows: PlaceSuggestion[],
): Map<string, PlaceSuggestion[]> {
  // Re-inserting moves the key to the end, so the oldest is always the first.
  cache.delete(key);
  cache.set(key, rows);
  const oldest = cache.keys().next();
  if (cache.size > CACHE_LIMIT && !oldest.done) cache.delete(oldest.value);
  return cache;
}
