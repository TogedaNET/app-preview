import { NextResponse } from "next/server";
import { defineRoute } from "~/lib/http/defineRoute";
import { saveEventSchema } from "~/lib/app-api/schemas/feed";
import type { SuccessResponse } from "~/lib/app-api/types/common";
import { eventIdParams } from "~/lib/validation/params";

/**
 * Saves or unsaves an event for the signed-in person (the feed card's bookmark, iOS
 * `PostsViewModel.saveEvent`). The event is in the path and the direction in the body; who is
 * saving comes from the session, so nobody can save on somebody else's behalf.
 *
 * Already saved, or already unsaved, is the state the person asked for: a 409 answers success.
 */
export const POST = defineRoute({
  rateLimit: { key: "events:save", perMinute: 30 },
  auth: "user",
  params: eventIdParams,
  body: saveEventSchema,
  async handler({ api, params, body }) {
    await api.posts.saveOrUnsavePost(params.eventId, { isSave: body.save });
    return NextResponse.json<SuccessResponse>({ success: true });
  },
  errors: { fallback: "Couldn't save this event", forwardMessage: false, conflictIsSuccess: true },
});
