"use client";

import { RequestRow } from "~/components/lists/RequestRow";
import { Pill } from "~/components/ui/Pill";
import type { JoinRequestRow } from "~/lib/app-api/types/events";
import { daysLeftLabel } from "../../logic/join-request";
import { ticketPillLabel } from "../../logic/participant-tickets";
import type { RequestBusy } from "../../hooks/useJoinRequestActions";

/**
 * One event join request: `RequestRow` with the ticket pills in its `meta` slot, which is what
 * iOS's shared `UserRequestComponent` does with its `tickets` argument.
 *
 * The tickets are read-only here: the request is not a participant yet, so there is nothing to check
 * in (rule 30).
 */
export function JoinRequestRowView({
  row,
  busy,
  onDecide,
  onOpenTickets,
}: {
  row: JoinRequestRow;
  busy: RequestBusy;
  onDecide: (action: "ACCEPT" | "DENY") => void;
  onOpenTickets: () => void;
}) {
  const name = `${row.firstName} ${row.lastName}`.trim();

  return (
    <RequestRow
      person={row}
      expiry={row.expiration === undefined ? null : daysLeftLabel(row.expiration, Date.now())}
      busy={busy?.id === row.id ? busy.action : null}
      onDecide={onDecide}
      meta={
        row.tickets.length > 0 && (
          <button
            type="button"
            onClick={onOpenTickets}
            aria-label={`See ${name}'s tickets`}
            className="flex flex-wrap items-center gap-1.5 rounded-full transition-opacity hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
          >
            {row.tickets.map((ticket) => (
              <Pill key={ticket.id}>{ticketPillLabel(ticket, false)}</Pill>
            ))}
          </button>
        )
      }
    />
  );
}
