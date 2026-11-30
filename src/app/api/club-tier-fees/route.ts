import { type NextRequest, NextResponse } from "next/server";
import { userApi } from "~/lib/api";
import { parseParams, routeError } from "~/lib/api-helpers";
import type { ClubTierFeesResponse } from "~/lib/app-api/types";
import { rateLimit } from "~/lib/rate-limit";
import { clubTierParamSchema } from "~/lib/schemas";

// The server-computed tier checkout prices for the viewer (credit included). The browser only shows them.
export async function GET(req: NextRequest) {
  const limited = rateLimit(req, "club-tier-fees:read", 30);
  if (limited) return limited;

  const auth = await userApi(req);
  if (auth.error) return auth.error;

  const params = parseParams(new URL(req.url).searchParams, clubTierParamSchema);
  if (params.error) return params.error;

  try {
    const fees = await auth.api.clubs.getClubTierFees(params.data.clubId, params.data.tierId);
    return NextResponse.json<ClubTierFeesResponse>({
      tierPrice: fees.tierPrice,
      overallCredit: fees.overallCredit,
      remainingCredit: fees.remainingCredit,
      totalPrice: fees.totalPrice,
    });
  } catch (err) {
    return routeError(err, "Couldn't load the price", { forwardMessage: false });
  }
}
