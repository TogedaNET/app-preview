import { NextResponse } from "next/server";
import { getPublicProfile } from "~/features/profile/server/user";
import { defineRoute } from "~/lib/http/defineRoute";
import { userIdSchema } from "~/lib/app-api/schemas/users";
import type { ErrorResponse } from "~/lib/app-api/types/common";
import type { ReputationResponse } from "~/lib/app-api/types/reviews";

/**
 * The three numbers at the top of the reputation screen (iOS `ReviewProfileView.fetchAllInitialData`,
 * `:358-405`): the no-shows of the last 15 days, how many likes they have, and the average of the
 * ratings they were given. Concurrent, as iOS's task group is.
 *
 * The likes count is `listCount` on a one-row page, which is how iOS reads every count on a profile
 * — the row itself is thrown away, and asking for one keeps the answer small.
 *
 * A failure is answered rather than turned into zeroes. iOS swallows each of the three independently
 * (`:374`, `:388`, `:400`) and shows 0 no-shows and no stars, which is wrong information rather than
 * missing information; the screen here has its own failed state (SPEC decision D4).
 *
 * Covered owners are refused before anything is read, as `/stats` and `/badges` already do: a route
 * is an address anyone can type, and this one is about somebody's reputation.
 */
export const GET = defineRoute({
  rateLimit: { key: "users:reputation", perMinute: 60 },
  auth: "user",
  params: userIdSchema,
  async handler({ api, params, user }) {
    const { userId } = params;
    const profile = await getPublicProfile(api, userId, user.username);
    if (profile.state === "covered") {
      return NextResponse.json<ErrorResponse>({ error: "Not available" }, { status: 403 });
    }

    const [likes, noShows, average] = await Promise.all([
      api.users.receivedRatingsForParticipatedEvents(userId, { pageNumber: 0, pageSize: 1 }),
      api.users.getUserNoShows(userId),
      api.users.receivedEventRatingsAverage(userId),
    ]);

    return NextResponse.json<ReputationResponse>({
      likes: likes.listCount,
      noShows: noShows.data,
      average: average.averageRating ?? null,
    });
  },
  errors: { fallback: "Couldn't load their reputation", forwardMessage: false },
});
