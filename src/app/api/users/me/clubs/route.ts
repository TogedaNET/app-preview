import { NextResponse } from "next/server";
import { toClubCard } from "~/features/profile/logic/cards";
import { defineRoute } from "~/lib/http/defineRoute";
import { pagedQuerySchema } from "~/lib/app-api/schemas/users";
import type { MeClubsResponse } from "~/lib/app-api/types/users";

/**
 * The signed-in person's clubs, one page at a time. The profile reads page 0 at size 15, as iOS
 * does (`ProfileViewModel.swift:287`); the paging stays in the query so the list page can reuse it.
 *
 * Each row is shaped down to what the card draws (`toClubCard`).
 */
export const GET = defineRoute({
  rateLimit: { key: "users:me:clubs", perMinute: 60 },
  auth: "user",
  query: pagedQuerySchema,
  async handler({ api, user, query }) {
    const page = await api.users.getUserClubs(user.sub, {
      pageNumber: query.pageNumber,
      pageSize: query.pageSize,
    });

    return NextResponse.json<MeClubsResponse>({
      items: page.data.map(toClubCard),
      listCount: page.listCount,
      lastPage: page.lastPage,
    });
  },
  errors: { fallback: "Couldn't load your clubs", forwardMessage: false },
});
