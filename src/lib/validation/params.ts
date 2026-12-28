// The path segments of our /api routes (/api/events/[eventId]/…), checked the same way everywhere.
// Pure zod: safe anywhere.
import { z } from "zod";

/** A backend id: the backend's own ids are far shorter than 100 characters. */
export const id = z.string().min(1).max(100);

export const eventIdParams = z.object({ eventId: id });

export const clubIdParams = z.object({ clubId: id });

export const clubTierParams = z.object({ clubId: id, tierId: id });

/** One person inside one event: the participants, requests and waitlist routes (ticket 3.3). */
export const eventParticipantParams = z.object({ eventId: id, userId: id });

/** One person inside one club: the unban route (ticket 3.4); 4.2's member actions take the same. */
export const clubMemberParams = z.object({ clubId: id, userId: id });
