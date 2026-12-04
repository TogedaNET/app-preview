import { NextResponse } from "next/server";
import { defineRoute } from "~/lib/http/defineRoute";
import { eventIdParams } from "~/lib/validation/params";
import type { SuccessResponse } from "~/lib/app-api/types/common";

export const POST = defineRoute({
  rateLimit: { key: "events:leave", perMinute: 10 },
  auth: "user",
  params: eventIdParams,
  async handler({ api, params }) {
    await api.posts.leavePost(params.eventId);
    return NextResponse.json<SuccessResponse>({ success: true });
  },
  errors: { fallback: "Failed to leave", forwardMessage: true },
});
