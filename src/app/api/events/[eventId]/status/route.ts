import { NextResponse } from "next/server";
import { getEventStatus } from "~/features/event-join/server/getEventStatus";
import { defineRoute } from "~/lib/http/defineRoute";
import { eventIdParams } from "~/lib/validation/params";
import type { EventStatusResponse } from "~/lib/app-api/types/events";

// The event as the viewer sees it. The join sheet reloads it after every action and on focus.
export const GET = defineRoute({
  rateLimit: { key: "events:status", perMinute: 60 },
  auth: "user",
  params: eventIdParams,
  async handler({ api, user, params }) {
    return NextResponse.json<EventStatusResponse>(await getEventStatus(api, user.username, params.eventId));
  },
  errors: { fallback: "Failed to fetch status", forwardMessage: false },
});
