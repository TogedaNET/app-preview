import { type NextRequest, NextResponse } from "next/server";
import { userApi } from "~/lib/api";
import { parseBody, routeError } from "~/lib/http/route-helpers";
import type { UpdateCardResponse } from "~/lib/app-api/types/clubs";
import { rateLimit } from "~/lib/http/rate-limit";
import { clubSubscriptionSchema } from "~/lib/app-api/schemas/clubs";

// A SetupIntent (seti_) for a new card on the viewer's club subscription. Nothing is charged here.
export async function POST(req: NextRequest) {
  const limited = rateLimit(req, "club-subscription:update-card", 5);
  if (limited) return limited;

  const auth = await userApi(req);
  if (auth.error) return auth.error;

  const parsed = await parseBody(req, clubSubscriptionSchema);
  if (parsed.error) return parsed.error;

  try {
    const sheet = await auth.api.clubs.updateSubscriptionCard(parsed.data.clubId);
    return NextResponse.json<UpdateCardResponse>(sheet);
  } catch (err) {
    return routeError(err, "Couldn't update your card. Please try again.");
  }
}
