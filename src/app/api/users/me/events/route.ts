import { NextResponse } from "next/server";
import { toEventCard } from "~/features/profile/logic/cards";
import { defineRoute } from "~/lib/http/defineRoute";
import { pagedQuerySchema } from "~/lib/app-api/schemas/users";
import type { MeEventsResponse } from "~/lib/app-api/types/users";

/**
 * The signed-in person's events, one page at a time. The profile reads page 0 at size 15, as iOS
 * does (`ProfileViewModel.swift:226`); the paging stays in the query so the list page can reuse it.
 *
 * This operation pages with a `pageable` object, not `pageNumber`/`pageSize` like its neighbours.
 *
 * Each row is shaped down to what the card draws (`toEventCard`).
 */
export const GET = defineRoute({
  rateLimit: { key: "users:me:events", perMinute: 60 },
  auth: "user",
  query: pagedQuerySchema,
  async handler({ api, user, query }) {
    const page = await api.users.getUserPosts(user.sub, {
      pageable: { page: query.pageNumber, size: query.pageSize },
    });

    return NextResponse.json<MeEventsResponse>({
      items: page.data.map(toEventCard),
      listCount: page.listCount,
      lastPage: page.lastPage,
    });
  },
  errors: { fallback: "Couldn't load your events", forwardMessage: false },
});
