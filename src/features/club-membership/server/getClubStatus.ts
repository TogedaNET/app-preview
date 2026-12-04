import "server-only";
import type { TogedaApi } from "~/lib/api";
import type { ClubStatusResponse } from "~/lib/app-api/types/clubs";

/**
 * The viewer's standing in a club: what `/api/clubs/[clubId]/status` answers, and what the club page
 * prefetches for a signed-in visitor. `api` acts as that viewer; `username` is theirs.
 */
export async function getClubStatus(api: TogedaApi, username: string, clubId: string): Promise<ClubStatusResponse> {
  const club = await api.clubs.getClubById(clubId);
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
