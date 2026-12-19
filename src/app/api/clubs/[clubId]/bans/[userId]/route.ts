import { NextResponse } from "next/server";
import { viewerManagesBans } from "~/features/moderation/server/bans";
import type { ErrorResponse, SuccessResponse } from "~/lib/app-api/types/common";
import { defineRoute } from "~/lib/http/defineRoute";
import { clubMemberParams } from "~/lib/validation/params";

/** Lets someone join this club again (iOS `unbanClubUser`). Admins only. */
export const DELETE = defineRoute({
  rateLimit: { key: "clubs:unban", perMinute: 20 },
  auth: "user",
  params: clubMemberParams,
  async handler({ api, params }) {
    if (!(await viewerManagesBans(api, "club", params.clubId))) {
      return NextResponse.json<ErrorResponse>({ error: "Not found" }, { status: 404 });
    }
    await api.clubs.unbanUser_1(params.clubId, params.userId);
    return NextResponse.json<SuccessResponse>({ success: true });
  },
  errors: { fallback: "Couldn't unban them. Please try again.", forwardMessage: false },
});
