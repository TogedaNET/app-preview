import { type NextRequest, NextResponse } from "next/server";
import { userApi } from "~/lib/api";
import { parseParams, routeError } from "~/lib/http/route-helpers";
import type { ClubMembershipResponse, MembershipTier } from "~/lib/app-api/types/clubs";
import { locationCityAndCountry } from "~/lib/format/text";
import { rateLimit } from "~/lib/http/rate-limit";
import { clubIdParamSchema } from "~/lib/validation/params";

// Everything the membership sheet needs, as the viewer (iOS ClubTiersListViewModel.load):
// the club, its tiers, the viewer's subscription and, while one is ongoing, the price change.
export async function GET(req: NextRequest) {
  const limited = rateLimit(req, "club-membership:read", 60);
  if (limited) return limited;

  const auth = await userApi(req);
  if (auth.error) return auth.error;

  const params = parseParams(new URL(req.url).searchParams, clubIdParamSchema);
  if (params.error) return params.error;
  const { clubId } = params.data;

  try {
    const [club, tiersResult, subscriptionResult] = await Promise.all([
      auth.api.clubs.getClubById(clubId),
      auth.api.clubs.getClubTiers(clubId).then(
        (tiers) => ({ ok: true as const, tiers }),
        () => ({ ok: false as const }),
      ),
      // Someone who never subscribed has none, and that isn't an error.
      auth.api.clubs.getMySubscription(clubId).then(
        (subscription) => ({ ok: true as const, subscription }),
        () => ({ ok: false as const }),
      ),
    ]);

    // When the subscription call fails (or answers with no body, as dev does for a non-subscriber),
    // the freshly loaded club's copy is the truth (iOS 630db02).
    const subscription =
      (subscriptionResult.ok ? subscriptionResult.subscription : undefined) ??
      club.currentUserSubscription ??
      null;

    const pendingPriceChange =
      subscription?.priceChangeStatus === "PRICE_CHANGE_ONGOING"
        ? await auth.api.clubs
            .getPendingPriceChange(clubId, subscription.tierId)
            .catch(() => null)
        : null;

    const tiers: MembershipTier[] = tiersResult.ok
      ? [...tiersResult.tiers]
          .sort((a, b) => a.sortOrder - b.sortOrder)
          .map(({ subscriberCount: _count, ...tier }) => tier)
      : [];

    return NextResponse.json<ClubMembershipResponse>({
      club: {
        id: club.id,
        title: club.title,
        askToJoin: club.askToJoin,
        hasTiers: club.hasTiers ?? false,
        currentUserStatus: club.currentUserStatus,
        currentUserRole: club.currentUserRole,
        bannedForCurrentUser: club.bannedForCurrentUser ?? false,
        membersCount: club.membersCount,
        image: club.images[0] ?? null,
        place: locationCityAndCountry(club.location),
      },
      isOwner: club.owner.id === auth.user.username,
      tiers,
      tiersLoadFailed: !tiersResult.ok,
      subscription,
      pendingPriceChange: pendingPriceChange
        ? {
            tierId: pendingPriceChange.tierId,
            tierName: pendingPriceChange.tierName,
            oldPrice: pendingPriceChange.oldPrice,
            newPrice: pendingPriceChange.newPrice,
            currencyCode: pendingPriceChange.currencyCode,
            priceChangeDeadline: pendingPriceChange.priceChangeDeadline,
          }
        : null,
    });
  } catch (err) {
    return routeError(err, "Couldn't load the club", { forwardMessage: false });
  }
}
