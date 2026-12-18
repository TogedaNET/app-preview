import { NextResponse } from "next/server";
import { hideEventSchema } from "~/lib/app-api/schemas/events";
import type { HideEventResponse } from "~/lib/app-api/types/events";
import { defineRoute } from "~/lib/http/defineRoute";
import { eventIdParams } from "~/lib/validation/params";

/**
 * Hiding an event from your own feed, and the Undo straight after (ticket 2.5, iOS
 * `EventView.swift:621-631, 294-301`). The backend decides what hiding means and for whom; nothing
 * here depends on the viewer's status, which only decides whether the menu offers the row.
 *
 * The fallback is the hide wording; the browser knows which direction it sent and words the undo
 * failure itself.
 */
export const POST = defineRoute({
  rateLimit: { key: "events:hide", perMinute: 10 },
  auth: "user",
  params: eventIdParams,
  body: hideEventSchema,
  async handler({ api, params, body }) {
    const result = await api.posts.hideOrRevealPost(params.eventId, body.hide);
    // Forwarded, not assumed: iOS raises the hidden cover only when the backend says true.
    return NextResponse.json<HideEventResponse>({ success: result.success });
  },
  errors: { fallback: "Couldn't hide this event. Please try again.", forwardMessage: false },
});
