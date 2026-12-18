import { NextResponse } from "next/server";
import { defineRoute } from "~/lib/http/defineRoute";
import { removeQuerySchema } from "~/lib/app-api/schemas/events";
import type { SuccessResponse } from "~/lib/app-api/types/common";
import { eventParticipantParams } from "~/lib/validation/params";

/**
 * Removing someone from a **free** event, with or without a ban
 * (`UsersListView.swift:486-501, 748`). A paid event refunds instead, through `/refund`.
 *
 * `ban` is required rather than defaulted: the backend's own default is `true`, and a dropped query
 * value must not quietly ban somebody the host chose to let back in.
 */
export const DELETE = defineRoute({
  rateLimit: { key: "events:participant-remove", perMinute: 15 },
  auth: "user",
  params: eventParticipantParams,
  query: removeQuerySchema,
  async handler({ api, params, query }) {
    await api.posts.removeParticipant(params.eventId, params.userId, { ban: query.ban });
    return NextResponse.json<SuccessResponse>({ success: true });
  },
  errors: { fallback: "Couldn't remove them.", forwardMessage: true },
});
