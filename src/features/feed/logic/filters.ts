// What the feed's filter sheet sets, ported from iOS `FilterViewModel.swift`, `Filter.swift` and
// `FeedFilterStore.swift`. Pure: no React, no fetch, no `Date.now()` unless it is handed in.
//
// Three shapes, and the difference matters:
// - `FeedFilters` is what the sheet and the feed hold now, already interpreted.
// - `StoredFilters` is what "Remember these filters" writes. Its `time` is a plain string, as iOS
//   stores it, so a name that no longer exists can be read back and turned into Anytime instead of
//   throwing the whole save away (iOS `SavedFeedFilter.timeFilter`).
// - `FeedSearch` is what the feed asks the route for; `filterSearch()` at the bottom is the one
//   place the first becomes the third.
import { z } from "zod";
import type { PostSort } from "~/lib/api/types";
import type { FeedSearch } from "~/lib/app-api/feed";
import { ANY_DISTANCE } from "~/lib/app-api/schemas/feed";
import { parseCalendarDate } from "~/lib/format/dates";
import { CATEGORIES } from "~/lib/catalog/categories";
import { readStored, removeStored, STORAGE_KEYS, writeStored } from "~/lib/storage/local";

/** The two feeds that have filters. The friends feed has none, so it is not one of these. */
export type FeedKind = "events" | "clubs";

// --- Sort (iOS `SortType`) ---

/**
 * How a feed is ordered, by what the sheet calls it. iOS names the middle case `created_at`, which
 * is the clubs wire value and made `toPostFilterType` read as a bug (`created_at → NEARBY_NEWEST`);
 * the names here are the UI's and the wire mapping below is iOS's, unchanged (SPEC D9).
 */
export type FeedSort = "trending" | "newest" | "location";

const EVENT_SORTS = ["trending", "newest", "location"] as const satisfies readonly FeedSort[];
const CLUB_SORTS = ["newest", "location"] as const satisfies readonly FeedSort[];

/** Both feeds open on Newest (`FilterOptions.eventSortFilter` / `clubSortFilter`, both `.created_at`). */
export const DEFAULT_SORT: FeedSort = "newest";

/** What this feed offers, in iOS's order (`FilterViewModel.init`). */
export function sortOptions(kind: FeedKind): readonly FeedSort[] {
  return kind === "events" ? EVENT_SORTS : CLUB_SORTS;
}

/** The pill's label (`SortType.toString`). */
export function sortLabel(sort: FeedSort): string {
  return sort === "trending" ? "Trending" : sort === "newest" ? "Newest" : "Location";
}

/** `SortType.toPostFilterType`. */
export function postSortBy(sort: FeedSort): PostSort {
  return sort === "trending" ? "TRENDING" : sort === "newest" ? "NEARBY_NEWEST" : "LOCATION";
}

/** `SortType.toClubFilterType`. Clubs never offer Trending, but the mapping is iOS's. */
export function clubSortBy(sort: FeedSort): PostSort {
  return sort === "trending" ? "TRENDING" : sort === "newest" ? "CREATED_AT" : "LOCATION";
}

export function feedSortBy(kind: FeedKind, sort: FeedSort): PostSort {
  return kind === "events" ? postSortBy(sort) : clubSortBy(sort);
}

/**
 * The line under the pills (`AllInOneFilterView.swift:62-73`): two of the three sorts explain
 * themselves, and clubs say nothing about Newest.
 */
export function sortHint(kind: FeedKind, sort: FeedSort): string | null {
  if (sort === "trending") return "Popular, new and soon-starting events near this location come first.";
  if (sort === "newest" && kind === "events") return "Newest events near this location come first, then farther out.";
  return null;
}

// --- Time (iOS `TimeFilter.timeFilterOptions`) ---

export const TIME_OPTIONS = [
  "Anytime",
  "Today",
  "Tomorrow",
  "This Week",
  "This Month",
  "This Year",
  "Custom",
] as const;

export type TimeOption = (typeof TIME_OPTIONS)[number];

/**
 * How far past *now* each window reaches, in days (`Filter.swift:17-23`). Note that iOS's
 * "Tomorrow" also starts at now, so it includes today; ported as it is.
 */
