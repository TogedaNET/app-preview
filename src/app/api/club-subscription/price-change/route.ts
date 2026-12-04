import { type NextRequest, NextResponse } from "next/server";
import { userApi } from "~/lib/api";
import { parseBody, routeError } from "~/lib/http/route-helpers";
import type { ErrorResponse, SuccessResponse } from "~/lib/app-api/types/common";
import { rateLimit } from "~/lib/http/rate-limit";
import { priceChangeDecisionSchema } from "~/lib/app-api/schemas/clubs";

// Accept or decline the new price of the viewer's tier.
export async function POST(req: NextRequest) {
  const limited = rateLimit(req, "club-subscription:price-change", 10);
  if (limited) return limited;

  const auth = await userApi(req);
  if (auth.error) return auth.error;

  const parsed = await parseBody(req, priceChangeDecisionSchema);
  if (parsed.error) return parsed.error;
  const { clubId, tierId, decision } = parsed.data;

  try {
    const result =
      decision === "accept"
        ? await auth.api.clubs.acceptPriceChange(clubId, tierId)
        : await auth.api.clubs.declinePriceChange(clubId, tierId);
    if (!result.success) {
      return NextResponse.json<ErrorResponse>({ error: "Couldn't update the price change" }, { status: 502 });
    }
    return NextResponse.json<SuccessResponse>({ success: true });
  } catch (err) {
    return routeError(err, "Couldn't update the price change", { forwardMessage: false });
  }
}
