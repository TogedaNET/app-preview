import { NextResponse } from "next/server";
import { toClubCard } from "~/features/profile/logic/cards";
import { searchQuery } from "~/lib/app-api/schemas/search";
import type { SearchClubsResponse } from "~/lib/app-api/types/search";
import { defineRoute } from "~/lib/http/defineRoute";

/**
 * Clubs whose title matches the query, one page of 15 at a time (iOS `HomeViewModel.searchClubs`).
 *
 * Every row is cut down to what the compact card draws (`toClubCard`): the description, the tiers,
 * the permissions, the chat room and the preview members stay on the server.
 */
export const GET = defineRoute({
  rateLimit: { key: "search:clubs", perMinute: 60 },
  auth: "user",
  query: searchQuery,
  async handler({ api, query }) {
    const page = await api.clubs.searchClubs({
      query: query.query,
      pageNumber: query.page,
      pageSize: query.size,
    });

    return NextResponse.json<SearchClubsResponse>({
      items: page.data.map(toClubCard),
      lastPage: page.lastPage,
    });
  },
  errors: { fallback: "Couldn't load the results", forwardMessage: false },
});