const WINDOW_DAYS: Partial<Record<TimeOption, number>> = {
  Today: 1,
  Tomorrow: 2,
  "This Week": 7,
  "This Month": 30,
  "This Year": 365,
};

const DAY_MS = 24 * 60 * 60 * 1000;

/** The end of a custom range is at least this far after its start (`CustomDateRangePill`'s `in:`). */
export const MIN_CUSTOM_RANGE_MS = 15 * 60 * 1000;

/** What a feed asks for: both null on Anytime. */
export type DateRange = { from: Date | null; to: Date | null };

/**
 * The window an option means, measured from `now`. iOS builds these once at launch, so "Today"
 * means the day the app started until it is killed — its own comment says so. The web asks when
 * Submit is pressed (SPEC D8).
 */
export function timeRange(filters: FeedFilters, now: Date): DateRange {
  if (filters.time === "Custom") {
    return { from: parseStored(filters.customFrom), to: parseStored(filters.customTo) };
  }
  const days = WINDOW_DAYS[filters.time];
  if (days === undefined) return { from: null, to: null };
  return { from: now, to: new Date(now.getTime() + days * DAY_MS) };
}

/** The end a custom range must have, given its start: never nearer than 15 minutes. */
export function clampCustomEnd(from: Date, to: Date): Date {
  const earliest = from.getTime() + MIN_CUSTOM_RANGE_MS;
  return to.getTime() < earliest ? new Date(earliest) : to;
}

/**
 * The same instant moved to the day `value` names ("2026-12-21"), keeping its time of day. iOS's
 * two pickers show the date alone over `Date` values that keep the time they were made with, which
 * is how "end at least 15 minutes after start" can hold on one calendar day (SPEC D2). Null when
 * `value` is not a date — an empty field, or one cleared by hand.
 */
export function withCalendarDate(instant: Date, value: string): Date | null {
  const day = parseCalendarDate(value);
  if (day === null) return null;
  const moved = new Date(instant);
  moved.setFullYear(day.getFullYear(), day.getMonth(), day.getDate());
  return moved;
}

/** The two instants a custom range opens on: now, and a quarter of an hour later (`Filter.swift:22`). */
export function newCustomRange(now: Date): { from: Date; to: Date } {
  return { from: now, to: new Date(now.getTime() + MIN_CUSTOM_RANGE_MS) };
}

// --- Distance (iOS `SwiftUISlider`) ---

/** The highest concrete distance the slider reports, in km (`SwiftUISlider.maxValue`). */
export const MAX_DISTANCE_KM = 300;

/** Whether the slider is in its "Any distance" detent (`FilterViewModel.isAnyDistance`). */
export function isAnyDistance(distance: number): boolean {
  return distance >= ANY_DISTANCE;
}

/** The readout beside the Distance heading. */
export function distanceLabel(distance: number): string {
  return isAnyDistance(distance) ? "Any distance" : `${distance} km`;
}

// --- Categories (iOS `Category.Categories`) ---

const CATEGORY_NAMES = CATEGORIES.map((category) => category.name);

/** The picked names that are still offered, in the order they were picked (`categoryList`). */
export function offeredCategories(names: readonly string[]): string[] {
  return names.filter((name) => CATEGORY_NAMES.includes(name));
}

/** The feed's `categories` query: lowercased names, or nothing at all when none are picked (`categoryQuery`). */
export function categoryQuery(names: readonly string[]): string[] | undefined {
  const query = offeredCategories(names).map((name) => name.toLowerCase());
  return query.length > 0 ? query : undefined;
}

// --- The filters themselves ---

export type FeedFilters = {
  sort: FeedSort;
  time: TimeOption;
  /** ISO instants, set only while `time` is "Custom" (iOS keeps them only then too). */
  customFrom: string | null;
  customTo: string | null;
  /** Kilometres, 1–300, or `ANY_DISTANCE`. */
  distance: number;
  /** Category names, in the order they were picked. */
  categories: string[];
};

/** A feed with nothing set (`FilterViewModel`'s published defaults). */
export function defaultFilters(): FeedFilters {
  return {
    sort: DEFAULT_SORT,
    time: "Anytime",
    customFrom: null,
    customTo: null,
    distance: ANY_DISTANCE,
    categories: [],
  };
}

