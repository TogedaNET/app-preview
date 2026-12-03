import { NextResponse } from "next/server";
import { toEventViewer } from "~/features/event-join/logic/viewer";
import { defineRoute } from "~/lib/http/defineRoute";
import { eventIdParams } from "~/lib/validation/params";
import type { EventStatusResponse } from "~/lib/app-api/types/events";

// The event as the viewer sees it. The join sheet reloads it after every action and on focus.
export const GET = defineRoute({
  rateLimit: { key: "events:status", perMinute: 60 },
  auth: "user",
  params: eventIdParams,
  async handler({ api, user, params }) {
    const post = await api.posts.getPostById(params.eventId);
    // The removed caption names the club when the club banned them (EventView.bottomBar).
    let clubBanned = false;
    if (post.bannedForCurrentUser === true && post.clubId) {
      clubBanned = await api.clubs
        .getClubById(post.clubId)
        .then((club) => club.bannedForCurrentUser === true)
        .catch(() => false);
    }
    return NextResponse.json<EventStatusResponse>({
      // The spec requires currentUserStatus, but this route has always defaulted it.
      currentUserStatus: post.currentUserStatus ?? "NONE",
      currentUserRole: post.currentUserRole ?? "NORMAL",
      currentUserArrivalStatus: post.currentUserArrivalStatus ?? "NONE",
      event: toEventViewer(post, user.username, clubBanned),
    });
  },
  errors: { fallback: "Failed to fetch status", forwardMessage: false },
});
