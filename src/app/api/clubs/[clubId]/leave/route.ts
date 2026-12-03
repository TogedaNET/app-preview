import { NextResponse } from "next/server";
import { defineRoute } from "~/lib/http/defineRoute";
import { clubIdParams } from "~/lib/validation/params";
import type { SuccessResponse } from "~/lib/app-api/types/common";

export const POST = defineRoute({
  rateLimit: { key: "clubs:leave", perMinute: 10 },
  auth: "user",
  params: clubIdParams,
  async handler({ api, params }) {
    await api.clubs.leaveClub(params.clubId);
    return NextResponse.json<SuccessResponse>({ success: true });
  },
  errors: { fallback: "Failed to leave", forwardMessage: true },
});
