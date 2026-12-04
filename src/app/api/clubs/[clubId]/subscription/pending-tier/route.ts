import { NextResponse } from "next/server";
import { defineRoute } from "~/lib/http/defineRoute";
import { clubIdParams } from "~/lib/validation/params";
import type { ErrorResponse, SuccessResponse } from "~/lib/app-api/types/common";

// Undoes a scheduled tier switch, or resumes a subscription set to cancel at period end.
export const DELETE = defineRoute({
  rateLimit: { key: "clubs:subscription:pending-tier", perMinute: 10 },
  auth: "user",
  params: clubIdParams,
  async handler({ api, params }) {
    const result = await api.clubs.cancelPendingTierSwitch(params.clubId);
    if (!result.success) {
      return NextResponse.json<ErrorResponse>({ error: "Couldn't update your subscription" }, { status: 502 });
    }
    return NextResponse.json<SuccessResponse>({ success: true });
  },
  errors: { fallback: "Couldn't update your subscription", forwardMessage: false },
});
