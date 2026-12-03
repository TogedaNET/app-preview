// What the event routes accept (tickets, holds, check-in, host actions).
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

/** What the ticket-cart routes take: the cart plus the event it's for. */
export const ticketCartRequestSchema = ticketCartSchema.extend({
  postId: z.string().min(1).max(100),
});

export const releaseHoldParamSchema = z.object({
  postId: z.string().min(1).max(100),
  paymentIntentId: z.string().regex(/^pi_[A-Za-z0-9]+$/).optional(),
});

// The browser's position: the route measures the distance to the event itself.
export const confirmArrivalSchema = z.object({
  postId: z.string().min(1).max(100),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
});

/** The host starting or ending their event (startOrEndPost). */
export const eventHostSchema = z.object({
  postId: z.string().min(1).max(100),
  action: z.enum(["START", "END"]) satisfies z.ZodType<OperationQuery<"startOrEndPost">["action"]>,
});
