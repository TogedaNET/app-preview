// Turning the backend's people into the rows the browser is allowed to have (SPEC rules 6-9).
// Pure: the routes call it on the server, and its tests pin the one rule that would leak if it were
// left to the UI — who may see whose tickets.
import type { EventJoinRequest, ExtendedMiniUser, MiniEventTicket, MiniUser } from "~/lib/api/types";
import type { JoinRequestRow, ParticipantRow, ParticipantTicket, PersonRowData } from "~/lib/app-api/types/events";
import { given } from "~/lib/dto/given";

/** Who is looking, as far as the rows are concerned. */
export type RowViewer = {
  /** The signed-in person's own id, so their own row keeps its tickets. */
  id: string;
  /** Their role in this event (`post.currentUserRole`, "NORMAL" when the backend leaves it out). */
  role: "HOST" | "CO_HOST" | "NORMAL";
};

export const isEventStaff = (viewer: RowViewer): boolean => viewer.role === "HOST" || viewer.role === "CO_HOST";

/**
 * The host and co-hosts see which tickets each participant bought, and everyone sees their own;
 * other rows only show guests (`UsersListView.swift:768-770`).
 */
export const canSeeTickets = (viewer: RowViewer, personId: string): boolean =>
  isEventStaff(viewer) || viewer.id === personId;

/** Everyone the tickets admit, the buyer included. */
export const ticketCount = (tickets: readonly { quantity: number }[]): number =>
  tickets.reduce((total, ticket) => total + ticket.quantity, 0);

/** The name, photo and seal every people list draws. `profilePhotos` is required but can be empty. */
export function toPersonRow(user: MiniUser): PersonRowData {
  return {
    id: user.id,
    firstName: user.firstName,
    lastName: user.lastName,
    photo: user.profilePhotos[0],
    userRole: user.userRole,
  };
}

/** A ticket as a row draws it: no price, which nothing on these screens shows. */
const toRowTicket = (ticket: MiniEventTicket): ParticipantTicket => ({
  id: ticket.id,
  name: ticket.name,
  quantity: ticket.quantity,
  // The backend sends a count only to those allowed to see it, so its absence is the gate.
  ...(ticket.arrivedQuantity === null || ticket.arrivedQuantity === undefined
    ? {}
    : { arrivedQuantity: ticket.arrivedQuantity }),
});

/**
 * One participant, cut to what this viewer may have. A row whose tickets are hidden carries the
 * guest count instead — `sum(quantity) - 1`, never the ticket types or the prices.
 */
export function toParticipantRow(entry: ExtendedMiniUser, viewer: RowViewer): ParticipantRow {
  const tickets = entry.tickets ?? [];
  const row: ParticipantRow = {
    ...toPersonRow(entry.user),
    type: entry.type,
    locationStatus: entry.locationStatus,
    guests: 0,
  };
  if (canSeeTickets(viewer, entry.user.id)) {
    if (tickets.length > 0) row.tickets = tickets.map(toRowTicket);
    return row;
  }
  row.guests = Math.max(0, ticketCount(tickets) - 1);
  return row;
}

/** One join request. Only a host or co-host can read this list, so the tickets always travel. */
export function toJoinRequestRow(request: EventJoinRequest): JoinRequestRow {
  return {
    ...toPersonRow(request.miniUser),
    // `given`, not `=== undefined`: the spec marks expiration optional and this backend fills an
    // optional field with an explicit null, which `daysLeftLabel` then reads as "0 days left" —
    // a request that looks like it expires today when it has no expiry at all.
    ...(given(request.expiration) ? { expiration: request.expiration } : {}),
    tickets: request.tickets.map(toRowTicket),
  };
}
