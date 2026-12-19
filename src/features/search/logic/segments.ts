// The three segments, what each one is called, and every line of copy the screen says about them
// (iOS `SearchCases`, `SearchView` and `RecentSearchesViewModel`). Pure: the screen, the recents
// list and the tests share it.
import type { RecentKind } from "~/lib/app-api/schemas/search";

export type SearchSegment = "events" | "people" | "clubs";

/**
 * iOS's three pills, in its order (`SearchFilters.swift:16-18`). Its middle label is "Users"; the
 * web says "People", which is what the ROADMAP calls it, what iOS's own no-results title calls it
 * ("No people found"), and what the rest of this app calls them.
 */
export const SEARCH_SEGMENTS = [
  { id: "events", label: "Events" },
  { id: "people", label: "People" },
  { id: "clubs", label: "Clubs" },
] as const satisfies ReadonlyArray<{ id: SearchSegment; label: string }>;

/** How long typing settles before a search goes out: iOS's `.debounce(for: .seconds(1))`. */
export const SEARCH_DEBOUNCE_MS = 1000;

/** Which kind of thing a segment's recents point at (the noun iOS's messages use). */
export const RECENT_KIND: Record<SearchSegment, RecentKind> = {
  events: "event",
  people: "user",
  clubs: "club",
};

/** The word iOS's no-results copy uses: "There are no **events** named …". */
const PLURAL: Record<SearchSegment, string> = {
  events: "events",
  people: "people",
  clubs: "clubs",
};

/** The word the recents empty state starts with: "**Events** you open from search …". */
const CAPITALISED: Record<SearchSegment, string> = {
  events: "Events",
  people: "People",
  clubs: "Clubs",
};

/**
 * Whether the screen should be showing a skeleton rather than results (iOS
 * `SearchView.isAwaitingResults`: `searchedQuery != trimmedQuery`).
 *
 * `searched` is the query whose first page has come back or failed, and is null until one has. So
 * this is true from the first keystroke, through the whole one-second wait and the request after
 * it — not merely while a request is in flight. A screen that asked the query's own `isFetching`
 * instead would show the recents list, or an empty list, for a second after every keystroke.
 */
export function isAwaiting(typed: string, searched: string | null): boolean {
  if (typed === "") return false;
  return searched !== typed;
}

/** "No events found" (`SearchView.swift:37-43`). */
export const noResultsTitle = (segment: SearchSegment): string =>
  segment === "events" ? "No events found" : segment === "people" ? "No people found" : "No clubs found";

/** 'There are no events named “ada”.' — iOS's curly quotes, verbatim (`SearchView.swift:45-51`). */
export const noResultsMessage = (segment: SearchSegment, query: string): string =>
  `There are no ${PLURAL[segment]} named \u201C${query}\u201D.`;

/** "Events you open from search will show up here." (`RecentSearchesView.swift:114-116`). */
export const recentsEmptyMessage = (segment: SearchSegment): string =>
  `${CAPITALISED[segment]} you open from search will show up here.`;

/**
 * "This event is no longer available." — iOS's nouns, which are event / user / club, not the
 * segment labels (`RecentSearchesViewModel.swift:131, 145-151`).
 */
export const unavailableMessage = (segment: SearchSegment): string =>
  `This ${RECENT_KIND[segment]} is no longer available.`;

/** "Couldn't open this event. Please try again." (`RecentSearchesViewModel.swift:110`). */
export const openFailedMessage = (segment: SearchSegment): string =>
  `Couldn't open this ${RECENT_KIND[segment]}. Please try again.`;
