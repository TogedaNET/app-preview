"use client";

import { useState } from "react";
import { PeopleList } from "~/components/lists/PeopleList";
import { Toast } from "~/components/ui/Toast";
import type { JoinRequestRow, ParticipantRow } from "~/lib/app-api/types/events";
import { useJoinRequestActions } from "../../hooks/useJoinRequestActions";
import { useEventJoinRequests } from "../../hooks/usePeopleLists";
import { JoinRequestRowView } from "./JoinRequestRowView";
import { ParticipantTicketsSheet } from "./ParticipantTicketsSheet";

/** A request's tickets, shown in the participants sheet with nothing to change (rule 30). */
function asReadOnlyRow(row: JoinRequestRow): ParticipantRow {
  return { ...row, type: "NORMAL", locationStatus: "NONE", guests: 0 };
}

/** Event Join Requests (`UserJoinRequestsView.swift`): the people waiting for the host's answer. */
export function JoinRequestsList({ eventId }: { eventId: string }) {
  const list = useEventJoinRequests(eventId);
  const { busy, notice, dismissNotice, decide } = useJoinRequestActions(eventId);
  const [tickets, setTickets] = useState<JoinRequestRow | null>(null);

  return (
    <>
      <PeopleList
        list={list}
        skeleton="request"
        emptyIcon="inbox"
        emptyTitle="No join requests right now"
        failedTitle="Couldn't load the join requests"
      >
        {list.items.map((row) => (
          <li key={row.id}>
            <JoinRequestRowView
              row={row}
              busy={busy}
              onDecide={(action) => void decide(row, action)}
              onOpenTickets={() => setTickets(row)}
            />
          </li>
        ))}
      </PeopleList>

      {tickets && (
        <ParticipantTicketsSheet
          row={asReadOnlyRow(tickets)}
          canCheckIn={false}
          busy={false}
          onSave={() => undefined}
          onClose={() => setTickets(null)}
        />
      )}

      {notice && <Toast message={notice.message} tone={notice.tone} onDone={dismissNotice} />}
    </>
  );
}
