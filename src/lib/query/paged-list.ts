// The paging rules of iOS PagedListViewModel, on the query cache (no React: tested against a real
// QueryClient). A list loads page by page; a refresh swaps in page 0 alone once it arrives, keeping the
// rows on screen until then; anything still loading when a refresh starts is cancelled, so its reply is
// dropped; rows repeated across pages show once; a failed page turns Load more into a manual retry.
import {
  type InfiniteData,
  type InfiniteQueryObserverResult,
  type QueryClient,
  type QueryKey,
  infiniteQueryOptions,
} from "@tanstack/react-query";
import { AppApiError } from "~/lib/app-api/errors";

/**
 * One page as the backend answers it. `total` is the server's own count of the whole list
 * (`ListResponseDto.listCount`), which only a screen that prints it needs — iOS's banned list says
 * "N banned" (`BannedUsersView.swift:38`). A route that sends none leaves `total` null everywhere.
 */
export type Page<T> = { items: T[]; lastPage: boolean; total?: number };

export type PagedListConfig<T> = {
  /** From `lib/query/keys.ts`. */
  key: QueryKey;
  fetchPage: (page: number, size: number, signal: AbortSignal) => Promise<Page<T>>;
  /** Rows with an id already listed are dropped. */
  id: (item: T) => string;
  /** iOS's default, 15, unless the screen says otherwise. */
  size?: number;
};

export type PagedResult<T> = InfiniteQueryObserverResult<InfiniteData<Page<T>, number>>;

/** What a list screen draws, with iOS's names. */
export type PagedListState<T> = {
  items: T[];
  /** False until the first page answers or fails: the skeleton, then the empty state. */
  hasLoaded: boolean;
  lastPage: boolean;
  isLoadingPage: boolean;
  /** A later page failed: load-on-appear stops and Load more becomes a manual retry. */
  pageLoadFailed: boolean;
  /**
   * The list has no rows because the load failed, not because there are none. iOS conflates the two
   * — `BlockedUsersView`'s `catch` sets `.noResults`, so a failed load reads as "No blocked users
   * yet!" — and the web does not: a screen's every state is designed, and a failure gets its own
   * with a retry (CLAUDE.md § Design). Ticket 2.1's feeds need the same thing.
   */
  loadFailed: boolean;
  /**
   * The newest page had rows, but every one of them was already on the list, so nothing new
   * appeared and no end-of-list trigger can fire. `TRENDING` reorders events between pages, which
   * is how a whole page of repeats happens; the events feed loads the next page at once when it
   * sees this (iOS `PostsViewModel.swift:207-211`, ticket 2.1).
   */
  duplicatePage: boolean;
  /**
   * How many the server says there are in all, not how many are loaded. Null unless the route sends
   * it; the newest page that did wins, so an edit to the cache can correct it (ticket 3.4).
   */
  total: number | null;
  /**
   * The status a route refused the first page with, for a screen that must tell one refusal
   * from another — "only friends can see this" is a 403, and saying that after a dropped
   * connection would invent a privacy setting the owner may not have. Null when the failure
   * was not one of our routes answering.
   */
  failedStatus: number | null;
};

export const PAGE_SIZE = 15;

export function pagedListOptions<T>({ key, fetchPage, size = PAGE_SIZE }: PagedListConfig<T>) {
  return infiniteQueryOptions<Page<T>, Error, InfiniteData<Page<T>, number>, QueryKey, number>({
    queryKey: key,
    queryFn: ({ pageParam, signal }) => fetchPage(pageParam, size, signal),
    initialPageParam: 0,
    getNextPageParam: (last, _pages, lastParam) => (last.lastPage ? undefined : lastParam + 1),
    // iOS doesn't retry: Load more is the retry.
    retry: false,
    // Refreshing every loaded page is not iOS's refresh: the list calls refreshPagedList instead.
    refetchOnMount: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
}

/**
 * iOS refresh(): page 0 alone replaces the list once it arrives; the rows stay until then and paging
 * starts over. What was loading is cancelled first, so its reply is dropped. A failure keeps the rows.
 * Use this, not invalidateQueries, to refresh a paged list after a change.
 */
export async function refreshPagedList<T>(client: QueryClient, config: PagedListConfig<T>): Promise<void> {
  const options = pagedListOptions(config);
  await client.cancelQueries({ queryKey: options.queryKey, exact: true });
  await client.infiniteQuery({ ...options, pages: 1, staleTime: 0 }).catch(() => undefined);
}

/** The next page, unless the last one is in or something is loading (a refresh wins over Load more). */
export async function loadNextPage<T>(result: PagedResult<T>): Promise<void> {
  if (!result.hasNextPage || result.isFetching) return;
  await result.fetchNextPage({ cancelRefetch: false });
}

export function pagedListState<T>(result: PagedResult<T>, id: (item: T) => string): PagedListState<T> {
  const pages = result.data?.pages ?? [];
  const seen = new Set<string>();
  const items: T[] = [];
  let duplicatePage = false;
  pages.forEach((page, index) => {
    let added = 0;
    for (const item of page.items) {
      const key = id(item);
      if (seen.has(key)) continue;
      seen.add(key);
      items.push(item);
      added += 1;
    }
    // Only the newest page is worth reporting: an older one's repeats were answered when it arrived.
    if (index === pages.length - 1) duplicatePage = page.items.length > 0 && added === 0;
  });
  const counted = pages.filter((page) => page.total !== undefined);
  return {
    items,
    duplicatePage,
    total: counted.length > 0 ? (counted[counted.length - 1]?.total ?? null) : null,
    hasLoaded: !result.isPending,
    lastPage: !result.hasNextPage,
    isLoadingPage: result.isFetchingNextPage,
    pageLoadFailed: result.isFetchNextPageError,
    loadFailed: result.isError && items.length === 0,
    failedStatus: result.error instanceof AppApiError ? result.error.status : null,
  };
}
