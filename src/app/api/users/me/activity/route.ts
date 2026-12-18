import { NextResponse } from "next/server";
import { toFeedActivity } from "~/features/feed/logic/dto";
import { defineRoute } from "~/lib/http/defineRoute";
import { activityFeedQuery } from "~/lib/app-api/schemas/feed";
import type { ActivityFeedResponse } from "~/lib/app-api/types/feed";

/**
 * What the signed-in person's friends have been joining and creating (iOS `ActivityViewModel`).
 * Under `/users/me` because it is nobody else's: the route takes no user id at all.
 *
 * A row the backend sends with neither an event nor a club is dropped here, as iOS skips it when it
 * draws the list; the browser never receives a row it cannot show.
 */
export const GET = defineRoute({
  rateLimit: { key: "users:me:activity", perMinute: 30 },
  auth: "user",
  query: activityFeedQuery,
  async handler({ api, user, query }) {
    const page = await api.users.getActivityFeed({ pageNumber: query.page, pageSize: query.size });

    return NextResponse.json<ActivityFeedResponse>({
      items: page.data.flatMap((activity) => toFeedActivity(activity, user.username) ?? []),
      lastPage: page.lastPage,
    });
  },
  errors: { fallback: "Couldn't load your friends' activity", forwardMessage: false },
});
