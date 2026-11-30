import { type NextRequest, NextResponse } from "next/server";
import { userApi } from "~/lib/api";
import { parseBody, routeError } from "~/lib/api-helpers";
import type { SuccessResponse } from "~/lib/app-api/types";
import { rateLimit } from "~/lib/rate-limit";
import { ticketCartRequestSchema } from "~/lib/schemas";

// Join with a cart that costs nothing (order.free in the quote), e.g. a 100% promo code.
export async function POST(req: NextRequest) {
  const limited = rateLimit(req, "ticket-cart:join", 10);
  if (limited) return limited;

  const auth = await userApi(req);
  if (auth.error) return auth.error;

  const parsed = await parseBody(req, ticketCartRequestSchema);
  if (parsed.error) return parsed.error;
  const { postId, ...cart } = parsed.data;

  try {
    await auth.api.posts.joinWithTicketCart(postId, cart);
    return NextResponse.json<SuccessResponse>({ success: true });
  } catch (err) {
    return routeError(err, "Couldn't join the event. Please try again.");
  }
}
