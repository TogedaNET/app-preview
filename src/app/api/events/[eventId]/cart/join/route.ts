import { NextResponse } from "next/server";
import { defineRoute } from "~/lib/http/defineRoute";
import { eventIdParams } from "~/lib/validation/params";
import { ticketCartSchema } from "~/lib/app-api/schemas/events";
import type { SuccessResponse } from "~/lib/app-api/types/common";

// Join with a cart that costs nothing (order.free in the quote), e.g. a 100% promo code.
export const POST = defineRoute({
  rateLimit: { key: "events:cart:join", perMinute: 10 },
  auth: "user",
  params: eventIdParams,
  body: ticketCartSchema,
  async handler({ api, params, body }) {
    await api.posts.joinWithTicketCart(params.eventId, body);
    return NextResponse.json<SuccessResponse>({ success: true });
  },
  errors: { fallback: "Couldn't join the event. Please try again.", forwardMessage: true },
});
