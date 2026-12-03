import { NextResponse } from "next/server";
import { defineRoute } from "~/lib/http/defineRoute";
import { eventIdParams } from "~/lib/validation/params";
import type { EventTicketsResponse } from "~/lib/app-api/types/events";

// Ticket types of an event, priced for the signed-in user (club-tier discount in `discountedPrice`).
export const GET = defineRoute({
  rateLimit: { key: "events:tickets", perMinute: 60 },
  auth: "user",
  params: eventIdParams,
  async handler({ api, params }) {
    return NextResponse.json<EventTicketsResponse>(await api.posts.getEventTickets(params.eventId));
  },
  // The join sheet shows a 400, 403 or 404 reason as it is (R13, R44).
  errors: { fallback: "Couldn't load tickets", forwardMessage: true },
});
