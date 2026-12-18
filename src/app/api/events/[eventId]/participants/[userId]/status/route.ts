import { NextResponse } from "next/server";
import { defineRoute } from "~/lib/http/defineRoute";
import { arrivalStatusSchema } from "~/lib/app-api/schemas/events";
import type { SuccessResponse } from "~/lib/app-api/types/common";
import { eventParticipantParams } from "~/lib/validation/params";

/**
 * A host or co-host marking one participant Arrived, Not Shown or back to NONE
 * (`EventViewModel.swift:55-64`). The backend checks that the caller runs this event, and also
 * moves the buyer's own seat in their ticket counts, which the browser mirrors with `moveBuyer`.
 */
export const POST = defineRoute({
  rateLimit: { key: "events:participant-status", perMinute: 30 },
  auth: "user",
  params: eventParticipantParams,
  body: arrivalStatusSchema,
  async handler({ api, params, body }) {
    await api.posts.updateParticipantLocationStatus(params.eventId, params.userId, {
      locationStatus: body.status,
    });
    return NextResponse.json<SuccessResponse>({ success: true });
  },
  errors: { fallback: "Couldn't change their status.", forwardMessage: true },
});
