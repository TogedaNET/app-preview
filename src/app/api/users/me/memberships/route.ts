import { NextResponse } from "next/server";
import { defineRoute } from "~/lib/http/defineRoute";
import { pageSchema } from "~/lib/app-api/schemas/users";
import type { MembershipsResponse } from "~/lib/app-api/types/users";

/**
 * The signed-in person's club subscriptions, 30 at a time (iOS `MyMembershipsViewModel.size`).
 *
 * **It takes no user id.** `GET /clubs/my-subscriptions` reads the subject from the token, so this
 * answer can never be pointed at somebody else's memberships.
 *
 * Cut down to the ten fields the row draws. `ClubSubscriptionDto` also carries `tierId`,
 * `creditBalance`, `creditCurrency` and `priceChangeStatus`; the row shows none of them, and a
 * credit balance is money, so they stay here.
 */
export const GET = defineRoute({
  rateLimit: { key: "users:me:memberships", perMinute: 60 },
  auth: "user",
  query: pageSchema,
  async handler({ api, query }) {
    const answer = await api.clubs.getMySubscriptions({ pageNumber: query.page, pageSize: query.size });
    return NextResponse.json<MembershipsResponse>({
      items: answer.data.map(({ clubId, clubTitle, clubImages, subscription }) => ({
        id: subscription.id,
        clubId,
        clubTitle,
        clubImage: clubImages[0],
        tierName: subscription.tierName,
        status: subscription.status,
        cancelAtPeriodEnd: subscription.cancelAtPeriodEnd,
        currentPeriodEnd: subscription.currentPeriodEnd,
        pendingTierId: subscription.pendingTierId,
        pendingTierStartDate: subscription.pendingTierStartDate,
      })),
      lastPage: answer.lastPage,
    });
  },
  errors: { fallback: "Couldn't load your memberships.", forwardMessage: false },
});
