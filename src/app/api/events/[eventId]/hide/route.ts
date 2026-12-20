import { NextResponse } from "next/server";
import { defineRoute } from "~/lib/http/defineRoute";
import { eventIdParams } from "~/lib/validation/params";
import { hideEventSchema } from "~/lib/app-api/schemas/events";
import type { HideEventResponse } from "~/lib/app-api/types/events";

// Hiding an event keeps it out of this person's feed, and revealing it puts it back (iOS's Hide menu
// row and the Undo on the hidden page). Whose feed is decided by the session, never by the body.
//
// The backend's own flag is forwarded, not assumed: `SuccessDto` lets a 200 answer carry
// `success: false`, and iOS raises the hidden cover only when it is true.
export const POST = defineRoute({
  rateLimit: { key: "events:hide", perMinute: 20 },
  auth: "user",
  params: eventIdParams,
  body: hideEventSchema,
  async handler({ api, params, body }) {
    const result = await api.posts.hideOrRevealPost(params.eventId, body.hide);
    return NextResponse.json<HideEventResponse>({ success: result.success });
  },
  errors: { fallback: "Couldn't hide the event", forwardMessage: false },
});
