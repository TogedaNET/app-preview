import { NextResponse } from "next/server";
import { getPublicProfile } from "~/features/profile/server/user";
import { defineRoute } from "~/lib/http/defineRoute";
import { userIdSchema } from "~/lib/app-api/schemas/users";
import type { UserProfileResponse } from "~/lib/app-api/types/users";

/**
 * Somebody else's profile (ticket 1.9, iOS `UserProfileView`). `me` is a static segment, so it
 * still wins over this one.
 *
 * Everything the browser may see is chosen in `getPublicProfile`, which also decides whether the
 * profile is covered at all.
 */
export const GET = defineRoute({
  rateLimit: { key: "users:profile", perMinute: 60 },
  auth: "user",
  params: userIdSchema,
  async handler({ api, params, user }) {
    return NextResponse.json<UserProfileResponse>(await getPublicProfile(api, params.userId, user.username));
  },
  errors: { fallback: "Couldn't load this profile", forwardMessage: false },
});
