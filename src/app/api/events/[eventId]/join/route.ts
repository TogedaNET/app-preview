import { NextResponse } from "next/server";
import { defineRoute } from "~/lib/http/defineRoute";
import { eventIdParams } from "~/lib/validation/params";
import type { SuccessResponse } from "~/lib/app-api/types/common";

export const POST = defineRoute({
  rateLimit: { key: "events:join", perMinute: 10 },
  auth: "user",
  params: eventIdParams,
  async handler({ api, params }) {
    await api.posts.tryToJoinPost(params.eventId);
    return NextResponse.json<SuccessResponse>({ success: true });
  },
  // iOS's own words when the backend gives no reason. Already joined or requested (409) counts as done.
  errors: { fallback: "Couldn't join the event. Please try again.", forwardMessage: true, conflictIsSuccess: true },
});
