import { NextResponse } from "next/server";
import { defineRoute } from "~/lib/http/defineRoute";
import { clubIdParams } from "~/lib/validation/params";
import type { SuccessResponse } from "~/lib/app-api/types/common";

export const POST = defineRoute({
  rateLimit: { key: "clubs:join", perMinute: 10 },
  auth: "user",
  params: clubIdParams,
  async handler({ api, params }) {
    await api.clubs.tryToJoinClub(params.clubId);
    return NextResponse.json<SuccessResponse>({ success: true });
  },
  // iOS's own words when the backend gives no reason. Already joined or requested (409) counts as done.
  errors: { fallback: "Couldn't join the club. Please try again.", forwardMessage: true, conflictIsSuccess: true },
});
