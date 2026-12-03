import { NextResponse } from "next/server";
import { defineRoute } from "~/lib/http/defineRoute";
import { eventIdParams } from "~/lib/validation/params";
import type { SuccessResponse } from "~/lib/app-api/types/common";

// Withdraws the viewer's request to join.
export const POST = defineRoute({
  rateLimit: { key: "events:cancel-join", perMinute: 10 },
  auth: "user",
  params: eventIdParams,
  async handler({ api, params }) {
    await api.posts.cancelJoinRequestForPost(params.eventId);
    return NextResponse.json<SuccessResponse>({ success: true });
  },
  errors: { fallback: "Failed to cancel request", forwardMessage: true },
});
