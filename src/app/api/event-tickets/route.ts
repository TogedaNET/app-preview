import { type NextRequest, NextResponse } from "next/server";
import { userApi } from "~/lib/api";
import { parseParams, routeError } from "~/lib/api-helpers";
import type { EventTicketsResponse } from "~/lib/app-api/types";
import { rateLimit } from "~/lib/rate-limit";
import { postIdParamSchema } from "~/lib/schemas";

// Ticket types of an event, priced for the signed-in user (club-tier discount in `discountedPrice`).
export async function GET(req: NextRequest) {
  const limited = rateLimit(req, "event-tickets:read", 60);
  if (limited) return limited;

  const auth = await userApi(req);
  if (auth.error) return auth.error;

  const params = parseParams(new URL(req.url).searchParams, postIdParamSchema);
  if (params.error) return params.error;

  try {
    const tickets = await auth.api.posts.getEventTickets(params.data.postId);
    return NextResponse.json<EventTicketsResponse>(tickets);
  } catch (err) {
    return routeError(err, "Couldn't load tickets");
  }
}
