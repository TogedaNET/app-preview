import { NextResponse } from "next/server";
import { defineRoute } from "~/lib/http/defineRoute";
import { clubTierParams } from "~/lib/validation/params";
import { priceChangeDecisionSchema } from "~/lib/app-api/schemas/clubs";
import type { ErrorResponse, SuccessResponse } from "~/lib/app-api/types/common";

// Accept or decline the new price of the viewer's tier.
export const POST = defineRoute({
  rateLimit: { key: "clubs:price-change", perMinute: 10 },
  auth: "user",
  params: clubTierParams,
  body: priceChangeDecisionSchema,
  async handler({ api, params, body }) {
    const { clubId, tierId } = params;
    const result =
      body.decision === "accept"
        ? await api.clubs.acceptPriceChange(clubId, tierId)
        : await api.clubs.declinePriceChange(clubId, tierId);
    if (!result.success) {
      return NextResponse.json<ErrorResponse>({ error: "Couldn't update the price change" }, { status: 502 });
    }
    return NextResponse.json<SuccessResponse>({ success: true });
  },
  errors: { fallback: "Couldn't update the price change", forwardMessage: false },
});