/**
 * Reset (`FilterViewModel.resetFilter`): back to the defaults. It leaves the Remember choice and
 * the location alone, and it does not submit — which is the sheet's business, not this function's.
 */
export const resetFilters = defaultFilters;

/**
 * The applied filters differ from the defaults, so the filter button wears its dot
 * (`PostsViewModel.hasCustomFilter`, `ClubsViewModel.hasCustomFilter`). Clubs have no date window,
 * so a stray saved one must not light their dot.
 */
export function hasCustomFilter(kind: FeedKind, filters: FeedFilters): boolean {
  if (filters.sort !== DEFAULT_SORT) return true;
  if (filters.distance < ANY_DISTANCE) return true;
  if (filters.categories.length > 0) return true;
  return kind === "events" && filters.time !== "Anytime";
}

// --- "Remember these filters" (iOS `FeedFilterStore`) ---

/**
 * What is written. `time` is a plain string, as iOS's `SavedFeedFilter.time` is, so a name that a
 * later version drops still decodes and becomes Anytime rather than deleting the whole save.
 */
export type StoredFilters = {
  sort: FeedSort;
  time: string;
  customFrom: string | null;
  customTo: string | null;
  distance: number;
  categories: string[];
};

/**
 * The shape must be right or the save counts as nothing at all, exactly as iOS's `Codable` decode
 * returns nil — `readStored` then deletes it. The *values* are interpreted by `interpret()`.
 */
const storedSchema: z.ZodType<StoredFilters, z.ZodTypeDef, unknown> = z.object({
  sort: z.enum(["trending", "newest", "location"]),
  time: z.string(),
  customFrom: z.string().nullable(),
  customTo: z.string().nullable(),
  distance: z.number().int(),
  categories: z.array(z.string()),
});

const KEYS = {
  events: STORAGE_KEYS.feedFiltersEvents,
  clubs: STORAGE_KEYS.feedFiltersClubs,
} as const;

/** What the sheet's choices are written as (`SavedFeedFilter.init(_ vm:)`). */
export function toStored(filters: FeedFilters): StoredFilters {
  const custom = filters.time === "Custom";
  return {
    sort: filters.sort,
    time: filters.time,
    customFrom: custom ? filters.customFrom : null,
    customTo: custom ? filters.customTo : null,
    distance: filters.distance,
    categories: [...filters.categories],
  };
}

/**
 * The saved filters as the feed and the sheet should open with them. Three things are cut down,
 * all of them iOS's (`FilterViewModel.init`, `SavedFeedFilter.timeFilter`, `categoryList`):
 * a sort this feed does not offer, a custom range that has already ended (or an unknown time
 * name), and a category that is no longer offered.
 */
export function interpret(stored: StoredFilters, kind: FeedKind, now: Date): FeedFilters {
  const offered = sortOptions(kind);
  const sort = offered.includes(stored.sort) ? stored.sort : DEFAULT_SORT;
  const named = TIME_OPTIONS.find((option) => option === stored.time);
  const to = parseStored(stored.customTo);
  const keepsCustom = stored.customFrom !== null && to !== null && to.getTime() > now.getTime();
  const time: TimeOption = named === undefined ? "Anytime" : named === "Custom" && !keepsCustom ? "Anytime" : named;
  const custom = time === "Custom";
  return {
    sort,
    time,
    customFrom: custom ? stored.customFrom : null,
    customTo: custom ? stored.customTo : null,
    distance: boundedDistance(stored.distance),
    categories: offeredCategories(stored.categories),
  };
}

/** Whatever is in store for this feed, unread and uninterpreted, or null when there is nothing usable. */
export function readStoredFilters(kind: FeedKind): StoredFilters | null {
  return readStored(KEYS[kind], storedSchema);
}

/** What this feed should open with: its saved filters interpreted, or null when nothing is saved. */
export function savedFilters(kind: FeedKind, now: Date): FeedFilters | null {
  const stored = readStoredFilters(kind);
  return stored === null ? null : interpret(stored, kind, now);
}

export function saveFilters(kind: FeedKind, filters: FeedFilters): void {
  writeStored(KEYS[kind], toStored(filters));
}

