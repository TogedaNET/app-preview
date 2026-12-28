// The viewer's standing in a club, read off the club itself. Pure, because two server loaders need
// it: `/api/clubs/[clubId]/status` (server/getClubStatus.ts) and the club page's own single read
// (features/clubs/server/getClubPage.ts), which must answer the same shape.
import type { Club } from "~/lib/api/types";
import type { ClubStatusResponse } from "~/lib/app-api/types/clubs";

/** `username` is the viewer's own id, from the verified token. */
export function toClubStatus(club: Club, username: string): ClubStatusResponse {
  return {
    // The spec requires currentUserStatus, but this read has always defaulted it.
    currentUserStatus: club.currentUserStatus ?? "NONE",
    currentUserRole: club.currentUserRole ?? "NORMAL",
    hasTiers: club.hasTiers ?? false,
    askToJoin: club.askToJoin,
    bannedForCurrentUser: club.bannedForCurrentUser ?? false,
    subscriptionTierId: club.currentUserSubscription?.tierId ?? null,
    subscriptionTierName: club.currentUserSubscription?.tierName ?? null,
    subscriptionStatus: club.currentUserSubscription?.status ?? null,
    isOwner: club.owner.id === username,
    membersCount: club.membersCount,
  };
}
