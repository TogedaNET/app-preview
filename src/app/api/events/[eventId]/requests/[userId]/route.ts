import { NextResponse } from "next/server";
import { defineRoute } from "~/lib/http/defineRoute";
import { joinRequestDecisionSchema } from "~/lib/app-api/schemas/events";
import type { SuccessResponse } from "~/lib/app-api/types/common";
import { eventParticipantParams } from "~/lib/validation/params";

/** Confirm or Delete one join request (`UserJoinRequestsView.swift:45-67`). */
export const POST = defineRoute({
  rateLimit: { key: "events:request-decision", perMinute: 30 },
  auth: "user",
  params: eventParticipantParams,
  body: joinRequestDecisionSchema,
  async handler({ api, params, body }) {
    await api.posts.acceptJoinRequest(params.eventId, params.userId, { action: body.action });
    return NextResponse.json<SuccessResponse>({ success: true });
  },
  errors: { fallback: "Couldn't answer that request.", forwardMessage: true },
});
