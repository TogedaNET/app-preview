"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useState } from "react";
import { type ListData, removeFromList } from "~/features/events/logic/participant-list";
import { clubPeopleApi } from "~/lib/app-api/club-people";
import { failureMessage } from "~/lib/app-api/errors";
import type { ClubRequestRow } from "~/lib/app-api/types/clubs";
import { clubKeys } from "~/lib/query/keys";
import type { Notice } from "./useMemberActions";

/** Which button is spinning on which row; the other one dims (`UserRequestComponent.swift:130`). */
export type RequestBusy = { id: string; action: "ACCEPT" | "DENY" } | null;

/**
 * Confirm and Delete on a club join request (SPEC rules 22-25). One decision at a time per row, and
 * only once: a second press while one is in flight does nothing, as iOS's `guard decision == nil`
 * has it.
 *
 * Accepting puts the person in the club, so every members list is dropped from the cache and read
 * again with them in it. iOS inserts them at the top of the arrays it already holds
 * (`ClubViewModel.moveAcceptedRequestToMembers`); the two screens are separate routes here, and a
 * stale list is worse than a reload — 3.3 made the same call on the event side.
 *
 * The route answers `SuccessDto`, so a 200 carrying `false` is a refusal (QA-FINDINGS § 22.1).
 */
export function useClubRequestActions(clubId: string) {
  const client = useQueryClient();
  const [busy, setBusy] = useState<RequestBusy>(null);
  const [notice, setNotice] = useState<Notice>(null);

  const decide = useCallback(
    async (row: ClubRequestRow, action: "ACCEPT" | "DENY") => {
      if (busy) return;
      setBusy({ id: row.id, action });
      setNotice(null);
      const fallback =
        action === "ACCEPT"
          ? "Couldn't confirm their request. Please try again."
          : "Couldn't delete their request. Please try again.";
      try {
        const res = await clubPeopleApi.decideRequest(clubId, row.id, action);
        if (!res.ok) {
          setNotice({ message: failureMessage(res, fallback), tone: "error" });
          return;
        }
        if (!res.data.success) {
          setNotice({ message: fallback, tone: "error" });
          return;
        }
        client.setQueryData<ListData<ClubRequestRow>>(clubKeys.requests(clubId), (data) =>
          removeFromList(data, row.id),
        );
        if (action === "ACCEPT") client.removeQueries({ queryKey: clubKeys.members(clubId) });
      } catch {
        setNotice({ message: "Couldn't reach Togeda. Check your connection and try again.", tone: "error" });
      } finally {
        setBusy(null);
      }
    },
    [busy, client, clubId],
  );

  return { busy, notice, dismissNotice: useCallback(() => setNotice(null), []), decide };
}
