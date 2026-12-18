"use client";

import { useEffect, useRef } from "react";
import { usePagedList } from "~/hooks/usePagedList";
import type { FeedSearch } from "~/lib/app-api/feed";
import type { PagedListState } from "~/lib/query/paged-list";
import { activityFeedList, clubsFeedList, eventsFeedList } from "~/lib/query/feed";

type List<T> = PagedListState<T> & { loadNextPage: () => Promise<void>; refresh: () => Promise<void> };

/**
 * How many pages of nothing but repeats are chased before the feed gives up and leaves it to Load
 * more. iOS chases them without a limit; in a browser an endless chain of requests is worse than a
 * list that waits to be asked, and three is already more than TRENDING's reordering produces.
 */
const MAX_AUTO_ADVANCE = 3;

/**
 * SPEC rule 8: a page whose every row was already on screen adds nothing and brings no new row into
 * view, so nothing would ask for the next page. Ask for it here (iOS `PostsViewModel.swift:207-211`).
 */
function useChaseDuplicatePages<T>(list: List<T>): void {
  const chased = useRef(0);
  const load = useRef(list.loadNextPage);
  load.current = list.loadNextPage;

  useEffect(() => {
    if (!list.duplicatePage) {
      chased.current = 0;
      return;
    }
    if (list.lastPage || list.isLoadingPage || list.pageLoadFailed) return;
    if (chased.current >= MAX_AUTO_ADVANCE) return;
    chased.current += 1;
    void load.current();
  }, [list.duplicatePage, list.lastPage, list.isLoadingPage, list.pageLoadFailed]);
}

/** The events feed: 15 a page, around `where` (iOS `PostsViewModel`). */
export function useEventsFeed(where: FeedSearch) {
  const list = usePagedList(eventsFeedList(where));
  useChaseDuplicatePages(list);
  return list;
}

/** The clubs feed: 30 a page (iOS `ClubsViewModel`, which does not chase repeats). */
export function useClubsFeed(where: FeedSearch) {
  return usePagedList(clubsFeedList(where));
}

/** The friends feed: 30 a page (iOS `ActivityViewModel`). */
export function useActivityFeed() {
  return usePagedList(activityFeedList());
}
