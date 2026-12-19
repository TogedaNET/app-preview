"use client";

import { type QueryClient, useQueryClient } from "@tanstack/react-query";
import { useCallback, useState } from "react";
import { usePagedList } from "~/hooks/usePagedList";
import { failureMessage, unwrap } from "~/lib/app-api/errors";
import { type BanScope, bansApi } from "~/lib/app-api/moderation";
import { BANS_PAGE_SIZE } from "~/lib/app-api/schemas/moderation";
import type { BannedPersonRow } from "~/lib/app-api/types/moderation";
import { clubKeys, eventKeys } from "~/lib/query/keys";
import { type PagedListConfig, refreshPagedList } from "~/lib/query/paged-list";
import { type BannedListData, removeBanned } from "../logic/banned-list";

const OFFLINE = "Couldn't reach Togeda. Check your connection and try again.";

export const bansKey = (scope: BanScope, id: string) => (scope === "event" ? eventKeys.bans(id) : clubKeys.bans(id));

/**
 * One entity's banned list, page by page, at iOS's size of 20 (`BannedUsersViewModel.swift:40`).
 *
 * The entry row above a people list and the list screen itself read this same key, so opening the
 * screen shows what the row already loaded — which is what iOS gets from handing one
 * `BannedUsersViewModel` to both (`UsersListView.swift:44, 503`).
 */
export function bansListConfig(scope: BanScope, id: string): PagedListConfig<BannedPersonRow> {
  return {
    key: bansKey(scope, id),
    id: (person) => person.id,
    size: BANS_PAGE_SIZE,
    fetchPage: async (page, size, signal) => unwrap(await bansApi.list(scope, id, page, size, signal)),
  };
}

export function useBannedList(scope: BanScope, id: string) {
  return usePagedList<BannedPersonRow>(bansListConfig(scope, id));
}

/**
 * Reads the list again from page 0, for a screen that banned somebody rather than showing them:
 * iOS's participants list does exactly this after a Remove-and-Ban (`UsersListView.swift:759-762`),
 * so its entry row and the list behind it both know about the new ban.
 */
export function refreshBans(client: QueryClient, scope: BanScope, id: string): Promise<void> {
  return refreshPagedList(client, bansListConfig(scope, id));
}

/**
 * The list plus unbanning (iOS `BannedUsersViewModel.unban`). Several rows can be in flight at once,
 * as iOS tracks a set of ids rather than one.
 *
 * Nothing is optimistic: the row leaves only once the server has agreed. Then, if the list has more
 * pages, it starts again from page 0 — pages are offsets, so the removal moved every later row up by
 * one and fetching the next page as it stands would skip somebody
 * (`BannedUsersViewModel.swift:97-100`).
 *
 * A refusal is said out loud, which iOS does not do: its `try?` leaves the row sitting there with no
 * explanation (CLAUDE.md § Code, "every failure path ends in a designed state or a toast").
 */
export function useBannedPeople(scope: BanScope, id: string) {
  const client = useQueryClient();
  const list = useBannedList(scope, id);
  const [unbanning, setUnbanning] = useState<readonly string[]>([]);
  const [failure, setFailure] = useState<string | null>(null);

  const { lastPage, refresh } = list;

  const unban = useCallback(
    async (userId: string) => {
      // iOS guards the same way: a row already in flight is not started again.
      if (unbanning.includes(userId)) return;
      setUnbanning((ids) => [...ids, userId]);
      setFailure(null);
      try {
        const res = await bansApi.unban(scope, id, userId);
        if (!res.ok) {
          setFailure(failureMessage(res, "Couldn't unban them. Please try again."));
          return;
        }
        client.setQueryData<BannedListData<BannedPersonRow>>(bansKey(scope, id), (data) =>
          removeBanned(data, userId),
        );
        if (!lastPage) await refresh();
      } catch {
        setFailure(OFFLINE);
      } finally {
        setUnbanning((ids) => ids.filter((waiting) => waiting !== userId));
      }
    },
    [client, id, lastPage, refresh, scope, unbanning],
  );

  return {
    list,
    unbanning,
    unban,
    failure,
    dismissFailure: useCallback(() => setFailure(null), []),
  };
}
