// What the club membership routes accept in their body. The club (and tier) are path segments,
// checked by clubIdParams and clubTierParams (~/lib/validation/params).
import { z } from "zod";
import type { OperationQuery, SubscriptionTiming } from "~/lib/api/types";
import { id } from "~/lib/validation/params";

export const subscribeTierSchema = z.object({
  tierId: id,
  timing: z.enum(["IMMEDIATE", "NEXT_PERIOD"]) satisfies z.ZodType<SubscriptionTiming>,
});

export const priceChangeDecisionSchema = z.object({
  decision: z.enum(["accept", "decline"]),
});

// ── Club people (ticket 4.2) ──────────────────────────────────────────────────

/** iOS's page size for every club people list (`ClubViewModel.swift:24, 30, 36, 108, 209`). */
export const CLUB_PEOPLE_PAGE_SIZE = 30;

const clubPeoplePaging = {
  page: z.coerce.number().int().min(0).max(10_000),
  size: z.coerce.number().int().min(1).max(50),
};

export const clubPeoplePageSchema = z.object(clubPeoplePaging);

/**
 * The members list. `tab` picks All, Mutual or No-Tier; a non-empty `q` searches instead, which is
 * how iOS's search overlays the tabs (`ClubMembersListView.swift:230-253`).
 */
export const clubMembersQuerySchema = z.object({
  ...clubPeoplePaging,
  tab: z.enum(["all", "mutual", "no-tier"]).default("all"),
  q: z
    .string()
    .trim()
    .max(100)
    .optional()
    .transform((text) => (text === "" ? undefined : text)),
});

/** Accept or deny one join request (`joinRequest`'s own `action` query). */
export const clubRequestDecisionSchema = z.object({
  action: z.enum(["ACCEPT", "DENY"]) satisfies z.ZodType<OperationQuery<"joinRequest">["action"]>,
});

/** Remove a member, banning them unless the dialog's "Remove Only" was chosen. */
export const removeMemberQuerySchema = z.object({
  ban: z.enum(["true", "false"]).transform((value) => value === "true"),
});

/** Which tier the owner is assigning. The member is the path segment, never a body field. */
export const assignTierSchema = z.object({ tierId: id });

/** iOS's page size for a club's events (`ClubViewModel.clubEventsSize`), which is also its default. */
export const CLUB_EVENTS_PAGE_SIZE = 15;

/** The club events list's paging, as `usePagedList` sends it (ticket 4.4). */
export const clubEventsPageSchema = z.object({
  page: z.coerce.number().int().min(0).max(10_000),
  size: z.coerce.number().int().min(1).max(50),
});
