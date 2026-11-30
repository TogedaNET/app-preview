import { type NextRequest, NextResponse } from "next/server";
import { userApi } from "~/lib/api";
import { parseParams, routeError } from "~/lib/api-helpers";
import type { PaymentSheetResponse } from "~/lib/app-api/types";
import { rateLimit } from "~/lib/rate-limit";
import { postIdParamSchema } from "~/lib/schemas";

export async function GET(req: NextRequest) {
  const limited = rateLimit(req, "payment-sheet:event", 10);
  if (limited) return limited;

  const auth = await userApi(req);
  if (auth.error) return auth.error;

  const params = parseParams(new URL(req.url).searchParams, postIdParamSchema);
  if (params.error) return params.error;

  try {
    const sheet = await auth.api.stripe.getPaymentSheet(params.data.postId);
    return NextResponse.json<PaymentSheetResponse>(sheet);
  } catch (err) {
    return routeError(err, "Couldn't start the payment. Please try again.");
  }
}
