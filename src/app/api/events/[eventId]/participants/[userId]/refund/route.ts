import { NextResponse } from "next/server";
import { defineRoute } from "~/lib/http/defineRoute";
import { refundSchema } from "~/lib/app-api/schemas/events";
import type { SuccessResponse } from "~/lib/app-api/types/common";
import { eventParticipantParams } from "~/lib/validation/params";

/**
 * Kick & Refund on a paid event, with or without a ban (`UsersListView.swift:467-485, 746`). The
 * platform fee is not part of the refund, which the dialog says. The host alone may; the backend
 * decides, and prices the refund itself.
 */
export const POST = defineRoute({
  rateLimit: { key: "events:participant-refund", perMinute: 10 },
  auth: "user",
  params: eventParticipantParams,
  body: refundSchema,
  async handler({ api, params, body }) {
    await api.stripe.refundParticipant(params.eventId, params.userId, { ban: body.ban });
    return NextResponse.json<SuccessResponse>({ success: true });
  },
  errors: { fallback: "Couldn't refund them.", forwardMessage: true },
});
