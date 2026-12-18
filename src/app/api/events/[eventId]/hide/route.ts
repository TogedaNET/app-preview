import { NextResponse } from "next/server";
import { defineRoute } from "~/lib/http/defineRoute";
import { eventIdParams } from "~/lib/validation/params";
import { hideEventSchema } from "~/lib/app-api/schemas/events";
import type { SuccessResponse } from "~/lib/app-api/types/common";

// Hiding an event keeps it out of this person's feed, and revealing it puts it back (iOS's Hide menu
// row and the Undo on the hidden page). Whose feed is decided by the session, never by the body.
export const POST = defineRoute({
  rateLimit: { key: "events:hide", perMinute: 20 },
  auth: "user",
  params: eventIdParams,
  body: hideEventSchema,
  async handler({ api, params, body }) {
    await api.posts.hideOrRevealPost(params.eventId, body.hide);
    return NextResponse.json<SuccessResponse>({ success: true });
  },
  errors: { fallback: "Couldn't hide the event", forwardMessage: false },
});
