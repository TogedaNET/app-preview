import { NextResponse } from "next/server";
import { defineRoute } from "~/lib/http/defineRoute";
import { eventIdParams } from "~/lib/validation/params";
import type { PostFeesResponse } from "~/lib/app-api/types/events";

// The price breakdown of a flat-price event, for the viewer.
export const GET = defineRoute({
  rateLimit: { key: "events:fees", perMinute: 30 },
  auth: "user",
  params: eventIdParams,
  async handler({ api, params }) {
    return NextResponse.json<PostFeesResponse>(await api.posts.getPostFees(params.eventId));
  },
  errors: { fallback: "Failed to fetch fees", forwardMessage: false },
});
