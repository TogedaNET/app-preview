import { NextResponse } from "next/server";
import { defineRoute } from "~/lib/http/defineRoute";
import { eventIdParams } from "~/lib/validation/params";
import type { ErrorResponse, SuccessResponse } from "~/lib/app-api/types/common";
import { viewerOwnsEvent } from "~/features/events/server/host-gate";

// The owner deleting their event. This route checks they own it before asking; the backend also
// refuses paid events that have participants.
export const DELETE = defineRoute({
  rateLimit: { key: "events:delete", perMinute: 10 },
  auth: "user",
  params: eventIdParams,
  async handler({ api, params, user }) {
    // The backend is expected to refuse a non-owner too, but that is unconfirmed (QA-FINDINGS
    // 21.1), and this call cannot be taken back. 404, not 403: a stranger guessing ids learns
    // nothing about which events exist.
    if (!(await viewerOwnsEvent(api, params.eventId, user.username))) {
      return NextResponse.json<ErrorResponse>({ error: "Not found" }, { status: 404 });
    }
    await api.posts.deletePost(params.eventId);
    return NextResponse.json<SuccessResponse>({ success: true });
  },
  errors: { fallback: "Couldn't delete the event", forwardMessage: true },
});
