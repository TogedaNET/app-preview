import { type NextRequest, NextResponse } from "next/server";
import { userApi } from "~/lib/api";
import { parseParams, routeError } from "~/lib/http/route-helpers";
import type { ReleaseHoldResponse } from "~/lib/app-api/types/events";
import { rateLimit } from "~/lib/http/rate-limit";
import { releaseHoldParamSchema } from "~/lib/app-api/schemas/events";

// Give back the seats of a ticket checkout the buyer walked away from (sheet closed without paying).
// Idempotent; a payment already submitted is never cancelled (backend answers KEPT).
export async function DELETE(req: NextRequest) {
  const limited = rateLimit(req, "payment-sheet:release", 20);
  if (limited) return limited;

  const auth = await userApi(req);
  if (auth.error) return auth.error;

  const params = parseParams(new URL(req.url).searchParams, releaseHoldParamSchema);
  if (params.error) return params.error;
  const { postId, paymentIntentId } = params.data;

  try {
    const result = await auth.api.stripe.releaseCheckoutHold(
      postId,
      paymentIntentId ? { paymentIntentId } : undefined,
    );
    return NextResponse.json<ReleaseHoldResponse>(result);
  } catch (err) {
    return routeError(err, "Couldn't release the held tickets");
  }
}
