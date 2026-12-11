"use client";

import { usePagedList } from "~/hooks/usePagedList";
import { unwrap } from "~/lib/app-api/errors";
import { PROFILE_PAGE_SIZE } from "~/lib/app-api/schemas/users";
import { userProfileApi } from "~/lib/app-api/user-profile";
import { userKeys } from "~/lib/query/keys";
import type { ClubCardData, EventCardData } from "~/lib/app-api/types/users";

/** Somebody else's events, page by page (ticket 1.9). */
export function useUserEvents(userId: string) {
  return usePagedList<EventCardData>({
    key: userKeys.userEventsPaged(userId),
    id: (event) => event.id,
    size: PROFILE_PAGE_SIZE,
    fetchPage: async (page, size, signal) => {
      const answer = unwrap(await userProfileApi.events(userId, page, size, signal));
      return { items: answer.items, lastPage: answer.lastPage };
    },
  });
}

/** Somebody else's clubs, page by page. */
export function useUserClubs(userId: string) {
  return usePagedList<ClubCardData>({
    key: userKeys.userClubsPaged(userId),
    id: (club) => club.id,
    size: PROFILE_PAGE_SIZE,
    fetchPage: async (page, size, signal) => {
      const answer = unwrap(await userProfileApi.clubs(userId, page, size, signal));
      return { items: answer.items, lastPage: answer.lastPage };
    },
  });
}
