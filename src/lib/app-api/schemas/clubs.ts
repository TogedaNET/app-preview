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

/** iOS's page size for a club's events (`ClubViewModel.clubEventsSize`), which is also its default. */
export const CLUB_EVENTS_PAGE_SIZE = 15;

/** The club events list's paging, as `usePagedList` sends it (ticket 4.4). */
export const clubEventsPageSchema = z.object({
  page: z.coerce.number().int().min(0).max(10_000),
  size: z.coerce.number().int().min(1).max(50),
});
