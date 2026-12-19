import { NextResponse } from "next/server";
import { toSearchPerson } from "~/features/search/logic/dto";
import { searchQuery } from "~/lib/app-api/schemas/search";
import type { SearchPeopleResponse } from "~/lib/app-api/types/search";
import { defineRoute } from "~/lib/http/defineRoute";

/**
 * People whose name matches the query, one page of 15 at a time (iOS `HomeViewModel.searchUsers`).
 *
 * Every row is cut down to a photo, a name and the role that earns a seal (`toSearchPerson`), so
 * the occupation, the birth date and the home coordinates `MiniUser` carries never travel.
 */
export const GET = defineRoute({
  rateLimit: { key: "search:people", perMinute: 60 },
  auth: "user",
  query: searchQuery,
  async handler({ api, query }) {
    const page = await api.users.searchUsers({
      query: query.query,
      pageNumber: query.page,
      pageSize: query.size,
    });

    return NextResponse.json<SearchPeopleResponse>({
      items: page.data.map(toSearchPerson),
      lastPage: page.lastPage,
    });
  },
  errors: { fallback: "Couldn't load the results", forwardMessage: false },
});
