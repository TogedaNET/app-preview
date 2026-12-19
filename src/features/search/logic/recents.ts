// The recent-searches list: what it holds, how it changes, and how a stored one is read back
// (iOS `RecentSearchesViewModel`). Pure — the storage itself is in `hooks/useRecentSearches`, so
// every rule here is tested without a browser.
import { z } from "zod";
import type { RecentSnapshot } from "~/lib/app-api/types/search";
import type { ClubCardData, EventCardData } from "~/lib/app-api/types/users";
import type { SearchPerson } from "~/lib/app-api/types/search";
import { STORAGE_KEYS, type StorageKey } from "~/lib/storage/local";
import { fullName } from "./dto";
import type { SearchSegment } from "./segments";

/** Ten per segment (`RecentSearchesViewModel.swift:45`). */
export const RECENTS_LIMIT = 10;

/**
 * Where each segment's list is kept. iOS uses `recentSearches<Category>` in `UserDefaults`
 * (`GeneralData.swift:292-293`); the web keeps the same shape under the `togeda.` prefix, so
 * signing out clears it with everything else (`clearStored`).
 */
const RECENTS_KEYS: Record<SearchSegment, StorageKey> = {
  events: STORAGE_KEYS.searchRecentsEvents,
  people: STORAGE_KEYS.searchRecentsPeople,
  clubs: STORAGE_KEYS.searchRecentsClubs,
};

export const recentsKey = (segment: SearchSegment): StorageKey => RECENTS_KEYS[segment];

/**
 * One stored row. Loose on purpose, as iOS is: a snapshot kept small "so schema changes can't break
 * decoding". Anything without an id and a title is dropped rather than drawn as a blank row.
 */
const storedRecent = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  subtitle: z.string().optional(),
  image: z.string().optional(),
  userRole: z.enum(["NORMAL", "ADMINISTRATOR", "PARTNER", "AMBASSADOR", "BLOCKED"]).optional(),
}) satisfies z.ZodType<RecentSnapshot, z.ZodTypeDef, unknown>;

/**
 * A stored list, read back: rows that don't fit are dropped, anything that isn't a list reads as
 * empty, and the result is capped — so a hand-edited store cannot grow the list beyond ten.
 */
export const recentsSchema = z
  .array(z.unknown())
  .catch([])
  .transform((rows) =>
    rows.flatMap((row) => {
      const parsed = storedRecent.safeParse(row);
      return parsed.success ? [parsed.data] : [];
    }),
  )
  .transform((rows) => rows.slice(0, RECENTS_LIMIT));

/**
 * The item moved to the front, with any older copy of it removed, and the list cut to ten
 * (`RecentSearchesViewModel.add`). Re-adding something refreshes it in place rather than
 * duplicating it, which is also how an opened recent gets its new title.
 */
export function addRecent(list: readonly RecentSnapshot[], item: RecentSnapshot): RecentSnapshot[] {
  return [item, ...list.filter((row) => row.id !== item.id)].slice(0, RECENTS_LIMIT);
}

/** One row out, the rest in order (`RecentSearchesViewModel.remove`). */
export function removeRecent(list: readonly RecentSnapshot[], id: string): RecentSnapshot[] {
  return list.filter((row) => row.id !== id);
}

// What a result row remembers when it is opened (iOS's three `RecentSearchItem` inits). The browser
// makes these from what the search route already sent it; the same five fields come back from
// `/api/search/recents/[kind]/[id]` when a recent is opened again.

export const eventRecent = (event: EventCardData): RecentSnapshot => ({
  id: event.id,
  title: event.title,
  subtitle: fullName(event.owner),
  ...(event.image === null ? {} : { image: event.image }),
});

export const personRecent = (person: SearchPerson): RecentSnapshot => ({
  id: person.id,
  title: fullName(person),
  userRole: person.userRole,
  ...(person.photo === undefined ? {} : { image: person.photo }),
});

export const clubRecent = (club: ClubCardData): RecentSnapshot => ({
  id: club.id,
  title: club.title,
  ...(club.image === null ? {} : { image: club.image }),
});
