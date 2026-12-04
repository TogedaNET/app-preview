import { NextResponse } from "next/server";
import { defineRoute } from "~/lib/http/defineRoute";
import { clubIdParams } from "~/lib/validation/params";
import type { RetryPaymentResponse } from "~/lib/app-api/types/clubs";

// Charges the card on file again for an overdue invoice. success false: there was nothing to retry.
export const POST = defineRoute({
  rateLimit: { key: "clubs:subscription:retry-payment", perMinute: 5 },
  auth: "user",
  params: clubIdParams,
  async handler({ api, params }) {
    const result = await api.clubs.retrySubscriptionPayment(params.clubId);
    return NextResponse.json<RetryPaymentResponse>({ success: result.success });
  },
  errors: { fallback: "Still declined. Try updating your card.", forwardMessage: true },
});
