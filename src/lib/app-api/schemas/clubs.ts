// What the club membership routes accept in their body. The club (and tier) are path segments,
// checked by clubIdParams and clubTierParams (~/lib/validation/params).
import { z } from "zod";
import type { SubscriptionTiming } from "~/lib/api/types";
import { id } from "~/lib/validation/params";

export const subscribeTierSchema = z.object({
  tierId: id,
  timing: z.enum(["IMMEDIATE", "NEXT_PERIOD"]) satisfies z.ZodType<SubscriptionTiming>,
});

export const priceChangeDecisionSchema = z.object({
  decision: z.enum(["accept", "decline"]),
});
