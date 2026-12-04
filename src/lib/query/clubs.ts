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

/**
 * Everything the membership sheet shows, as the viewer. The sheet decides when to read it.
 *
 * No abort signal: the sheet watches this entry with a disabled reader, and a read that takes the
 * signal is cancelled whenever its last reader leaves. React's development mode mounts a new sheet
 * twice, so the opening read was cancelled and the sheet waited for an answer forever.
 */
export const clubMembershipQuery = (clubId: string) =>
  queryOptions({
    queryKey: clubKeys.membership(clubId),
    queryFn: async () => unwrap(await clubsApi.getClubMembership(clubId)),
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
