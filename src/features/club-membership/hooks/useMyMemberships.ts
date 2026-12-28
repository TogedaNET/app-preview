"use client";

import { usePagedList } from "~/hooks/usePagedList";
import { unwrap } from "~/lib/app-api/errors";
import { userKeys } from "~/lib/query/keys";
import { usersApi } from "~/lib/app-api/users";
import type { MyMembership } from "~/lib/app-api/types/users";

/** iOS `MyMembershipsViewModel.size`. */
const PAGE_SIZE = 30;

/**
 * The signed-in person's club subscriptions (iOS `MyMembershipsView`).
 *
 * `id` is the subscription's own id, which is iOS's de-dup key too: the backend can answer with the
 * same subscription twice, and `usePagedList` drops a row whose id is already listed — within a page
 * and across pages — so iOS's two `Set` passes are the hook's single one.
 */
export function useMyMemberships() {
  return usePagedList<MyMembership>({
    key: userKeys.memberships(),
    id: (row) => row.id,
    size: PAGE_SIZE,
    fetchPage: async (page, size, signal) => {
      const answer = unwrap(await usersApi.getMemberships(page, size, signal));
      return { items: answer.items, lastPage: answer.lastPage };
    },
  });
}
