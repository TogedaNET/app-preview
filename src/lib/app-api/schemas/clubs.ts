// What the club membership routes accept.
import { z } from "zod";
import type { SubscriptionTiming } from "~/lib/api/types";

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
