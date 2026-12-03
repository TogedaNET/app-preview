import { type NextRequest, NextResponse } from "next/server";
import { userApi } from "~/lib/api";
import { parseBody, routeError } from "~/lib/http/route-helpers";
import type { RetryPaymentResponse } from "~/lib/app-api/types/clubs";
import { rateLimit } from "~/lib/http/rate-limit";
import { clubSubscriptionSchema } from "~/lib/app-api/schemas/clubs";

// Charges the card on file again for an overdue invoice. success false: there was nothing to retry.
export async function POST(req: NextRequest) {
  const limited = rateLimit(req, "club-subscription:retry-payment", 5);
  if (limited) return limited;

  const auth = await userApi(req);
  if (auth.error) return auth.error;

  const parsed = await parseBody(req, clubSubscriptionSchema);
  if (parsed.error) return parsed.error;

  try {
    const result = await auth.api.clubs.retrySubscriptionPayment(parsed.data.clubId);
    return NextResponse.json<RetryPaymentResponse>({ success: result.success });
  } catch (err) {
    return routeError(err, "Still declined. Try updating your card.");
  }
}
