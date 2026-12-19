import { z } from "zod";
import type { PostSort } from "~/lib/api/types";
import { CATEGORY_QUERY_NAMES } from "~/lib/catalog/categories";

// What the three feed routes accept. The person always comes from the session; these values only
// bound the search — where to look, how far, how to sort and which page.

/** iOS's own page sizes (`PostsViewModel.swift:39`, `ClubsViewModel.swift:24`, `ActivityViewModel.swift:16`). */
export const EVENTS_PAGE_SIZE = 15;
export const CLUBS_PAGE_SIZE = 30;
export const ACTIVITY_PAGE_SIZE = 30;

/** iOS's "Any distance", in metres (`SwiftUISlider.swift:14`, `PostsViewModel.swift:43`). */
export const ANY_DISTANCE = 3_000_000;

/**
 * iOS's "Newest" for each feed (`FilterViewModel.swift:26-46` with `GeneralData.swift:139-140`):
 * events sort by `NEARBY_NEWEST`, clubs by `CREATED_AT`. 2.3 lets the filter sheet change them.
 */
export const EVENTS_DEFAULT_SORT = "NEARBY_NEWEST" satisfies PostSort;
export const CLUBS_DEFAULT_SORT = "CREATED_AT" satisfies PostSort;

const sortBy = z.enum(["CREATED_AT", "LOCATION", "TRENDING", "NEARBY_NEWEST"]);

/** A paged list's query, as `usePagedList` sends it. */
const page = {
  page: z.coerce.number().int().min(0).max(1000).default(0),
};

/** Where to look. Bounded to real coordinates, so no value reaches the backend that cannot be a place. */
const around = {
  latitude: z.coerce.number().min(-90).max(90),
  longitude: z.coerce.number().min(-180).max(180),
  distance: z.coerce.number().int().min(1).max(ANY_DISTANCE).default(ANY_DISTANCE),
};

/**
 * The filter sheet's categories (ticket 2.3), comma-joined because `defineRoute` reads the query
 * with `Object.fromEntries(searchParams)` and a repeated parameter would collapse to its last
 * value. **An allowlist, not a passthrough**: every name must be one of the nine, so no free string
 * reaches the backend's `categories`.
 */
const categories = {
  categories: z
    .string()
    .optional()
    .transform((value) => (value ? value.split(",") : undefined))
    .pipe(z.array(z.enum(CATEGORY_QUERY_NAMES)).min(1).max(CATEGORY_QUERY_NAMES.length).optional()),
};

/** The filter sheet's time window (ticket 2.3). Events only: `/clubs` takes no dates on the spec. */
const dateWindow = {
  fromDate: z.string().datetime().optional(),
  toDate: z.string().datetime().optional(),
};

export const eventsFeedQuery = z.object({
  ...page,
  size: z.coerce.number().int().min(1).max(CLUBS_PAGE_SIZE).default(EVENTS_PAGE_SIZE),
  sortBy: sortBy.default(EVENTS_DEFAULT_SORT),
  ...around,
  ...dateWindow,
  ...categories,
});

export const clubsFeedQuery = z.object({
  ...page,
  size: z.coerce.number().int().min(1).max(CLUBS_PAGE_SIZE).default(CLUBS_PAGE_SIZE),
  sortBy: sortBy.default(CLUBS_DEFAULT_SORT),
  ...around,
  ...categories,
});

/** The friends feed searches nowhere: it is this person's own friends, wherever they are. */
export const activityFeedQuery = z.object({
  ...page,
  size: z.coerce.number().int().min(1).max(ACTIVITY_PAGE_SIZE).default(ACTIVITY_PAGE_SIZE),
});

/** The card's bookmark. One boolean, because the event is in the path. */
export const saveEventSchema = z.object({ save: z.boolean() });
