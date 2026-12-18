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
