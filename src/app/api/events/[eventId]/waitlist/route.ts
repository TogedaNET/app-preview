import { NextResponse } from "next/server";
import { defineRoute } from "~/lib/http/defineRoute";
import { peoplePageSchema } from "~/lib/app-api/schemas/events";
import type { EventWaitlistResponse } from "~/lib/app-api/types/events";
import { toPersonRow } from "~/features/events/logic/participant-row";
import { eventIdParams } from "~/lib/validation/params";

/**
 * The people queued for a full open event (iOS `UserWaitingListView`): read-only, because the
 * backend moves them in by itself as room appears.
 */
export const GET = defineRoute({
  rateLimit: { key: "events:waitlist", perMinute: 60 },
  auth: "user",
  params: eventIdParams,
  query: peoplePageSchema,
  async handler({ api, params, query }) {
    const answer = await api.posts.getWaitRequestParticipants(params.eventId, {
      pageNumber: query.page,
      pageSize: query.size,
    });
    return NextResponse.json<EventWaitlistResponse>({
      items: answer.data.map(toPersonRow),
      lastPage: answer.lastPage,
    });
  },
  errors: { fallback: "Couldn't load the waiting list.", forwardMessage: false },
});
