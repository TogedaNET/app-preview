import { NextResponse } from "next/server";
import { toClubCard } from "~/features/profile/logic/cards";
import { getPublicProfile } from "~/features/profile/server/user";
import { defineRoute } from "~/lib/http/defineRoute";
import { pagedQuerySchema, userIdSchema } from "~/lib/app-api/schemas/users";
import type { ErrorResponse } from "~/lib/app-api/types/common";
import type { MeClubsResponse } from "~/lib/app-api/types/users";

const HIDDEN = "Only friends can see these clubs";

/** Somebody else's clubs, a page at a time (ticket 1.9). Gated like their events. */
export const GET = defineRoute({
  rateLimit: { key: "users:profile:clubs", perMinute: 60 },
  auth: "user",
  params: userIdSchema,
  query: pagedQuerySchema,
  async handler({ api, params, query, user }) {
    const profile = await getPublicProfile(api, params.userId, user.username);
    if (profile.state === "covered" || profile.clubsLocked) {
      return NextResponse.json<ErrorResponse>({ error: HIDDEN }, { status: 403 });
    }

    const page = await api.users.getUserClubs(params.userId, {
      pageNumber: query.pageNumber,
      pageSize: query.pageSize,
    });

    return NextResponse.json<MeClubsResponse>({
      items: page.data.map(toClubCard),
      listCount: page.listCount,
      lastPage: page.lastPage,
    });
  },
  errors: { fallback: "Couldn't load their clubs", forwardMessage: false },
});
