"use client";

import { PersonRow } from "~/components/lists/PersonRow";
import { Pill } from "~/components/ui/Pill";
import type { ParticipantRow } from "~/lib/app-api/types/events";
import { userPath } from "~/lib/links/urls";
import type { ActionContext, ParticipantAction } from "../../logic/participant-actions";
import { isEventStaff } from "../../logic/participant-row";
import { guestsLabel, showsArrivals, ticketPillLabel } from "../../logic/participant-tickets";
import { ParticipantMenu } from "./ParticipantMenu";

/**
 * Host and Co-Host, then Arrived and Not Shown: one badge, as iOS shows one
 * (`UsersListView.swift:789-830`, and the same four on the rating screen,
 * `RateParticipantsView.swift:268-285`). Exported for ticket 3.6's like row.
 */
export function StatusBadge({ row }: { row: ParticipantRow }) {
  if (row.type === "HOST") return <Pill tone="blue">Host</Pill>;
  if (row.type === "CO_HOST") return <Pill tone="blue">Co-Host</Pill>;
  if (row.locationStatus === "ARRIVED") return <Pill tone="emerald">Arrived</Pill>;
  if (row.locationStatus === "NOT_SHOWN") return <Pill tone="red">Not Shown</Pill>;
  return null;
}

/**
 * One participant: their identity, the badge their role or arrival earns, their ticket pills or
 * "+N guests", and the ⋯ menu.
 *
 * A pill opens the tickets sheet, as tapping the ticket row does on iOS. Someone whose tickets this
 * viewer may not see has no `tickets` field at all — the route left it out — so there is nothing to
 * open and the guests count is all they get (rules 6-7).
 */
export function ParticipantRowView({
  row,
  context,
  hasStarted,
  busyLabel,
  onAction,
  onOpenTickets,
}: {
  row: ParticipantRow;
  context: ActionContext;
  /** `status !== "NOT_STARTED"`: before that only staff see arrival counts (rule 8). */
  hasStarted: boolean;
  /** "Removing…" / "Refunding…" while this row's action runs. */
  busyLabel?: string | null;
  onAction: (action: ParticipantAction) => void;
  onOpenTickets: () => void;
}) {
  const name = `${row.firstName} ${row.lastName}`.trim();
  const withArrivals = showsArrivals(row, isEventStaff(context.viewer), hasStarted);
  const guests = guestsLabel(row.guests);

  return (
    <PersonRow
      name={name}
      photo={row.photo}
      userRole={row.userRole}
      href={userPath(row.id)}
      busy={busyLabel}
      meta={
        <span className="flex flex-wrap items-center gap-1.5">
          <StatusBadge row={row} />
          {row.tickets?.length ? (
            <button
              type="button"
              onClick={onOpenTickets}
              aria-label={`See ${name}'s tickets`}
              className="flex flex-wrap items-center gap-1.5 rounded-full transition-opacity hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
            >
              {row.tickets.map((ticket) => (
                <Pill key={ticket.id}>{ticketPillLabel(ticket, withArrivals)}</Pill>
              ))}
            </button>
          ) : (
            guests && <Pill>{guests}</Pill>
          )}
        </span>
      }
      trailing={<ParticipantMenu row={row} context={context} onAction={onAction} />}
    />
  );
}
