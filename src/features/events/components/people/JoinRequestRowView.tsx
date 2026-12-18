"use client";

import { PersonRow } from "~/components/lists/PersonRow";
import { Button } from "~/components/ui/Button";
import { Pill } from "~/components/ui/Pill";
import type { JoinRequestRow } from "~/lib/app-api/types/events";
import { userPath } from "~/lib/links/urls";
import { daysLeftLabel } from "../../logic/join-request";
import { ticketPillLabel } from "../../logic/participant-tickets";
import type { RequestBusy } from "../../hooks/useJoinRequestActions";

/**
 * One join request (`UserRequestComponent.swift`): the person, how long their request has left,
 * their tickets, and Confirm / Delete.
 *
 * The buttons sit under the name on a phone and beside it from `sm`, because two 44 px buttons and a
 * 60 px photo do not fit a 390 px row. The tickets are read-only here: the request is not a
 * participant yet, so there is nothing to check in (rule 30).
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
  const mine = busy?.id === row.id;
  const expiry = row.expiration === undefined ? null : daysLeftLabel(row.expiration, Date.now());

  return (
    <div className="flex flex-col gap-2 py-1 sm:flex-row sm:items-center sm:gap-3">
      <div className="min-w-0 flex-1">
        <PersonRow
          name={name}
          photo={row.photo}
          userRole={row.userRole}
          href={userPath(row.id)}
          meta={
            <span className="flex flex-wrap items-center gap-1.5">
              {expiry && <span className="text-xs text-fg-muted">{expiry}</span>}
              {row.tickets.length > 0 && (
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
              )}
            </span>
          }
        />
      </div>

      <div className="flex shrink-0 gap-2.5 pl-18 sm:pl-0">
        <Button
          size="sm"
          fullWidth
          loading={mine && busy?.action === "ACCEPT"}
          loadingLabel="Confirming…"
          softDisabled={mine && busy?.action === "DENY"}
          aria-label={`Confirm ${name}`}
          onClick={() => onDecide("ACCEPT")}
        >
          Confirm
        </Button>
        <Button
          size="sm"
          variant="secondary"
          fullWidth
          loading={mine && busy?.action === "DENY"}
          loadingLabel="Deleting…"
          softDisabled={mine && busy?.action === "ACCEPT"}
          aria-label={`Delete ${name}'s request`}
          onClick={() => onDecide("DENY")}
        >
          Delete
        </Button>
      </div>
    </div>
  );
}
