import { type NextRequest, NextResponse } from "next/server";
import { userApi } from "~/lib/api";
import { parseBody, routeError } from "~/lib/http/route-helpers";
import type { TicketCartFeesResponse } from "~/lib/app-api/types/events";
import { rateLimit } from "~/lib/http/rate-limit";
import { ticketCartRequestSchema } from "~/lib/app-api/schemas/events";

// Quote for a cart of ticket types (read-only; holds nothing). A bad promo code comes back as a 400 with the reason.
export async function POST(req: NextRequest) {
  // Re-priced on every quantity or promo change, so the limit leaves room.
  const limited = rateLimit(req, "ticket-cart:fees", 30);
  if (limited) return limited;

  const auth = await userApi(req);
  if (auth.error) return auth.error;

  const parsed = await parseBody(req, ticketCartRequestSchema);
  if (parsed.error) return parsed.error;
  const { postId, ...cart } = parsed.data;

  try {
    const quote = await auth.api.posts.getEventTicketCartFees(postId, cart);
    return NextResponse.json<TicketCartFeesResponse>(quote);
  } catch (err) {
    // The backend's message is meant for the buyer (bad promo code, sold out, over capacity).
    return routeError(err, "Couldn't price your order. Please try again.");
  }
}
