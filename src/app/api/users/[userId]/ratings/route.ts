import { NextResponse } from "next/server";
import { toReceivedRating } from "~/features/reviews/logic/received";
import { getPublicProfile } from "~/features/profile/server/user";
import { defineRoute } from "~/lib/http/defineRoute";
import { pageSchema, userIdSchema } from "~/lib/app-api/schemas/users";
import type { ErrorResponse } from "~/lib/app-api/types/common";
import type { ReceivedRatingsResponse } from "~/lib/app-api/types/reviews";

/**
 * The event ratings a person was given, page by page (iOS `getRatingForProfile`,
 * `ReviewProfileView.swift:270`). iOS reads this list only once the Ratings tab is first opened
 * (`:290-313`), and so does the screen here.
 *
 * `RatingResponseDto` carries a whole `PostResponseDto` for each row. The capsule tag draws three
 * things from it — the id, the title and the first photo — so three things are what travel: the DTO
 * also holds the event's description, its owner and the venue's **exact coordinates**
 * (web-rules rule 6). Rows without a comment arrive as an id alone, as on `/likes`.
 */
export const GET = defineRoute({
  rateLimit: { key: "users:ratings", perMinute: 60 },
  auth: "user",
  params: userIdSchema,
  query: pageSchema,
  async handler({ api, params, query, user }) {
    const { userId } = params;
    const profile = await getPublicProfile(api, userId, user.username);
    if (profile.state === "covered") {
      return NextResponse.json<ErrorResponse>({ error: "Not available" }, { status: 403 });
    }

    const answer = await api.users.receivedEventRatings(userId, {
      pageNumber: query.page,
      pageSize: query.size,
    });

    return NextResponse.json<ReceivedRatingsResponse>({
      items: answer.data.map(toReceivedRating),
      lastPage: answer.lastPage,
    });
  },
  errors: { fallback: "Couldn't load their ratings", forwardMessage: false },
});
