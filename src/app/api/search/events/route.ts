import { NextResponse } from "next/server";
import { toEventCard } from "~/features/profile/logic/cards";
import { searchQuery } from "~/lib/app-api/schemas/search";
import type { SearchEventsResponse } from "~/lib/app-api/types/search";
import { defineRoute } from "~/lib/http/defineRoute";

/**
 * Events whose title matches the query, one page of 15 at a time (iOS `HomeViewModel.searchPosts`).
 *
 * Every row is cut down to what the compact card draws (`toEventCard`), which is where the event's
 * description, interests, exact coordinates, chat room, fees and required tiers stay behind.
 */
export const GET = defineRoute({
  // A 1 s debounce makes 60 the worst honest minute of continuous typing; paging adds a few.
  rateLimit: { key: "search:events", perMinute: 60 },
  auth: "user",
  query: searchQuery,
  async handler({ api, query }) {
    const page = await api.posts.searchPosts({
      query: query.query,
      pageNumber: query.page,
      pageSize: query.size,
    });

    return NextResponse.json<SearchEventsResponse>({
      items: page.data.map(toEventCard),
      lastPage: page.lastPage,
    });
  },
  errors: { fallback: "Couldn't load the results", forwardMessage: false },
});
