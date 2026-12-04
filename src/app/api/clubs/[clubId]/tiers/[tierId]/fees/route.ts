import { NextResponse } from "next/server";
import { defineRoute } from "~/lib/http/defineRoute";
import { clubTierParams } from "~/lib/validation/params";
import type { ClubTierFeesResponse } from "~/lib/app-api/types/clubs";

// The server-computed tier checkout prices for the viewer (credit included). The browser only shows them.
export const GET = defineRoute({
  rateLimit: { key: "clubs:tier-fees", perMinute: 30 },
  auth: "user",
  params: clubTierParams,
  async handler({ api, params }) {
    const fees = await api.clubs.getClubTierFees(params.clubId, params.tierId);
    return NextResponse.json<ClubTierFeesResponse>({
      tierPrice: fees.tierPrice,
      overallCredit: fees.overallCredit,
      remainingCredit: fees.remainingCredit,
      totalPrice: fees.totalPrice,
    });
  },
  errors: { fallback: "Couldn't load the price", forwardMessage: false },
});
