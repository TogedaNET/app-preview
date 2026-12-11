import { NextResponse } from "next/server";
import { getPublicProfile } from "~/features/profile/server/user";
import { defineRoute } from "~/lib/http/defineRoute";
import { userIdSchema } from "~/lib/app-api/schemas/users";
import type { ErrorResponse } from "~/lib/app-api/types/common";
import type { UserStatsResponse } from "~/lib/app-api/types/users";

/**
 * The four numbers under somebody else's name (ticket 1.9): 1.7's three plus the friends you have
 * in common.
 *
 * Each count is `listCount` on a one-row page, which is how iOS reads them
 * (`UserProfileView.swift:1077-1098`, `ProfileViewModel.swift:174-180`): the rows are never used,
 * and asking for one keeps the answer small.
 *
 * A failure is answered rather than turned into 0, for the reasons `/api/users/me/stats` gives: a 0
 * is wrong information rather than missing information, and swallowing would also hide a blocked
 * account from `defineRoute`. The stats row has its own failed state.
 *
 * Covered owners are refused before any count is read, as on `/badges`: a route is an address
 * anyone can type, and `mutuals` in particular is a count of the social graph shared with somebody
 * who may have blocked this viewer. The screen never asks — a covered profile renders the
 * placeholder instead — which is exactly why the gate cannot live in the screen.
 */
export const GET = defineRoute({
  rateLimit: { key: "users:profile:stats", perMinute: 60 },
  auth: "user",
  params: userIdSchema,
  async handler({ api, params, user }) {
    const { userId } = params;
    const profile = await getPublicProfile(api, userId, user.username);
    if (profile.state === "covered") {
      return NextResponse.json<ErrorResponse>({ error: "Not available" }, { status: 403 });
    }

    const one = { pageNumber: 0, pageSize: 1 };
    const [friends, likes, noShows, mutuals] = await Promise.all([
      api.users.getFriends(userId, one),
      api.users.receivedRatingsForParticipatedEvents(userId, one),
      api.users.getUserNoShows(userId),
      api.users.getMutualFriends(userId, one),
    ]);

    return NextResponse.json<UserStatsResponse>({
      friends: friends.listCount,
      likes: likes.listCount,
      noShows: noShows.data,
      mutuals: mutuals.listCount,
    });
  },
  errors: { fallback: "Couldn't load their stats", forwardMessage: false },
});
