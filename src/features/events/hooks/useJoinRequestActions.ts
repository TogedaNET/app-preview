"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useState } from "react";
import { eventPeopleApi } from "~/lib/app-api/event-people";
import { failureMessage } from "~/lib/app-api/errors";
import type { JoinRequestRow } from "~/lib/app-api/types/events";
import { eventKeys } from "~/lib/query/keys";
import { type ListData, removeFromList } from "../logic/participant-list";
import type { Notice } from "./useParticipantActions";

/** Which button is spinning on which row; the other one dims (rule 29). */
export type RequestBusy = { id: string; action: "ACCEPT" | "DENY" } | null;

/**
 * Confirm and Delete on a join request (`UserRequestComponent.swift:106-140`). One decision at a
 * time per row, and only once: a second press while one is in flight does nothing.
 *
 * Accepting puts the person on the event, so every participants list is dropped from the cache and
 * read again with them in it. iOS inserts them at the top of the array it already has
 * (`EventViewModel.swift:299-310`); the two screens are separate routes here, and a stale list is
 * worse than a reload.
 */
export function useJoinRequestActions(eventId: string) {
  const client = useQueryClient();
  const [busy, setBusy] = useState<RequestBusy>(null);
  const [notice, setNotice] = useState<Notice>(null);

  const decide = useCallback(
    async (row: JoinRequestRow, action: "ACCEPT" | "DENY") => {
      if (busy) return;
      setBusy({ id: row.id, action });
      setNotice(null);
      try {
        const res = await eventPeopleApi.decideRequest(eventId, row.id, action);
        if (!res.ok) {
          setNotice({
            message: failureMessage(
              res,
              action === "ACCEPT"
                ? "Couldn't confirm their request. Please try again."
                : "Couldn't delete their request. Please try again.",
            ),
            tone: "error",
          });
          return;
        }
        client.setQueryData<ListData<JoinRequestRow>>(eventKeys.joinRequests(eventId), (data) =>
          removeFromList(data, row.id),
        );
        if (action === "ACCEPT") client.removeQueries({ queryKey: eventKeys.participants(eventId) });
      } catch {
        setNotice({ message: "Couldn't reach Togeda. Check your connection and try again.", tone: "error" });
      } finally {
        setBusy(null);
      }
    },
    [busy, client, eventId],
  );

  return { busy, notice, dismissNotice: useCallback(() => setNotice(null), []), decide };
}
