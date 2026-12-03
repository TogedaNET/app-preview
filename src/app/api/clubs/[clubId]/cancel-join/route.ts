import { NextResponse } from "next/server";
import { defineRoute } from "~/lib/http/defineRoute";
import { clubIdParams } from "~/lib/validation/params";
import type { SuccessResponse } from "~/lib/app-api/types/common";

// Withdraws the viewer's request to join.
export const POST = defineRoute({
  rateLimit: { key: "clubs:cancel-join", perMinute: 10 },
  auth: "user",
  params: clubIdParams,
  async handler({ api, params }) {
    await api.clubs.cancelJoinRequestForClub(params.clubId);
    return NextResponse.json<SuccessResponse>({ success: true });
  },
  errors: { fallback: "Failed to cancel request", forwardMessage: true },
});
