import { NextResponse } from "next/server";
import { getPublicProfile } from "~/features/profile/server/user";
import { defineRoute } from "~/lib/http/defineRoute";
import { userIdSchema } from "~/lib/app-api/schemas/users";
import type { ErrorResponse } from "~/lib/app-api/types/common";
import type { UserBadgesResponse } from "~/lib/app-api/types/users";

/**
 * Somebody else's badges, which their About card shows (iOS passes them straight to `AboutTab`,
 * `UserProfileView.swift:389`).
 *
 * Only the earned badges. `/api/users/me/badges` also answers with the task on show and the world's
 * remaining supply; both are about the person asking, so neither belongs in an answer about someone
 * else.
 *
 * A covered profile has no badges either: the whole point is that nothing about them comes back.
 */
export const GET = defineRoute({
  rateLimit: { key: "users:profile:badges", perMinute: 60 },
  auth: "user",
  params: userIdSchema,
  async handler({ api, params, user }) {
    const profile = await getPublicProfile(api, params.userId, user.username);
    if (profile.state === "covered") {
      return NextResponse.json<ErrorResponse>({ error: "Not available" }, { status: 403 });
    }

    const badges = await api.users.getBadges(params.userId);
    return NextResponse.json<UserBadgesResponse>({ badges });
  },
  errors: { fallback: "Couldn't load their badges", forwardMessage: false },
});
