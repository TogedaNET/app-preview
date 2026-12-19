import { NextResponse } from "next/server";
import { toReceivedLike } from "~/features/reviews/logic/received";
import { getPublicProfile } from "~/features/profile/server/user";
import { defineRoute } from "~/lib/http/defineRoute";
import { pageSchema, userIdSchema } from "~/lib/app-api/schemas/users";
import type { ErrorResponse } from "~/lib/app-api/types/common";
import type { ReceivedLikesResponse } from "~/lib/app-api/types/reviews";

/**
 * The likes a person was given, page by page (iOS `getUserLikesList`, `ReviewProfileView.swift:249`).
 *
 * Only the rows that carry a comment arrive with a name and a photo: the rest are an id and
 * `comment: null`, because iOS draws nothing for them (`:137`) and nobody's identity should travel
 * for a row that is never rendered (web-rules rule 6). They are not dropped altogether, since the
 * list pages at 15 rows rather than 15 comments.
 */
export const GET = defineRoute({
  rateLimit: { key: "users:likes", perMinute: 60 },
  auth: "user",
  params: userIdSchema,
  query: pageSchema,
  async handler({ api, params, query, user }) {
    const { userId } = params;
    const profile = await getPublicProfile(api, userId, user.username);
    if (profile.state === "covered") {
      return NextResponse.json<ErrorResponse>({ error: "Not available" }, { status: 403 });
    }

    const answer = await api.users.receivedRatingsForParticipatedEvents(userId, {
      pageNumber: query.page,
      pageSize: query.size,
    });

    return NextResponse.json<ReceivedLikesResponse>({
      items: answer.data.map(toReceivedLike),
      lastPage: answer.lastPage,
    });
  },
  errors: { fallback: "Couldn't load their likes", forwardMessage: false },
});
