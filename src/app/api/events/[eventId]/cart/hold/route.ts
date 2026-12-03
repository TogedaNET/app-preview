import { NextResponse } from "next/server";
import { defineRoute } from "~/lib/http/defineRoute";
import { eventIdParams } from "~/lib/validation/params";
import { releaseHoldQuerySchema } from "~/lib/app-api/schemas/events";
import type { ReleaseHoldResponse } from "~/lib/app-api/types/events";

// Give back the seats of a ticket checkout the buyer walked away from (sheet closed without paying).
// Idempotent; a payment already submitted is never cancelled (backend answers KEPT).
export const DELETE = defineRoute({
  rateLimit: { key: "events:cart:hold", perMinute: 20 },
  auth: "user",
  params: eventIdParams,
  query: releaseHoldQuerySchema,
  async handler({ api, params, query }) {
    const { paymentIntentId } = query;
    const result = await api.stripe.releaseCheckoutHold(params.eventId, paymentIntentId ? { paymentIntentId } : undefined);
    return NextResponse.json<ReleaseHoldResponse>(result);
  },
  // The browser ignores the answer: the release goes out as the sheet closes.
  errors: { fallback: "Couldn't release the held tickets", forwardMessage: false },
});
