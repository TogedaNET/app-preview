import { z } from "zod";
import { id } from "~/lib/validation/params";

// What the four search routes accept (ticket 2.6). The person always comes from the session: there
// is nothing user-scoped to pass, and no route here takes a user id.

/** iOS's page size for all three searches (`HomeViewModel.swift:95`: `searchSize = 15`). */
export const SEARCH_PAGE_SIZE = 15;

/**
 * What a search route accepts. `query` is capped at 100 characters — longer than anything a person
 * types into the box, and short enough that the backend is never handed a kilobyte of text to
 * full-text match. It is trimmed here as well as in the browser, because a route cannot trust that
 * the browser did it (iOS trims with `trimAndLimitWhitespace` before every call).
 */
export const searchQuery = z.object({
  query: z.string().trim().min(1, "Type something to search for").max(100),
  page: z.coerce.number().int().min(0).max(1000).default(0),
  size: z.coerce.number().int().min(1).max(SEARCH_PAGE_SIZE).default(SEARCH_PAGE_SIZE),
});

/** The three things a recent search can point at (iOS `SearchCases`, as `RecentSearchesViewModel` nouns them). */
export const RECENT_KINDS = ["event", "user", "club"] as const;

export type RecentKind = (typeof RECENT_KINDS)[number];

/** `/api/search/recents/[kind]/[id]`: which kind of thing, and which one. */
export const recentTargetParams = z.object({
  kind: z.enum(RECENT_KINDS),
  id,
});
