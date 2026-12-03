import { NextResponse } from "next/server";
import { defineRoute } from "~/lib/http/defineRoute";
import { eventIdParams } from "~/lib/validation/params";
import type { SuccessResponse } from "~/lib/app-api/types/common";

// The host deleting their event. The backend checks the caller owns it, and refuses paid events with participants.
export const DELETE = defineRoute({
  rateLimit: { key: "events:delete", perMinute: 10 },
  auth: "user",
  params: eventIdParams,
  async handler({ api, params }) {
    await api.posts.deletePost(params.eventId);
    return NextResponse.json<SuccessResponse>({ success: true });
  },
  errors: { fallback: "Couldn't delete the event", forwardMessage: true },
});
