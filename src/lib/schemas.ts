import { z } from "zod";
import type { OperationQuery, Schemas, SubscriptionTiming } from "~/lib/api/types";

// ── Auth ────────────────────────────────────────────────────────────────────────

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
});

export const verifySchema = z.object({
  email: z.string().email(),
  password: z.string().min(1).optional(),
  code: z.string().length(6),
});

export const resendSchema = z.object({
  email: z.string().email(),
});

export const googleAuthSchema = z.object({
  code: z.string().min(1, "Missing authorization code"),
});

export const refreshSchema = z.object({
  username: z.string().min(1),
});

// Its output is the addBasicInfo body, so it must satisfy the spec's UserDto.
export const profileSchema = z.object({
  firstName: z.string().min(1),
  lastName: z.string().min(1),
  gender: z.enum(["MALE", "FEMALE"]),
  // The spec says date-time, but AuthModal sends YYYY-MM-DD and the backend accepts it.
  birthDate: z.string().min(1),
  visibleGender: z.boolean(),
  occupation: z.string(),
  phoneNumber: z.string(),
  profilePhotos: z.array(z.string()),
  subToEmail: z.boolean(),
  // The spec types this as a string: leave it out when empty rather than sending null.
  referralCodeUsed: z
    .string()
    .optional()
    .transform((code) => (code === "" ? undefined : code)),
  location: z.object({
    name: z.string(),
    address: z.string(),
    city: z.string(),
    state: z.string(),
    country: z.string(),
    latitude: z.number(),
    longitude: z.number(),
  }),
  interests: z.array(
    z.object({
      name: z.string(),
      icon: z.string(),
      category: z.string(),
    }),
  ),
}) satisfies z.ZodType<Schemas["UserDto"], z.ZodTypeDef, unknown>;

// ── Actions ─────────────────────────────────────────────────────────────────────

export const joinSchema = z.object({
  type: z.enum(["event", "club"]),
  id: z.string().min(1).max(100),
});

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

export const leaveSchema = z.object({
  type: z.enum(["event", "club"]),
  id: z.string().min(1),
});

export const cancelJoinSchema = z.object({
  type: z.enum(["event", "club"]).optional(),
  id: z.string().min(1),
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

// ── Query params ────────────────────────────────────────────────────────────────

export const postIdParamSchema = z.object({
  postId: z.string().min(1).max(100),
});

export const clubIdParamSchema = z.object({
  clubId: z.string().min(1).max(100),
});

export const clubTierParamSchema = z.object({
  clubId: z.string().min(1).max(100),
  tierId: z.string().min(1).max(100),
});

// ── Club membership tiers ───────────────────────────────────────────────────────

export const subscribeTierSchema = z.object({
  clubId: z.string().min(1).max(100),
  tierId: z.string().min(1).max(100),
  timing: z.enum(["IMMEDIATE", "NEXT_PERIOD"]) satisfies z.ZodType<SubscriptionTiming>,
});

export const clubSubscriptionSchema = z.object({
  clubId: z.string().min(1).max(100),
});

export const priceChangeDecisionSchema = z.object({
  clubId: z.string().min(1).max(100),
  tierId: z.string().min(1).max(100),
  decision: z.enum(["accept", "decline"]),
});
