import { NextResponse } from "next/server";
import { defineRoute } from "~/lib/http/defineRoute";
import { peoplePageSchema } from "~/lib/app-api/schemas/events";
import type { EventJoinRequestsResponse } from "~/lib/app-api/types/events";
import { toJoinRequestRow } from "~/features/events/logic/participant-row";
import { eventIdParams } from "~/lib/validation/params";

/**
 * The people who asked to join (iOS `UserJoinRequestsView`). `getJoinRequestParticipants`, not
 * `getWaitRequestParticipants`: iOS's own wrapper is called `getEventParticipantsWaitingList` and
 * returns these requests, which is the naming trap the ROADMAP warns about.
 *
 * Only a host or co-host may read it; the backend refuses anyone else, and the page itself answers
 * not-found rather than telling a stranger the event has requests.
 */
export const GET = defineRoute({
  rateLimit: { key: "events:requests", perMinute: 60 },
  auth: "user",
  params: eventIdParams,
  query: peoplePageSchema,
  async handler({ api, params, query }) {
    const answer = await api.posts.getJoinRequestParticipants(params.eventId, {
      pageNumber: query.page,
      pageSize: query.size,
    });
    return NextResponse.json<EventJoinRequestsResponse>({
      items: answer.data.map(toJoinRequestRow),
      lastPage: answer.lastPage,
    });
  },
  errors: { fallback: "Couldn't load the join requests.", forwardMessage: false },
});
