// Safe `localStorage`: every access in try/catch, every read validated with zod, one key prefix so
// signing out can forget all of it at once (CLAUDE.md § Security, web-rules § localStorage).
//
// Only harmless per-viewer preferences go here — a picked city, remembered filters, a draft. Never a
// token (they are httpOnly cookies since 0.2) and never personal data: a position, an email, a name.
import type { z } from "zod";

/** Every key this app writes starts with it, so `clearStored()` can find them all. */
const PREFIX = "togeda.";

/**
 * The keys, in one place. A new one is added here, not spelled out at the call site, so the set
 * stays readable and nothing collides.
 */
export const STORAGE_KEYS = {
  /** Where the feeds are centred: Current location, or a city (ticket 2.2). */
  feedLocation: `${PREFIX}feed-location`,
  /** The last five cities picked for the feeds (ticket 2.2). */
  feedRecents: `${PREFIX}feed-recents`,
  /** "Remember these filters": one feed's sort, time, distance and categories (ticket 2.3). */
  feedFiltersEvents: `${PREFIX}feed-filters.events`,
  feedFiltersClubs: `${PREFIX}feed-filters.clubs`,
  /** The last ten searches opened in each segment (ticket 2.6). */
  searchRecentsEvents: `${PREFIX}recentSearches.events`,
  searchRecentsPeople: `${PREFIX}recentSearches.people`,
  searchRecentsClubs: `${PREFIX}recentSearches.clubs`,
} as const;

export type StorageKey = (typeof STORAGE_KEYS)[keyof typeof STORAGE_KEYS];

/**
 * What is stored under `key`, or null — when nothing is there, when storage is unavailable (private
 * mode, a disabled store, the server), or when what comes back is not what the schema expects. A
 * value that fails the schema is deleted: it was written by a version that is gone, or by hand, and
 * leaving it there would fail the same way on every load.
 */
// The input type is `unknown`, not `T`: a schema may parse a looser shape than it yields — the
// search recents use `.catch([])` and two `.transform()`s — and a two-parameter `ZodType<T>` would
// infer `{}` for those (ticket 2.6's schema found this).
export function readStored<T>(key: StorageKey, schema: z.ZodType<T, z.ZodTypeDef, unknown>): T | null {
  let raw: string | null;
  try {
    raw = localStorage.getItem(key);
  } catch {
    return null;
  }
  if (raw === null) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    removeStored(key);
    return null;
  }
  const result = schema.safeParse(parsed);
  if (!result.success) {
    removeStored(key);
    return null;
  }
  return result.data;
}

/** Writes `value` as JSON. A full or unavailable store is not an error worth showing anyone. */
export function writeStored(key: StorageKey, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage unavailable or full: the preference is lost, nothing else.
  }
}

export function removeStored(key: StorageKey): void {
  try {
    localStorage.removeItem(key);
  } catch {
    // Storage unavailable.
  }
}

/**
 * Forgets everything this app stored. Called when the session ends, so the next person at the same
 * browser starts clean (iOS `FeedLocationStore.clear()` on logout).
 */
export function clearStored(): void {
  try {
    const keys: string[] = [];
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      if (key?.startsWith(PREFIX)) keys.push(key);
    }
    for (const key of keys) localStorage.removeItem(key);
  } catch {
    // Storage unavailable.
  }
}
