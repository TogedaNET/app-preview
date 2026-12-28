// What the event routes accept in their body or query (tickets, holds, check-in, host actions).
// The event itself is the path segment, checked by eventIdParams (~/lib/validation/params).
import { z } from "zod";
import type { OperationQuery, Schemas } from "~/lib/api/types";

// A cart of ticket types (multi-ticketing): each ticket type at most once, 1–10 units of it.
// Its output is the TicketCartDto body, so it must satisfy the spec type.
export const ticketCartSchema = z.object({
  items: z
    .array(
      z.object({
        ticketId: z.string().min(1).max(100),
        quantity: z.number().int().min(1).max(10),
      }),
    )
    .min(1, "Pick at least one ticket")
    // iOS EventTicketLimits.maxTickets: an event has at most 30 ticket types.
    .max(30)
    .refine(
      (items) => new Set(items.map((i) => i.ticketId)).size === items.length,
      "Each ticket type can appear only once",
    ),
  promoCode: z
    .string()
    .trim()
    .max(32)
    .transform((c) => c.toUpperCase())
    .optional()
    .transform((c) => (c === "" ? undefined : c)),
}) satisfies z.ZodType<Schemas["TicketCartDto"], z.ZodTypeDef, unknown>;

/** The checkout whose seats to give back, when the browser knows its PaymentIntent. */
export const releaseHoldQuerySchema = z.object({
  paymentIntentId: z.string().regex(/^pi_[A-Za-z0-9]+$/).optional(),
});

// The browser's position: the route measures the distance to the event itself.
export const confirmArrivalSchema = z.object({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
});

/** The host starting or ending their event (startOrEndPost). */
export const eventHostSchema = z.object({
  action: z.enum(["START", "END"]) satisfies z.ZodType<OperationQuery<"startOrEndPost">["action"]>,
});

/** Hide or reveal: the one thing the browser says, and the session says for whom. */
export const hideEventSchema = z.object({ hide: z.boolean() });

/**
 * The ended event's chat permissions (updateChatPermission, ticket 3.5). Both fields are optional
 * because the backend leaves a missing one as it is, and the form sends only what changed (R9) — but
 * a body with neither would be a call that does nothing, so it is refused here.
 */
export const chatPermissionsSchema = z
  .object({
    isRestricted: z.boolean().optional(),
    chatSharePermission: z.enum(["ALL", "ADMINS_ONLY", "REQUIRES_APPROVAL"]).optional(),
  })
  .refine(
    (body) => body.isRestricted !== undefined || body.chatSharePermission !== undefined,
    "Nothing to change",
  ) satisfies z.ZodType<Schemas["PatchChatPermissionDto"], z.ZodTypeDef, unknown>;

// ── Event people (ticket 3.3) ─────────────────────────────────────────────────
// The person acted on is a path segment, never a body field: the viewer comes from the session and
// the target from the URL (web-rules rule 3).

/** iOS's page size for every event people list (`EventViewModel.swift:35, 43, 208, 230`). */
export const PEOPLE_PAGE_SIZE = 15;

/** A people list's paging, as `usePagedList` sends it. */
const peoplePaging = {
  page: z.coerce.number().int().min(0).max(10_000),
  size: z.coerce.number().int().min(1).max(50),
};

export const peoplePageSchema = z.object(peoplePaging);

/**
 * The participants list. `tab` picks All or Mutual; a non-empty `q` searches instead, which is how
 * iOS's search overlays both tabs (`UsersListView.swift:357-387`).
 */
export const participantsQuerySchema = z.object({
  ...peoplePaging,
  tab: z.enum(["all", "mutual"]).default("all"),
  q: z
    .string()
    .trim()
    .max(100)
    .optional()
    .transform((text) => (text === "" ? undefined : text)),
});

/** Marking one participant Arrived, Not Shown or back to NONE. */
export const arrivalStatusSchema = z.object({
  status: z.enum(["ARRIVED", "NOT_SHOWN", "NONE"]) satisfies z.ZodType<
    OperationQuery<"updateParticipantLocationStatus">["locationStatus"]
  >,
});

/**
 * Checking in the people on one participant's tickets. Every ticket type carries its absolute
 * count, and the buyer's arrival only when it changed (`ParticipantTicketsSheet.swift:281-288`).
 */
export const checkInSchema = z.object({
  locationStatus: z.enum(["ARRIVED", "NOT_SHOWN", "NONE"]).optional(),
  tickets: z
    .array(
      z.object({
        ticketId: z.string().min(1).max(100),
        arrivedQuantity: z.number().int().min(0).max(1000),
      }),
    )
    // iOS EventTicketLimits.maxTickets: an event has at most 30 ticket types.
    .max(30),
}) satisfies z.ZodType<Schemas["UpdateParticipantArrivalsDto"], z.ZodTypeDef, unknown>;

/**
 * Remove and Ban / Remove Only, in the query of a DELETE (`UsersListView.swift:486-501`).
 * Spelled out rather than coerced: `z.coerce.boolean()` turns the string "false" into `true`,
 * which would ban everyone the host meant to let back in.
 */
export const removeQuerySchema = z.object({
  ban: z.enum(["true", "false"]).transform((value) => value === "true"),
});

/** Refund and Ban / Refund Only, in a POST body (`UsersListView.swift:467-485`). */
export const refundSchema = z.object({ ban: z.boolean() });

/** Answering one join request (`UserJoinRequestsView.swift:45-67`). */
export const joinRequestDecisionSchema = z.object({
  action: z.enum(["ACCEPT", "DENY"]) satisfies z.ZodType<OperationQuery<"acceptJoinRequest">["action"]>,
});
