import { NextResponse } from "next/server";
import { viewerManagesBans } from "~/features/moderation/server/bans";
import type { ErrorResponse, SuccessResponse } from "~/lib/app-api/types/common";
import { defineRoute } from "~/lib/http/defineRoute";
import { eventParticipantParams } from "~/lib/validation/params";

/**
 * Lets someone join this event again (iOS `unbanEventUser`). Host and co-host only, with the same
 * not-found refusal the list uses.
 *
 * The person is a path segment and the host comes from the verified session, so nobody can unban on
 * somebody else's event by naming it in a body.
 */
export const DELETE = defineRoute({
  rateLimit: { key: "events:unban", perMinute: 20 },
  auth: "user",
  params: eventParticipantParams,
  async handler({ api, params }) {
    if (!(await viewerManagesBans(api, "event", params.eventId))) {
      return NextResponse.json<ErrorResponse>({ error: "Not found" }, { status: 404 });
    }
    await api.posts.unbanUser(params.eventId, params.userId);
    return NextResponse.json<SuccessResponse>({ success: true });
  },
  errors: { fallback: "Couldn't unban them. Please try again.", forwardMessage: false },
});
