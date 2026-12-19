"use client";

import { useQuery } from "@tanstack/react-query";
import { usePagedList } from "~/hooks/usePagedList";
import { unwrap } from "~/lib/app-api/errors";
import { reviewsApi } from "~/lib/app-api/reviews";
import { RATING_PAGE_SIZE } from "~/lib/app-api/schemas/reviews";
import type { ReceivedLike, ReceivedRating } from "~/lib/app-api/types/reviews";
import { userKeys } from "~/lib/query/keys";

/** The no-shows, the likes count and the average, read together as iOS's task group does. */
export function useReputation(userId: string) {
  return useQuery({
    queryKey: userKeys.reputation(userId),
    queryFn: async ({ signal }) => unwrap(await reviewsApi.reputation(userId, signal)),
  });
}

/** The likes they were given, page by page at iOS's 15 (`ReviewProfileView.swift:25`). */
export function useReceivedLikes(userId: string) {
  return usePagedList<ReceivedLike>({
    key: userKeys.likesReceived(userId),
    id: (row) => row.id,
    size: RATING_PAGE_SIZE,
    fetchPage: async (page, size, signal) => unwrap(await reviewsApi.likes(userId, page, size, signal)),
  });
}

/**
 * The event ratings they were given.
 *
 * iOS reads this list only once the Ratings tab is first opened (`ReviewProfileView.swift:290-313`).
 * The web gets that for free by rendering only the selected tab's list: the first mount is the first
 * open, and `pagedListOptions` does not refetch on a later one, so switching back keeps the pages.
 */
export function useReceivedRatings(userId: string) {
  return usePagedList<ReceivedRating>({
    key: userKeys.ratingsReceived(userId),
    id: (row) => row.id,
    size: RATING_PAGE_SIZE,
    fetchPage: async (page, size, signal) => unwrap(await reviewsApi.ratings(userId, page, size, signal)),
  });
}
