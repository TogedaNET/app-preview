// The tiers a public page may show. Pure: safe in the browser and tests.
import type { ClubTier } from "~/lib/api/types";
import type { MembershipTier } from "~/lib/app-api/types/clubs";

/** Public tiers in the club's order, without the subscriber count. */
export function publicTiers(tiers: ClubTier[]): MembershipTier[] {
  return [...tiers]
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map(({ subscriberCount: _count, ...tier }) => tier);
}
