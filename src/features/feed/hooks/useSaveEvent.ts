"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useRef } from "react";
import { eventsApi } from "~/lib/app-api/events";
import type { FeedEvent } from "~/lib/app-api/types/feed";
import { userKeys } from "~/lib/query/keys";
import { setSavedInCache } from "./cache";

export const SAVE_FAILED = "Couldn't save this event. Please try again.";

/**
 * The card's bookmark. It flips at once and flips back if the server refuses (SPEC Adaptation A6;
 * iOS waits for the answer, and the ROADMAP asks for the optimistic version here).
 *
 * A second press while the first is in flight is ignored, so one card can never send two opposite
 * writes whose answers could arrive in either order.
 */
export function useSaveEvent({ onError }: { onError: (message: string) => void }): (event: FeedEvent) => void {
  const client = useQueryClient();
  const inFlight = useRef(new Set<string>());
  const report = useRef(onError);
  report.current = onError;

  const save = useCallback(
    (event: FeedEvent) => {
      if (inFlight.current.has(event.id)) return;
      inFlight.current.add(event.id);
      const wanted = !event.savedByCurrentUser;
      setSavedInCache(client, event.id, wanted);

      void eventsApi
        .saveEvent(event.id, wanted)
        .then((answer) => {
          if (answer.ok) {
            // 1.10's Saved Events screen reads its own list: let it read again.
            void client.invalidateQueries({ queryKey: userKeys.saved() });
            return;
          }
          setSavedInCache(client, event.id, !wanted);
          report.current(SAVE_FAILED);
        })
        .catch(() => {
          setSavedInCache(client, event.id, !wanted);
          report.current(SAVE_FAILED);
        })
        .finally(() => inFlight.current.delete(event.id));
    },
    [client],
  );

  return save;
}
