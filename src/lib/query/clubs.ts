// The club reads, as query options: a key from ./keys and the /api call that fills it. Here rather
// than in a feature because shared components read them too (LocationMap).
import { queryOptions } from "@tanstack/react-query";
import { clubsApi } from "~/lib/app-api/clubs";
import { unwrap } from "~/lib/app-api/errors";
import { FLOW_READ } from "./client";
import { clubKeys } from "./keys";

/** The viewer's standing in the club. Read again after the viewer's own actions, not on focus (as before 0.5). */
export const clubStatusQuery = (clubId: string) =>
  queryOptions({
    queryKey: clubKeys.status(clubId),
    queryFn: async ({ signal }) => unwrap(await clubsApi.getClubStatus(clubId, signal)),
    ...FLOW_READ,
  });

/** Everything the membership sheet shows, as the viewer. The sheet decides when to read it. */
export const clubMembershipQuery = (clubId: string) =>
  queryOptions({
    queryKey: clubKeys.membership(clubId),
    queryFn: async ({ signal }) => unwrap(await clubsApi.getClubMembership(clubId, signal)),
    ...FLOW_READ,
  });

/**
 * A tier's price breakdown for this viewer. Read fresh each time a checkout shows it, and dropped as
 * soon as none does: the credit in it changes with the viewer's subscription.
 */
export const tierFeesQuery = (clubId: string, tierId: string) =>
  queryOptions({
    queryKey: clubKeys.tierFees(clubId, tierId),
    queryFn: async ({ signal }) => unwrap(await clubsApi.getClubTierFees(clubId, tierId, signal)),
    staleTime: 0,
    gcTime: 0,
    ...FLOW_READ,
  });
