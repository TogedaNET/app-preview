import { NextResponse } from "next/server";
import { defineRoute } from "~/lib/http/defineRoute";
import { eventIdParams } from "~/lib/validation/params";
import type { PaymentSheetResponse } from "~/lib/app-api/types/events";

// Stripe payment sheet for a flat-price event. POST, though the backend call is a GET: it creates a
// PaymentIntent, and GET never changes anything here.
export const POST = defineRoute({
  rateLimit: { key: "events:payment-sheet", perMinute: 10 },
  auth: "user",
  params: eventIdParams,
  async handler({ api, params }) {
    return NextResponse.json<PaymentSheetResponse>(await api.stripe.getPaymentSheet(params.eventId));
  },
  // Payment errors are written for the buyer.
  errors: { fallback: "Couldn't start the payment. Please try again.", forwardMessage: true },
});
