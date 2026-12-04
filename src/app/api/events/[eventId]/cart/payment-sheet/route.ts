import { NextResponse } from "next/server";
import { defineRoute } from "~/lib/http/defineRoute";
import { eventIdParams } from "~/lib/validation/params";
import { ticketCartSchema } from "~/lib/app-api/schemas/events";
import type { PaymentSheetResponse } from "~/lib/app-api/types/events";

// Stripe payment sheet for a ticket cart. Holds the seats for the checkout window (5 min by
// default); asking again releases the buyer's previous hold first.
export const POST = defineRoute({
  // Each call holds seats, so keep it tight.
  rateLimit: { key: "events:cart:payment-sheet", perMinute: 10 },
  auth: "user",
  params: eventIdParams,
  body: ticketCartSchema,
  async handler({ api, params, body }) {
    return NextResponse.json<PaymentSheetResponse>(await api.stripe.getTicketCartPaymentSheet(params.eventId, body));
  },
  errors: { fallback: "Couldn't start the payment. Please try again.", forwardMessage: true },
});
