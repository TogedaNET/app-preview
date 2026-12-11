"use client";

import { useRouter } from "next/navigation";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { userProfileApi } from "~/lib/app-api/user-profile";
import { userKeys } from "~/lib/query/keys";

/** What the screen asked for, so a failure can say which thing failed. */
export type FriendshipRequest = "send" | "accept" | "deny" | "cancel" | "remove" | "block";

const MESSAGES: Record<FriendshipRequest, string> = {
  send: "Couldn't send your request. Please try again.",
  accept: "Couldn't accept their request. Please try again.",
  deny: "Couldn't deny their request. Please try again.",
  cancel: "Couldn't cancel your request. Please try again.",
  remove: "Couldn't remove them. Please try again.",
  block: "Couldn't block them. Please try again.",
};

/**
 * The friendship and block actions for one profile (ticket 1.9).
 *
 * Every one of them changes what the profile says about itself — the button, the stats, and for a
 * block the whole screen — so each refetches the profile rather than guessing. iOS edits its local
 * copy instead (`UserProfileView.swift:282`, `AcceptDenySheet.swift:51-53`), which is why its
 * friends count can drift from the server's; a refetch costs one read and is always right.
 *
 * A block also drops the lists, because what they hold is no longer visible.
 */
export function useFriendship(userId: string) {
  const queryClient = useQueryClient();
  const router = useRouter();
  const [failed, setFailed] = useState<FriendshipRequest | null>(null);

  const mutation = useMutation({
    mutationFn: async (request: FriendshipRequest) => {
      if (request === "block") return userProfileApi.block(userId);
      if (request === "cancel") return userProfileApi.unfriend(userId, "request");
      if (request === "remove") return userProfileApi.unfriend(userId, "friendship");
      return userProfileApi.friendship(userId, request);
    },
    onMutate: () => setFailed(null),
    onSuccess: async (res, request) => {
      if (!res.ok) {
        setFailed(request);
        return;
      }
      await queryClient.invalidateQueries({ queryKey: userKeys.user(userId) });
      // Their friends count is one of ours too, and a block hides everything we had cached of theirs.
      await queryClient.invalidateQueries({ queryKey: userKeys.meStats() });
      // And the server-rendered pages, which the query cache knows nothing about (web-rules
      // § After a mutation). iOS drops the blocked person out of the feed in the same breath
      // (`UserProfileView.swift:549-551`); here the feed is a server component, so this is what
      // will do it once ticket 2.1 gives it real rows.
      router.refresh();
    },
    onError: (_error, request) => setFailed(request),
  });

  return {
    run: (request: FriendshipRequest) => mutation.mutate(request),
    /** Which request is in flight, so only the button that was pressed shows it. */
    pending: mutation.isPending ? mutation.variables : null,
    error: failed === null ? null : MESSAGES[failed],
    clearError: () => setFailed(null),
  };
}
