import { NextResponse } from "next/server";
import { ARRIVAL_RADIUS_METERS, haversineMeters } from "~/features/event-join/logic/arrival";
import { defineRoute } from "~/lib/http/defineRoute";
import { eventIdParams } from "~/lib/validation/params";
import { confirmArrivalSchema } from "~/lib/app-api/schemas/events";
import type { ErrorResponse } from "~/lib/app-api/types/common";
import type { ConfirmArrivalResponse } from "~/lib/app-api/types/events";

const FAILED = "Couldn't confirm your arrival. Please try again.";

// Check-in at the venue (iOS ArrivalCheck). The distance from the browser's position is measured here
// against the event's own location, so the browser never needs the exact venue coordinates.
export const POST = defineRoute({
  // Counted per person, so everyone at a venue sharing one IP has their own budget.
  rateLimit: { key: "events:arrival", perMinute: 10 },
  auth: "user",
  params: eventIdParams,
  body: confirmArrivalSchema,
  async handler({ api, params, body }) {
    const post = await api.posts.getPostById(params.eventId);
    // Only a participant of a check-in event learns how far away the venue is.
    if (post.currentUserStatus !== "PARTICIPATING" || !post.needsLocationalConfirmation) {
      return NextResponse.json<ErrorResponse>({ error: FAILED }, { status: 403 });
    }
    const meters = Math.round(haversineMeters(body.latitude, body.longitude, post.location.latitude, post.location.longitude));
    if (meters > ARRIVAL_RADIUS_METERS) {
      return NextResponse.json<ConfirmArrivalResponse>({ success: false, result: "tooFar", meters });
    }
    await api.posts.sendUserArrival(params.eventId);
    return NextResponse.json<ConfirmArrivalResponse>({ success: true, result: "confirmed" });
  },
  errors: { fallback: FAILED, forwardMessage: false },
});
