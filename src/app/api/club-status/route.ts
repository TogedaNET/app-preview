import { type NextRequest, NextResponse } from "next/server";
import { userApi } from "~/lib/api";
import { parseParams, routeError } from "~/lib/http/route-helpers";
import type { ClubStatusResponse } from "~/lib/app-api/types/clubs";
import { rateLimit } from "~/lib/http/rate-limit";
import { clubIdParamSchema } from "~/lib/validation/params";

export async function GET(req: NextRequest) {
  // The membership finish polls this (4 calls a second apart), so the limit leaves room.
  const limited = rateLimit(req, "club-status:read", 60);
  if (limited) return limited;

  const auth = await userApi(req);
  if (auth.error) return auth.error;

  const params = parseParams(new URL(req.url).searchParams, clubIdParamSchema);
  if (params.error) return params.error;

  try {
    const club = await auth.api.clubs.getClubById(params.data.clubId);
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
      isOwner: club.owner.id === auth.user.username,
      membersCount: club.membersCount,
    });
  } catch (err) {
    return routeError(err, "Failed to fetch status", { forwardMessage: false });
  }
}
