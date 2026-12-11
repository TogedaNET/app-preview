import { NextResponse } from "next/server";
import { toEventCard } from "~/features/profile/logic/cards";
import { getPublicProfile } from "~/features/profile/server/user";
import { defineRoute } from "~/lib/http/defineRoute";
import { pagedQuerySchema, userIdSchema } from "~/lib/app-api/schemas/users";
import type { ErrorResponse } from "~/lib/app-api/types/common";
import type { MeEventsResponse } from "~/lib/app-api/types/users";

const HIDDEN = "Only friends can see these events";

/**
 * Somebody else's events, a page at a time (ticket 1.9).
 *
 * The privacy flag is checked here, not only in the screen: iOS can keep a hidden list off screen
 * because the only way in is its own UI, while a route is an address anyone can type
 * (`UserProfileView.swift:1041-1060`). A covered profile has no list either.
 */
export const GET = defineRoute({
  rateLimit: { key: "users:profile:events", perMinute: 60 },
  auth: "user",
  params: userIdSchema,
  query: pagedQuerySchema,
  async handler({ api, params, query, user }) {
    const profile = await getPublicProfile(api, params.userId, user.username);
    if (profile.state === "covered" || profile.eventsLocked) {
      return NextResponse.json<ErrorResponse>({ error: HIDDEN }, { status: 403 });
    }

    const page = await api.users.getUserPosts(params.userId, {
      pageable: { page: query.pageNumber, size: query.pageSize },
    });

    return NextResponse.json<MeEventsResponse>({
      items: page.data.map(toEventCard),
      listCount: page.listCount,
      lastPage: page.lastPage,
    });
  },
  errors: { fallback: "Couldn't load their events", forwardMessage: false },
});
