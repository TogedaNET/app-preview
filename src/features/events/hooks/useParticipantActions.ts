"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useState } from "react";
import { refreshBans } from "~/features/moderation/hooks/useBannedPeople";
import type { AppApiResult } from "~/lib/app-api/core";
import { eventPeopleApi } from "~/lib/app-api/event-people";
import { failureMessage } from "~/lib/app-api/errors";
import { PEOPLE_PAGE_SIZE } from "~/lib/app-api/schemas/events";
import type { CheckInRequest, LocationStatus, ParticipantRow, PersonRowData } from "~/lib/app-api/types/events";
import { eventKeys } from "~/lib/query/keys";
import {
  idsInList,
  type ListData,
  patchInList,
  prependToList,
  removeFromList,
  replaceInList,
} from "../logic/participant-list";
import { moveBuyer } from "../logic/participant-tickets";
import { movedFromWaitlist, waitlistedAsParticipant } from "../logic/waitlist";

type ParticipantsData = ListData<ParticipantRow>;
type WaitlistData = ListData<PersonRowData>;

export type RowBusy = { id: string; label: string } | null;
export type Notice = { message: string; tone: "success" | "error" } | null;

const OFFLINE = "Couldn't reach Togeda. Check your connection and try again.";

/**
 * Every host action on a participant, and what each one does to the lists afterwards (SPEC rules
 * 19-22). iOS edits its three published arrays at once; the web applies the same edits to every
 * cached participants list — All, Mutual and each search — so a row that changes changes everywhere,
 * and nobody loses their place in a long list.
 *
 * Nothing here is optimistic: iOS changes its arrays only after the call succeeds
 * (`EventViewModel.swift:58-64`, `UsersListView.swift:750`), so a refusal leaves the list exactly as
 * it was and says why. One action runs at a time, as one row at a time is busy on iOS.
 */
export function useParticipantActions({
  eventId,
  isAskToJoin,
  needsLocationalConfirmation,
}: {
  eventId: string;
  /** Ask-to-join events have no waiting list to pull anyone in from (rule 20). */
  isAskToJoin: boolean;
  /** A check-in event marks everyone Not Shown until they arrive, as the backend does (rule 19). */
  needsLocationalConfirmation: boolean;
}) {
  const client = useQueryClient();
  const [busy, setBusy] = useState<RowBusy>(null);
  const [notice, setNotice] = useState<Notice>(null);

  /** Applies one edit to All, Mutual and every search list at once. */
  const editLists = useCallback(
    (change: (data: ParticipantsData | undefined) => ParticipantsData | undefined) => {
      client.setQueriesData<ParticipantsData>({ queryKey: eventKeys.participants(eventId) }, change);
    },
    [client, eventId],
  );

  /**
   * The backend moves queued people in as room appears, so after a removal the waiting list is read
   * again and whoever left its front is put at the top of the participants lists
   * (`EventViewModel.swift:315-331`). Only the screen's own copy of the waiting list can say who
   * moved, so with no copy loaded there is nothing to compare and nothing to add — and the next
   * read of the list brings them anyway.
   */
  const pullInWaitlisted = useCallback(async () => {
    if (isAskToJoin) return;
    const before = client.getQueryData<WaitlistData>(eventKeys.waitlist(eventId));
    const waiting = (before?.pages ?? []).flatMap((page) => page.items);
    if (waiting.length === 0) return;

    const answer = await eventPeopleApi.waitlist(eventId, 0, PEOPLE_PAGE_SIZE).catch(() => null);
    if (!answer?.ok) return;
    client.setQueryData<WaitlistData>(eventKeys.waitlist(eventId), { pages: [answer.data], pageParams: [0] });

    const alreadyIn = idsInList(client.getQueryData<ParticipantsData>(eventKeys.participantsTab(eventId, "all")));
    const moved = movedFromWaitlist(waiting, answer.data.items, alreadyIn);
    if (moved.length === 0) return;
    const rows = moved.map((person) => waitlistedAsParticipant(person, needsLocationalConfirmation));
    editLists((data) => prependToList(data, rows));
  }, [client, editLists, eventId, isAskToJoin, needsLocationalConfirmation]);

  /**
   * A removal that banned: the banned list is read again, so the entry row above this one appears
   * (`UsersListView.swift:759-762`). A removal that didn't ban changes nothing there.
   */
  const banned = useCallback(
    async (ban: boolean) => {
      if (ban) await refreshBans(client, "event", eventId);
    },
    [client, eventId],
  );

  /** Runs one row's action, keeping the row busy and turning a refusal into a message. */
  const run = useCallback(
    async function <T>(
      rowId: string,
      label: string,
      action: () => Promise<AppApiResult<T>>,
      onDone: (data: T) => void | Promise<void>,
      fallback: string,
    ): Promise<boolean> {
      if (busy) return false;
      setBusy({ id: rowId, label });
      setNotice(null);
      try {
        const res = await action();
        if (!res.ok) {
          setNotice({ message: failureMessage(res, fallback), tone: "error" });
          return false;
        }
        await onDone(res.data);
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
    /** For a screen that must say something itself: the disabled No-Show hint. */
    say: useCallback(
      (message: string, tone: "success" | "error" = "error") => setNotice({ message, tone }),
      [],
    ),

    /** Arrived, Not Shown or back to NONE. The buyer's own seat moves with it (rule 22). */
    setArrival: (row: ParticipantRow, status: LocationStatus) =>
      run(
        row.id,
        "Saving…",
        () => eventPeopleApi.setArrival(eventId, row.id, status),
        () => editLists((data) => patchInList(data, row.id, (person) => moveBuyer(person, status))),
        "Couldn't change their status. Please try again.",
      ),

    makeCoHost: (row: ParticipantRow) =>
      run(
        row.id,
        "Saving…",
        () => eventPeopleApi.addCoHost(eventId, row.id),
        () => editLists((data) => patchInList(data, row.id, (person) => ({ ...person, type: "CO_HOST" }))),
        "Couldn't make them a co-host. Please try again.",
      ),

    removeCoHost: (row: ParticipantRow) =>
      run(
        row.id,
        "Saving…",
        () => eventPeopleApi.removeCoHost(eventId, row.id),
        () => editLists((data) => patchInList(data, row.id, (person) => ({ ...person, type: "NORMAL" }))),
        "Couldn't remove them as a co-host. Please try again.",
      ),

    /** Free events: off the event, with or without a ban. */
    remove: (row: ParticipantRow, ban: boolean) =>
      run(
        row.id,
        "Removing…",
        () => eventPeopleApi.remove(eventId, row.id, ban),
        async () => {
          editLists((data) => removeFromList(data, row.id));
          await pullInWaitlisted();
          await banned(ban);
        },
        "Couldn't remove them. Please try again.",
      ),

    /** Paid events: refunded and off the event. */
    refund: (row: ParticipantRow, ban: boolean) =>
      run(
        row.id,
        "Refunding…",
        () => eventPeopleApi.refund(eventId, row.id, ban),
        async () => {
          editLists((data) => removeFromList(data, row.id));
          await pullInWaitlisted();
          await banned(ban);
        },
        "Couldn't refund them. Please try again.",
      ),

    /** The tickets sheet's Save / Check in everyone: the server's row replaces the old one. */
    checkIn: (row: ParticipantRow, body: CheckInRequest) =>
      run(
        row.id,
        "Saving…",
        () => eventPeopleApi.checkIn(eventId, row.id, body),
        (saved) => editLists((data) => replaceInList(data, saved)),
        "Couldn't save the check-in. Please try again.",
      ),
  };
}
