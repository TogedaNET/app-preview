// The three Home feeds: one function per route. Safe for client components — no token and no user
// id crosses the wire, because the routes read both from the session.
import type { PostSort } from "~/lib/api/types";
import { call, q } from "./core";
import type { ActivityFeedResponse, ClubsFeedResponse, EventsFeedResponse } from "./types/feed";

/**
 * Where to look, how far, how to sort and — since ticket 2.3 — which window and which categories.
 * The last three are what the filter sheet sets; left out, the feed asks for everything, which is
 * what it did before that ticket.
 */
export type FeedSearch = {
  latitude: number;
  longitude: number;
  distance: number;
  sortBy: PostSort;
  /** ISO instants. Events only: `/api/clubs` takes no window. */
  fromDate?: string;
  toDate?: string;
  /** Lowercased category names, in the order they were picked. */
  categories?: string[];
};

const n = (value: number) => q(String(value));

/**
 * The categories travel comma-joined, not as a repeated parameter: `defineRoute` reads the query
 * with `Object.fromEntries(searchParams)`, where repeats collapse to the last one. The nine names
 * are single lowercase words, so nothing in them needs escaping beyond `q`.
 */
const search = (page: number, size: number, where: FeedSearch) =>
  `page=${n(page)}&size=${n(size)}&sortBy=${q(where.sortBy)}` +
  `&latitude=${n(where.latitude)}&longitude=${n(where.longitude)}&distance=${n(where.distance)}` +
  (where.fromDate ? `&fromDate=${q(where.fromDate)}` : "") +
  (where.toDate ? `&toDate=${q(where.toDate)}` : "") +
  (where.categories?.length ? `&categories=${q(where.categories.join(","))}` : "");

export const feedApi = {
  events: (page: number, size: number, where: FeedSearch, signal?: AbortSignal) =>
    call<EventsFeedResponse>(`/api/events?${search(page, size, where)}`, { signal }),

  clubs: (page: number, size: number, where: FeedSearch, signal?: AbortSignal) =>
    call<ClubsFeedResponse>(`/api/clubs?${search(page, size, where)}`, { signal }),

  /** No place and no sort: it is this person's own friends, wherever they are. */
  activity: (page: number, size: number, signal?: AbortSignal) =>
    call<ActivityFeedResponse>(`/api/users/me/activity?page=${n(page)}&size=${n(size)}`, { signal }),
};
