import { NextResponse } from "next/server";
import { defineRoute } from "~/lib/http/defineRoute";
import { participantsQuerySchema } from "~/lib/app-api/schemas/events";
import type { EventParticipantsResponse } from "~/lib/app-api/types/events";
import { toParticipantRow } from "~/features/events/logic/participant-row";
import { readPeopleContext } from "~/features/events/server/people";
import { eventIdParams } from "~/lib/validation/params";

/**
 * The people going to one event (iOS `UsersListView`). One route for three operations, because all
 * three answer `ExtendedMiniUser` and one person on one screen is one rate-limit budget:
 * - `q` set → `searchPostParticipants`, which is how iOS's search overlays both tabs;
 * - `tab=mutual` → `getMutualFriendsInPost`;
 * - otherwise → `getPostParticipants`.
 *
 * The event is read first because the ticket-visibility rule needs the viewer's role, which lives on
 * the event and not on the list. Deciding it in the browser would mean sending every participant's
 * purchases to everyone on the list (web-rules rule 6).
 */
export const GET = defineRoute({
  rateLimit: { key: "events:participants", perMinute: 60 },
  auth: "user",
  params: eventIdParams,
  query: participantsQuerySchema,
  async handler({ api, params, query, user }) {
    const context = await readPeopleContext(api, user.username, params.eventId);
    const paging = { pageNumber: query.page, pageSize: query.size };
    const answer = query.q
      ? await api.posts.searchPostParticipants(params.eventId, { query: query.q, ...paging })
      : query.tab === "mutual"
        ? await api.users.getMutualFriendsInPost(params.eventId, paging)
        : await api.posts.getPostParticipants(params.eventId, paging);
    return NextResponse.json<EventParticipantsResponse>({
      items: answer.data.map((entry) => toParticipantRow(entry, context.viewer)),
      lastPage: answer.lastPage,
    });
  },
  errors: { fallback: "Couldn't load the participants.", forwardMessage: false },
});
