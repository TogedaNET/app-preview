// The three Home feeds: one function per route. Safe for client components — no token and no user
// id crosses the wire, because the routes read both from the session.
import type { PostSort } from "~/lib/api/types";
import { call, q } from "./core";
import type { ActivityFeedResponse, ClubsFeedResponse, EventsFeedResponse } from "./types/feed";

/** Where to look and how to sort, as the feed hooks hold it. */
export type FeedSearch = {
  latitude: number;
  longitude: number;
  distance: number;
  sortBy: PostSort;
};

const n = (value: number) => q(String(value));

const search = (page: number, size: number, where: FeedSearch) =>
  `page=${n(page)}&size=${n(size)}&sortBy=${q(where.sortBy)}` +
  `&latitude=${n(where.latitude)}&longitude=${n(where.longitude)}&distance=${n(where.distance)}`;

export const feedApi = {
  events: (page: number, size: number, where: FeedSearch, signal?: AbortSignal) =>
    call<EventsFeedResponse>(`/api/events?${search(page, size, where)}`, { signal }),

  clubs: (page: number, size: number, where: FeedSearch, signal?: AbortSignal) =>
    call<ClubsFeedResponse>(`/api/clubs?${search(page, size, where)}`, { signal }),

  /** No place and no sort: it is this person's own friends, wherever they are. */
  activity: (page: number, size: number, signal?: AbortSignal) =>
    call<ActivityFeedResponse>(`/api/users/me/activity?page=${n(page)}&size=${n(size)}`, { signal }),
};
