// Our own /api routes, joining, leaving and cancelling a request (events and clubs): the types both sides check against.
// The routes take the event or club in the path (/api/events/[eventId]/join, /api/clubs/[clubId]/join, …);
// ../participation.ts picks the path from `type`. Types only: safe for client components.

export type ParticipationTarget = { type: "event" | "club"; id: string };

export type JoinRequest = ParticipationTarget;

export type LeaveRequest = ParticipationTarget;

/** A missing type means an event. */
export type CancelJoinRequest = { type?: ParticipationTarget["type"]; id: string };
