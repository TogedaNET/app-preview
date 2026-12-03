import { type NextRequest, NextResponse } from "next/server";
import { userApi } from "~/lib/api";
import { parseBody, routeError } from "~/lib/http/route-helpers";
import type { SubscribeTierResponse } from "~/lib/app-api/types/clubs";
import { rateLimit } from "~/lib/http/rate-limit";
import { subscribeTierSchema } from "~/lib/app-api/schemas/clubs";

// Join, switch or resume a club tier. The backend prices it; a paid change answers with the PaymentSheet.
export async function POST(req: NextRequest) {
  const limited = rateLimit(req, "club-subscription:subscribe", 10);
  if (limited) return limited;

  const auth = await userApi(req);
  if (auth.error) return auth.error;

  const parsed = await parseBody(req, subscribeTierSchema);
  if (parsed.error) return parsed.error;
  const { clubId, tierId, timing } = parsed.data;

  try {
    const checkout = await auth.api.clubs.subscribeMemberToTier(clubId, tierId, { timing });
    return NextResponse.json<SubscribeTierResponse>({
      paymentSheet: checkout.paymentSheet,
      scheduledForNextPeriod: checkout.scheduledForNextPeriod,
    });
  } catch (err) {
    // Payment errors are written for the buyer, as iOS shows them.
    return routeError(err, "Couldn't complete your request. Please try again.");
  }
}
