"use client";

import { usePagedList } from "~/hooks/usePagedList";
import { usersApi } from "~/lib/app-api/users";
import { unwrap } from "~/lib/app-api/errors";
import { userKeys } from "~/lib/query/keys";
import type { SavedEvent } from "~/lib/app-api/types/users";

/** iOS `BookmarkedEventsView` takes `PagedListViewModel`'s default size. */
const PAGE_SIZE = 15;

/** The signed-in person's saved events (iOS `BookmarkedEventsView.swift`). */
export function useSavedEvents() {
  return usePagedList<SavedEvent>({
    key: userKeys.saved(),
    id: (event) => event.id,
    size: PAGE_SIZE,
    fetchPage: async (page, size, signal) => {
      const answer = unwrap(await usersApi.getSavedEvents(page, size, signal));
      return { items: answer.items, lastPage: answer.lastPage };
    },
  });
}
