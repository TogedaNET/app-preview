import { NextResponse } from "next/server";
import { defineRoute } from "~/lib/http/defineRoute";
import { eventIdParams } from "~/lib/validation/params";
import { ticketCartSchema } from "~/lib/app-api/schemas/events";
import type { TicketCartFeesResponse } from "~/lib/app-api/types/events";

// Quote for a cart of ticket types (read-only; holds nothing). A bad promo code comes back as a 400 with the reason.
export const POST = defineRoute({
  // Re-priced on every quantity or promo change, so the limit leaves room.
  rateLimit: { key: "events:cart:fees", perMinute: 30 },
  auth: "user",
  params: eventIdParams,
  body: ticketCartSchema,
  async handler({ api, params, body }) {
    return NextResponse.json<TicketCartFeesResponse>(await api.posts.getEventTicketCartFees(params.eventId, body));
  },
  // The backend's message is meant for the buyer (bad promo code, sold out, over capacity).
  errors: { fallback: "Couldn't price your order. Please try again.", forwardMessage: true },
});
