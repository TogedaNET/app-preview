"use client";

import { usePagedList } from "~/hooks/usePagedList";
import { usersApi } from "~/lib/app-api/users";
import { unwrap } from "~/lib/app-api/errors";
import { userKeys } from "~/lib/query/keys";
import type { BlockedUser } from "~/lib/app-api/types/users";

/** iOS `BlockedUsersView`'s own page size (`:22`). */
const PAGE_SIZE = 15;

/** The people the signed-in person has blocked (iOS `BlockedUsersView.swift`). */
export function useBlockedUsers() {
  return usePagedList<BlockedUser>({
    key: userKeys.blocked(),
    id: (user) => user.id,
    size: PAGE_SIZE,
    fetchPage: async (page, size, signal) => {
      const answer = unwrap(await usersApi.getBlockedUsers(page, size, signal));
      return { items: answer.items, lastPage: answer.lastPage };
    },
  });
}