export function forgetFilters(kind: FeedKind): void {
  removeStored(KEYS[kind]);
}

/** Whether two saves are the same, for the Remember card's caption (iOS's `==` on `SavedFeedFilter`). */
export function sameStored(a: StoredFilters | null, b: StoredFilters | null): boolean {
  if (a === null || b === null) return a === b;
  return (
    a.sort === b.sort &&
    a.time === b.time &&
    a.customFrom === b.customFrom &&
    a.customTo === b.customTo &&
    a.distance === b.distance &&
    a.categories.length === b.categories.length &&
    a.categories.every((name, i) => name === b.categories[i])
  );
}

/**
 * The Remember card's caption (`AllInOneFilterView.rememberCaption`). "Tap" becomes "Select" and
 * "this phone" becomes "this browser", the repo's two standing copy changes.
 */
export function rememberCaption({
  remember,
  saved,
  current,
}: {
  remember: boolean;
  /** What is in store right now, raw — a fallback the sheet applied counts as a change, as on iOS. */
  saved: StoredFilters | null;
  current: StoredFilters;
}): string {
  if (remember) {
    return sameStored(saved, current)
      ? "Saved. The feed opens with these until you change them."
      : "Saved when you select Submit, and kept until you change them.";
  }
  return saved === null
    ? "Keeps these filters in this browser until you change them."
    : "Your saved filters are removed when you select Submit.";
}

/** What Submit did with the remembered filters; the feed confirms it with a toast (`FilterSaveChange`). */
export type FilterSaveChange = "saved" | "removed";

/**
 * Keeps or forgets this feed's filters, and says what happened so the toast can be shown
 * (`AllInOneFilterView.saveChoice`). Saving the same thing again is not a change and says nothing.
 */
export function applySaveChoice({
  kind,
  remember,
  saved,
  filters,
}: {
  kind: FeedKind;
  remember: boolean;
  saved: StoredFilters | null;
  filters: FeedFilters;
}): FilterSaveChange | null {
  if (remember) {
    const current = toStored(filters);
    if (sameStored(saved, current)) return null;
    saveFilters(kind, filters);
    return "saved";
  }
  if (saved === null) return null;
  forgetFilters(kind);
  return "removed";
}

// --- What the feed asks for ---

/**
 * The filters as a feed is actually using them: the window **already resolved to two instants**,
 * the way `applyFilter` stores `from` and `to` on the iOS view model. Resolving it once is not a
 * nicety — a `FeedSearch` recomputed from `new Date()` on every render would change the query key
 * every render, and the list would fetch for ever.
 */
export type AppliedFeedFilters = {
  filters: FeedFilters;
  /** ISO instants, or null on Anytime — and always null for clubs. */
  from: string | null;
  to: string | null;
};

/**
 * Submit: fix the window now. Clubs take no dates — `/clubs` has none on the spec and iOS hides
 * their whole Time section — so a date is only ever sent for events.
 */
export function applyFilters(kind: FeedKind, filters: FeedFilters, now: Date): AppliedFeedFilters {
  const range = kind === "events" ? timeRange(filters, now) : { from: null, to: null };
  return {
    filters,
    from: range.from?.toISOString() ?? null,
    to: range.to?.toISOString() ?? null,
  };
}

/** One feed's request, as `usePagedList` keys and sends it. */
export function filterSearch(
  kind: FeedKind,
  applied: AppliedFeedFilters,
  centre: { latitude: number; longitude: number },
): FeedSearch {
  return {
    latitude: centre.latitude,
    longitude: centre.longitude,
    distance: applied.filters.distance,
    sortBy: feedSortBy(kind, applied.filters.sort),
    fromDate: applied.from ?? undefined,
    toDate: applied.to ?? undefined,
    categories: categoryQuery(applied.filters.categories),
  };
}

// --- Bits the three above share ---

function parseStored(value: string | null): Date | null {
  if (value === null) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** A hand-edited or outdated number put back between 1 km and the sentinel. */
function boundedDistance(distance: number): number {
  if (distance >= ANY_DISTANCE) return ANY_DISTANCE;
  return Math.min(Math.max(distance, 1), MAX_DISTANCE_KM);
}
