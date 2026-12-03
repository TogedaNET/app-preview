"use client";

import { hashKey, useInfiniteQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useRef } from "react";
import {
  type PagedListConfig,
  type PagedListState,
  loadNextPage,
  pagedListOptions,
  pagedListState,
  refreshPagedList,
} from "~/lib/query/paged-list";

/** Rows older than this are refreshed when the list opens again (the cache's default freshness). */
const REFRESH_AFTER_MS = 30_000;

/**
 * One paged list (iOS PagedListViewModel): a profile's events or clubs, saved events, a club's events.
 * Page 0 loads when the list mounts. A list opened again with old rows refreshes as iOS's new screen
 * would: page 0 replaces them once it arrives. Coming back to the tab doesn't refresh (iOS keeps every
 * page until a pull), so nobody loses their place; a screen can call `refresh()`.
 */
export function usePagedList<T>(config: PagedListConfig<T>): PagedListState<T> & {
  loadNextPage: () => Promise<void>;
  refresh: () => Promise<void>;
} {
  const client = useQueryClient();
  const result = useInfiniteQuery(pagedListOptions(config));
  const configRef = useRef(config);
  configRef.current = config;
  const keyHash = hashKey(config.key);

  const refresh = useCallback(() => refreshPagedList(client, configRef.current), [client]);

  useEffect(() => {
    const cached = client.getQueryState(configRef.current.key);
    if (cached?.data !== undefined && Date.now() - cached.dataUpdatedAt > REFRESH_AFTER_MS) void refresh();
  }, [client, keyHash, refresh]);

  return {
    ...pagedListState(result, config.id),
    loadNextPage: () => loadNextPage(result),
    refresh,
  };
}
