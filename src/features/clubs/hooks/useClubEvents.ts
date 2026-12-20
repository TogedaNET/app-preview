"use client";

import { usePagedList } from "~/hooks/usePagedList";
import { clubsApi } from "~/lib/app-api/clubs";
import { unwrap } from "~/lib/app-api/errors";
import { CLUB_EVENTS_PAGE_SIZE } from "~/lib/app-api/schemas/clubs";
import type { EventCardData } from "~/lib/app-api/types/users";
import { clubKeys } from "~/lib/query/keys";

/** The club's own events, page by page (iOS `AllClubEventsView`'s `PagedListViewModel`). */
export function useClubEvents(clubId: string) {
  return usePagedList<EventCardData>({
    key: clubKeys.eventsPaged(clubId),
    id: (event) => event.id,
    size: CLUB_EVENTS_PAGE_SIZE,
    fetchPage: async (page, size, signal) => {
      const answer = unwrap(await clubsApi.getClubEvents(clubId, page, size, signal));
      return { items: answer.items, lastPage: answer.lastPage };
    },
  });
}
