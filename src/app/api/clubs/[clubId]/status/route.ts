import { NextResponse } from "next/server";
import { getClubStatus } from "~/features/club-membership/server/getClubStatus";
import { defineRoute } from "~/lib/http/defineRoute";
import { clubIdParams } from "~/lib/validation/params";
import type { ClubStatusResponse } from "~/lib/app-api/types/clubs";

// The viewer's standing in a club. The membership finish polls this (4 calls a second apart), so the limit leaves room.
export const GET = defineRoute({
  rateLimit: { key: "clubs:status", perMinute: 60 },
  auth: "user",
  params: clubIdParams,
  async handler({ api, user, params }) {
    return NextResponse.json<ClubStatusResponse>(await getClubStatus(api, user.username, params.clubId));
  },
  errors: { fallback: "Failed to fetch status", forwardMessage: false },
});
