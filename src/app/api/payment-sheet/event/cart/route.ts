import { type NextRequest, NextResponse } from "next/server";
import { userApi } from "~/lib/api";
import { parseBody, routeError } from "~/lib/http/route-helpers";
import type { PaymentSheetResponse } from "~/lib/app-api/types/events";
import { rateLimit } from "~/lib/http/rate-limit";
import { ticketCartRequestSchema } from "~/lib/app-api/schemas/events";

// Stripe payment sheet for a ticket cart. Holds the seats for the checkout window (5 min by
// default); asking again releases the buyer's previous hold first.
export async function POST(req: NextRequest) {
  // Each call holds seats, so keep it tight.
  const limited = rateLimit(req, "payment-sheet:cart", 10);
  if (limited) return limited;

  const auth = await userApi(req);
  if (auth.error) return auth.error;

  const parsed = await parseBody(req, ticketCartRequestSchema);
  if (parsed.error) return parsed.error;
  const { postId, ...cart } = parsed.data;

  try {
    const sheet = await auth.api.stripe.getTicketCartPaymentSheet(postId, cart);
    return NextResponse.json<PaymentSheetResponse>(sheet);
  } catch (err) {
    return routeError(err, "Couldn't start the payment. Please try again.");
  }
}
