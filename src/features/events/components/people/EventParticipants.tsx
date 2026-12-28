"use client";

import { useState } from "react";
import { PeopleList } from "~/components/lists/PeopleList";
import { SearchField } from "~/components/lists/SearchField";
import { Tabs } from "~/components/ui/Tabs";
import { Toast } from "~/components/ui/Toast";
import { eventPeopleApi } from "~/lib/app-api/event-people";
import { failureMessage } from "~/lib/app-api/errors";
import type { ParticipantRow } from "~/lib/app-api/types/events";
import type { PeopleContext } from "../../server/people";
import { noShowState } from "../../logic/no-show";
import { ARRIVAL_OF, type ParticipantAction } from "../../logic/participant-actions";
import { isEventStaff } from "../../logic/participant-row";
import { hasArrivalCounts } from "../../logic/participant-tickets";
import { useEventParticipants } from "../../hooks/usePeopleLists";
import { useParticipantActions } from "../../hooks/useParticipantActions";
import { ApplyNoShowButton } from "./ApplyNoShowButton";
import { ParticipantRowView } from "./ParticipantRowView";
import { ParticipantTicketsSheet } from "./ParticipantTicketsSheet";
import { BansEntry, RequestsEntry, WaitlistEntry } from "./PeopleEntries";
import { RemoveDialog } from "./RemoveDialog";

const TABS = [
  { id: "all" as const, label: "All" },
  { id: "mutual" as const, label: "Mutual" },
];

const EMPTY = {
  all: { icon: "users" as const, title: "No participants yet" },
  mutual: { icon: "user-group" as const, title: "No mutual friends" },
  search: { icon: "magnifying-glass" as const, title: "No results" },
};

/**
 * The participants screen (`UsersListView.swift`): the search box, the All and Mutual tabs, the
 * entry rows into the join requests and the waiting list, Apply No-Show, and a row per person with
 * everything this viewer may do to them.
 *
 * The three lists are separate queries, so switching tabs or clearing a search keeps what was
 * already loaded. Only a host or co-host reads the requests and the waiting list, and only to draw
 * the entry rows — which is also what makes the removal able to say who moved in off the waiting
 * list (rule 20).
 */
export function EventParticipants({ context, noShowsApplied }: { context: PeopleContext; noShowsApplied: boolean }) {
  const { eventId, viewer, status, paid, askToJoin, isParticipating } = context;
  const staff = isEventStaff(viewer);
  const hasEnded = status === "HAS_ENDED";
  const hasStarted = status !== "NOT_STARTED";

  const [tab, setTab] = useState<"all" | "mutual">("all");
  const [query, setQuery] = useState("");
  const [removing, setRemoving] = useState<ParticipantRow | null>(null);
  const [tickets, setTickets] = useState<ParticipantRow | null>(null);
  const [applied, setApplied] = useState(noShowsApplied);
  const [applying, setApplying] = useState(false);

  const list = useEventParticipants(eventId, tab, query);
  const actions = useParticipantActions({
    eventId,
    isAskToJoin: askToJoin,
    needsLocationalConfirmation: context.needsLocationalConfirmation,
  });

  // The entry rows read the first page of each list; nobody but a host or co-host may read them, and
  // an event that has ended has nothing left to decide.
  const canSeeEntries = staff && !hasEnded;
  const noShow = noShowState({ isHost: viewer.role === "HOST", hasEnded, applied });

  const actionContext = { viewer, isParticipating, hasEnded, paid };
  const searching = query.length > 0;
  const empty = searching ? EMPTY.search : EMPTY[tab];

  async function applyNoShows() {
    setApplying(true);
    try {
      const res = await eventPeopleApi.applyNoShows(eventId);
      if (res.ok) {
        setApplied(true);
        await list.refresh();
        actions.say("The no-shows were applied.", "success");
      } else {
        actions.say(failureMessage(res, "Couldn't apply the no-shows. Please try again."));
      }
    } catch {
      actions.say("Couldn't reach Togeda. Check your connection and try again.");
    } finally {
      setApplying(false);
    }
  }

  function onAction(row: ParticipantRow, action: ParticipantAction) {
    const arrival = ARRIVAL_OF[action];
    if (arrival) return void actions.setArrival(row, arrival);
    if (action === "makeCoHost") return void actions.makeCoHost(row);
    if (action === "removeCoHost") return void actions.removeCoHost(row);
    if (action === "remove" || action === "refund") return setRemoving(row);
    // "report" is disabled until ticket 2.5 lands.
  }

  return (
    <div className="space-y-4">
      <SearchField label="Search the participants" placeholder="Search participants" onQueryChange={setQuery} />

      {(!searching || noShow.visible) && (
        <div className="flex items-center justify-between gap-3">
          {/* Searching replaces both tabs with the results, as iOS hides them (rule 5). */}
          {searching ? <span /> : <Tabs items={TABS} value={tab} onChange={setTab} label="Which participants to show" />}
          <ApplyNoShowButton
            state={noShow}
            busy={applying}
            onApply={() => void applyNoShows()}
            onHint={(message) => actions.say(message)}
          />
        </div>
      )}

      {canSeeEntries && (askToJoin ? <RequestsEntry eventId={eventId} /> : <WaitlistEntry eventId={eventId} />)}
      {/* The banned row draws nothing while nobody is banned, so it needs no condition of its own
          beyond rule 12's: a live event, seen by its host or a co-host. */}
      {canSeeEntries && <BansEntry eventId={eventId} />}

      <PeopleList
        list={list}
        emptyIcon={empty.icon}
        emptyTitle={empty.title}
        failedTitle="Couldn't load the participants"
      >
        {list.items.map((row) => (
          <li key={row.id}>
            <ParticipantRowView
              row={row}
              context={actionContext}
              hasStarted={hasStarted}
              busyLabel={actions.busy?.id === row.id ? actions.busy.label : null}
              onAction={(action) => onAction(row, action)}
              onOpenTickets={() => setTickets(row)}
            />
          </li>
        ))}
      </PeopleList>

      {removing && (
        <RemoveDialog
          row={removing}
          paid={paid}
          onConfirm={(ban) => {
            const row = removing;
            setRemoving(null);
            void (paid ? actions.refund(row, ban) : actions.remove(row, ban));
          }}
          onCancel={() => setRemoving(null)}
        />
      )}

      {tickets && (
        <ParticipantTicketsSheet
          row={tickets}
          canCheckIn={staff && hasArrivalCounts(tickets)}
          busy={actions.busy?.id === tickets.id}
          onSave={(body) => {
            const row = tickets;
            void actions.checkIn(row, body).then((saved) => {
              if (saved) setTickets(null);
            });
          }}
          onClose={() => setTickets(null)}
        />
      )}

      {actions.notice && (
        <Toast message={actions.notice.message} tone={actions.notice.tone} onDone={actions.dismissNotice} />
      )}
    </div>
  );
}
