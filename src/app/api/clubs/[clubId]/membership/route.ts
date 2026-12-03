import { NextResponse } from "next/server";
import { locationCityAndCountry } from "~/lib/format/text";
import { defineRoute } from "~/lib/http/defineRoute";
import { clubIdParams } from "~/lib/validation/params";
import type { ClubMembershipResponse, MembershipTier } from "~/lib/app-api/types/clubs";

// Everything the membership sheet needs, as the viewer (iOS ClubTiersListViewModel.load):
// the club, its tiers, the viewer's subscription and, while one is ongoing, the price change.
export const GET = defineRoute({
  rateLimit: { key: "clubs:membership", perMinute: 60 },
  auth: "user",
  params: clubIdParams,
  async handler({ api, user, params }) {
    const { clubId } = params;
    const [club, tiersResult, subscriptionResult] = await Promise.all([
      api.clubs.getClubById(clubId),
      api.clubs.getClubTiers(clubId).then(
        (tiers) => ({ ok: true as const, tiers }),
        () => ({ ok: false as const }),
      ),
      // Someone who never subscribed has none, and that isn't an error.
      api.clubs.getMySubscription(clubId).then(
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
        ? await api.clubs.getPendingPriceChange(clubId, subscription.tierId).catch(() => null)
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
      isOwner: club.owner.id === user.username,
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
  },
  errors: { fallback: "Couldn't load the club", forwardMessage: false },
});
