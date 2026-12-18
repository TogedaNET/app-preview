// The participant tickets sheet's rules (SPEC rules 22, 31-38), ported from
// `Core/EventView/View/Tickets/ParticipantTicketsSheet.swift`. Pure, so the counting, the buyer's
// seat and what the Check in button sends are all testable without a browser.
import type {
  CheckInRequest,
  LocationStatus,
  ParticipantRow,
  ParticipantTicket,
} from "~/lib/app-api/types/events";

/** Everyone the tickets admit, the buyer included. */
export const ticketCount = (row: ParticipantRow): number =>
  (row.tickets ?? []).reduce((total, ticket) => total + ticket.quantity, 0);

/** People on these tickets who have arrived, the buyer included. */
export const arrivedCount = (row: ParticipantRow): number =>
  (row.tickets ?? []).reduce((total, ticket) => total + (ticket.arrivedQuantity ?? 0), 0);

/**
 * The participant brings guests and the server sent a count for every ticket type, which it does for
 * the host, co-hosts and the participant themselves. Otherwise the tickets show as they always have.
 */
export const hasArrivalCounts = (row: ParticipantRow): boolean =>
  ticketCount(row) > 1 && (row.tickets ?? []).every((ticket) => ticket.arrivedQuantity !== undefined);

/**
 * How many of those tickets have arrived: the host and co-hosts track it all along, and a
 * participant sees their own once the event has started (`UsersListView.swift:774-776`).
 */
export const showsArrivals = (row: ParticipantRow, isStaff: boolean, hasStarted: boolean): boolean =>
  hasArrivalCounts(row) && (isStaff || hasStarted);

/** "3 tickets · 2 guests": the buyer's own ticket plus the ones for the people they bring. */
export function ticketsSubtitle(row: ParticipantRow): string {
  const count = ticketCount(row);
  const tickets = count === 1 ? "1 ticket" : `${count} tickets`;
  const guests = count - 1;
  if (guests <= 0) return tickets;
  return `${tickets} · ${guests === 1 ? "1 guest" : `${guests} guests`}`;
}

/** "+2 guests" for rows whose tickets are hidden; null for someone who came alone. */
export function guestsLabel(guests: number): string | null {
  if (guests <= 0) return null;
  return guests === 1 ? "+1 guest" : `+${guests} guests`;
}

/** A ticket pill: "1/2 VIP" while arrivals are shown, else "2 × VIP". */
export const ticketPillLabel = (ticket: ParticipantTicket, withArrivals: boolean): string =>
  withArrivals ? `${ticket.arrivedQuantity ?? 0}/${ticket.quantity} ${ticket.name}` : `${ticket.quantity} × ${ticket.name}`;

/**
 * Sets the buyer's own status the way the server's Arrived / Not Shown toggle does: becoming
 * Arrived counts them on the first ticket type with room, and leaving Arrived takes one off the
 * first type with someone counted. Types without a count are never touched.
 */
export function moveBuyer(row: ParticipantRow, status: LocationStatus): ParticipantRow {
  const tickets = row.tickets;
  let moved = tickets;
  if (status === "ARRIVED" && row.locationStatus !== "ARRIVED" && tickets) {
    const index = tickets.findIndex((t) => (t.arrivedQuantity ?? t.quantity) < t.quantity);
    moved = index < 0 ? tickets : withArrived(tickets, index, +1);
  } else if (status !== "ARRIVED" && row.locationStatus === "ARRIVED" && tickets) {
    const index = tickets.findIndex((t) => (t.arrivedQuantity ?? 0) > 0);
    moved = index < 0 ? tickets : withArrived(tickets, index, -1);
  }
  return { ...row, locationStatus: status, ...(moved ? { tickets: moved } : {}) };
}

/** One ticket type's count moved by `by`; a type with no count of its own stays untouched. */
function withArrived(tickets: ParticipantTicket[], index: number, by: number): ParticipantTicket[] {
  return tickets.map((ticket, i) => {
    if (i !== index || ticket.arrivedQuantity === undefined) return ticket;
    return { ...ticket, arrivedQuantity: ticket.arrivedQuantity + by };
  });
}

/** One ticket type's count set outright, from the stepper. */
export function setArrived(row: ParticipantRow, index: number, arrived: number): ParticipantRow {
  const tickets = (row.tickets ?? []).map((ticket, i) => (i === index ? { ...ticket, arrivedQuantity: arrived } : ticket));
  return { ...row, tickets };
}

/** The stepper's bounds: while the buyer is marked Arrived, someone has to stay counted. */
export function stepperBounds(row: ParticipantRow, ticket: ParticipantTicket): { canRemove: boolean; canAdd: boolean } {
  const arrived = ticket.arrivedQuantity ?? 0;
  return {
    canRemove: arrived > 0 && !(row.locationStatus === "ARRIVED" && arrivedCount(row) === 1),
    canAdd: arrived < ticket.quantity,
  };
}

/** Whether anything in the draft differs from the row it started as. */
export function isEdited(draft: ParticipantRow, original: ParticipantRow): boolean {
  if (draft.locationStatus !== original.locationStatus) return true;
  const a = draft.tickets ?? [];
  const b = original.tickets ?? [];
  if (a.length !== b.length) return true;
  return a.some((ticket, i) => {
    const was = b[i];
    return !was || ticket.id !== was.id || ticket.arrivedQuantity !== was.arrivedQuantity;
  });
}

/**
 * What the button at the bottom sends: the host's edits, or, before any, everyone on the tickets.
 * Null when there is nothing left to send, and the button is then absent.
 */
export function checkInTarget(draft: ParticipantRow, original: ParticipantRow): ParticipantRow | null {
  if (isEdited(draft, original)) return draft;
  const tickets = original.tickets ?? [];
  if (!tickets.some((ticket) => (ticket.arrivedQuantity ?? 0) < ticket.quantity)) return null;

  const everyone: ParticipantRow = {
    ...original,
    tickets: tickets.map((ticket) => ({ ...ticket, arrivedQuantity: ticket.quantity })),
  };
  // A buyer the host already marked Not Shown gave their tickets away, so they stay Not Shown.
  if (original.type === "NORMAL" && original.locationStatus === "NONE") everyone.locationStatus = "ARRIVED";
  return everyone;
}

/**
 * Every ticket type with its absolute count, so the list is never empty, and the buyer's status only
 * when it changed.
 */
export function checkInBody(target: ParticipantRow, original: ParticipantRow): CheckInRequest {
  return {
    ...(target.locationStatus === original.locationStatus ? {} : { locationStatus: target.locationStatus }),
    tickets: (target.tickets ?? []).map((ticket) => ({
      ticketId: ticket.id,
      arrivedQuantity: ticket.arrivedQuantity ?? 0,
    })),
  };
}
