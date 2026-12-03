import { NextResponse } from "next/server";
import { defineRoute } from "~/lib/http/defineRoute";
import { clubIdParams } from "~/lib/validation/params";
import type { ClubStatusResponse } from "~/lib/app-api/types/clubs";

// The viewer's standing in a club. The membership finish polls this (4 calls a second apart), so the limit leaves room.
export const GET = defineRoute({
  rateLimit: { key: "clubs:status", perMinute: 60 },
  auth: "user",
  params: clubIdParams,
  async handler({ api, user, params }) {
    const club = await api.clubs.getClubById(params.clubId);
    return NextResponse.json<ClubStatusResponse>({
      // The spec requires currentUserStatus, but this route has always defaulted it.
      currentUserStatus: club.currentUserStatus ?? "NONE",
      currentUserRole: club.currentUserRole ?? "NORMAL",
      hasTiers: club.hasTiers ?? false,
      askToJoin: club.askToJoin,
      bannedForCurrentUser: club.bannedForCurrentUser ?? false,
      subscriptionTierId: club.currentUserSubscription?.tierId ?? null,
      subscriptionTierName: club.currentUserSubscription?.tierName ?? null,
      subscriptionStatus: club.currentUserSubscription?.status ?? null,
      isOwner: club.owner.id === user.username,
      membersCount: club.membersCount,
    });
  },
  errors: { fallback: "Failed to fetch status", forwardMessage: false },
});
