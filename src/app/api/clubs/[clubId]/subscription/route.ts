import { NextResponse } from "next/server";
import { defineRoute } from "~/lib/http/defineRoute";
import { clubIdParams } from "~/lib/validation/params";
import { subscribeTierSchema } from "~/lib/app-api/schemas/clubs";
import type { SubscribeTierResponse } from "~/lib/app-api/types/clubs";

// Join, switch or resume a club tier. The backend prices it; a paid change answers with the PaymentSheet.
export const POST = defineRoute({
  rateLimit: { key: "clubs:subscription", perMinute: 10 },
  auth: "user",
  params: clubIdParams,
  body: subscribeTierSchema,
  async handler({ api, params, body }) {
    const checkout = await api.clubs.subscribeMemberToTier(params.clubId, body.tierId, { timing: body.timing });
    return NextResponse.json<SubscribeTierResponse>({
      paymentSheet: checkout.paymentSheet,
      scheduledForNextPeriod: checkout.scheduledForNextPeriod,
    });
  },
  // Payment errors (a declined card) are written for the buyer, as iOS shows them.
  errors: { fallback: "Couldn't complete your request. Please try again.", forwardMessage: true },
});
