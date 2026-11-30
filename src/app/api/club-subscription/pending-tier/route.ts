import { type NextRequest, NextResponse } from "next/server";
import { userApi } from "~/lib/api";
import { parseBody, routeError } from "~/lib/api-helpers";
import type { ErrorResponse, SuccessResponse } from "~/lib/app-api/types";
import { rateLimit } from "~/lib/rate-limit";
import { clubSubscriptionSchema } from "~/lib/schemas";

// Undoes a scheduled tier switch, or resumes a subscription set to cancel at period end.
export async function DELETE(req: NextRequest) {
  const limited = rateLimit(req, "club-subscription:pending-tier", 10);
  if (limited) return limited;

  const auth = await userApi(req);
  if (auth.error) return auth.error;

  const parsed = await parseBody(req, clubSubscriptionSchema);
  if (parsed.error) return parsed.error;

  try {
    const result = await auth.api.clubs.cancelPendingTierSwitch(parsed.data.clubId);
    if (!result.success) {
      return NextResponse.json<ErrorResponse>({ error: "Couldn't update your subscription" }, { status: 502 });
    }
    return NextResponse.json<SuccessResponse>({ success: true });
  } catch (err) {
    return routeError(err, "Couldn't update your subscription", { forwardMessage: false });
  }
}
