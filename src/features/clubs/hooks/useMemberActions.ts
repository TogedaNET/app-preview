"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useState } from "react";
import { type ListData, patchInList, removeFromList } from "~/features/events/logic/participant-list";
import { refreshBans } from "~/features/moderation/hooks/useBannedPeople";
import { clubPeopleApi } from "~/lib/app-api/club-people";
import type { AppApiResult } from "~/lib/app-api/core";
import { failureMessage } from "~/lib/app-api/errors";
import type { ClubMemberRow, ClubMemberWriteResponse } from "~/lib/app-api/types/clubs";
import { clubKeys } from "~/lib/query/keys";
import { removeBusyLabel } from "../logic/people";

type MembersData = ListData<ClubMemberRow>;

export type RowBusy = { id: string; label: string } | null;
export type Notice = { message: string; tone: "success" | "error" } | null;

const OFFLINE = "Couldn't reach Togeda. Check your connection and try again.";

/**
 * Every owner or admin action on one member, and what each one does to the lists afterwards (SPEC
 * rules 10-20). iOS edits its four published arrays at once (`ClubMembersListView.swift:280-290`,
 * `:544-568`); the web applies the same edits to every cached members list — All, Mutual, No-Tier
 * and each search — so a row that changes changes everywhere and nobody loses their place.
 *
 * Nothing is optimistic: iOS changes its arrays only inside `if try await … == true`, so a refusal
 * leaves the list exactly as it was and says why. One action runs at a time, as one row at a time is
 * busy on iOS.
 *
 * **Every one of these routes answers `SuccessDto`**, whose `success` is an ordinary boolean, so
 * `run` acts only on a true answer — a 200 carrying `false` is a refusal, not a success
 * (QA-FINDINGS § 22.1).
 */
export function useMemberActions(clubId: string) {
  const client = useQueryClient();
  const [busy, setBusy] = useState<RowBusy>(null);
  const [notice, setNotice] = useState<Notice>(null);

  /** Applies one edit to All, Mutual, No-Tier and every search list at once. */
  const editLists = useCallback(
    (change: (data: MembersData | undefined) => MembersData | undefined) => {
      client.setQueriesData<MembersData>({ queryKey: clubKeys.members(clubId) }, change);
    },
    [client, clubId],
  );

  /** Runs one row's action, keeping the row busy and turning a refusal into a message. */
  const run = useCallback(
    async (
      rowId: string,
      label: string,
      action: () => Promise<AppApiResult<ClubMemberWriteResponse>>,
      onDone: () => void | Promise<void>,
      fallback: string,
    ): Promise<boolean> => {
      if (busy) return false;
      setBusy({ id: rowId, label });
      setNotice(null);
      try {
        const res = await action();
        if (!res.ok) {
          setNotice({ message: failureMessage(res, fallback), tone: "error" });
          return false;
        }
        // A 200 can still carry `success: false`; iOS acts only on a true answer too.
        if (!res.data.success) {
          setNotice({ message: fallback, tone: "error" });
          return false;
        }
        await onDone();
        return true;
      } catch {
        setNotice({ message: OFFLINE, tone: "error" });
        return false;
      } finally {
        setBusy(null);
      }
    },
    [busy],
  );

  return {
    busy,
    notice,
    dismissNotice: useCallback(() => setNotice(null), []),

    /** Owner only: the row becomes an Admin row, which also takes its tier badge off (rule 5). */
    makeAdmin: (row: ClubMemberRow) =>
      run(
        row.id,
        "Saving…",
        () => clubPeopleApi.addAdmin(clubId, row.id),
        () => editLists((data) => patchInList(data, row.id, (member) => ({ ...member, type: "ADMIN" }))),
        "Couldn't make them an admin. Please try again.",
      ),

    /** Owner only: back to a member row (rule 6). */
    removeAdmin: (row: ClubMemberRow) =>
      run(
        row.id,
        "Saving…",
        () => clubPeopleApi.removeAdmin(clubId, row.id),
        () => editLists((data) => patchInList(data, row.id, (member) => ({ ...member, type: "MEMBER" }))),
        "Couldn't remove the role. Please try again.",
      ),

    /**
     * Owner only, free tiers only: the badge becomes the new tier, and a member who was in the
     * No-Tier list leaves it — they have one now (`ClubMembersListView.swift:285-290`).
     */
    assignTier: (row: ClubMemberRow, tier: { id: string; name: string }) =>
      run(
        row.id,
        "Saving…",
        () => clubPeopleApi.assignTier(clubId, row.id, tier.id),
        () => {
          editLists((data) =>
            patchInList(data, row.id, (member) => ({ ...member, tierId: tier.id, tierName: tier.name })),
          );
          client.setQueryData<MembersData>(clubKeys.membersTab(clubId, "no-tier"), (data) =>
            removeFromList(data, row.id),
          );
        },
        "Couldn't assign the tier. Please try again.",
      ),

    /**
     * Any admin: off the club, with or without a ban (rules 10-14). A removal that banned reads the
     * banned list again, so the Banned entry row above the list appears at once.
     */
    remove: (row: ClubMemberRow, ban: boolean, paid: boolean) =>
      run(
        row.id,
        removeBusyLabel(paid),
        () => clubPeopleApi.remove(clubId, row.id, ban),
        async () => {
          editLists((data) => removeFromList(data, row.id));
          if (ban) await refreshBans(client, "club", clubId);
        },
        paid ? "Couldn't refund them. Please try again." : "Couldn't remove them. Please try again.",
      ),
  };
}
