import { type NextRequest } from "next/server";
import { forwardToBackend, parseBody } from "~/lib/api-helpers";
import { env } from "~/env.js";
import { ticketCartSchema } from "~/lib/schemas";
import { verifyAuth } from "~/lib/verify-jwt";

// Stripe payment sheet for a ticket cart. Holds the seats for the checkout window (5 min by\n// default); asking again releases the buyer's previous hold first.
export async function POST(req: NextRequest) {
  const auth = await verifyAuth(req);
  if (auth.error) return auth.error;

  const parsed = await parseBody(req, ticketCartSchema);
  if (parsed.error) return parsed.error;
  const { postId, items, promoCode } = parsed.data;

  return forwardToBackend(
    `${env.BACKEND_URL}/stripe/connect/get-payment-sheet/${encodeURIComponent(postId)}/tickets/cart`,
    {
      method: "POST",
      headers: { Authorization: auth.authorization, "Content-Type": "application/json" },
      body: JSON.stringify({ items, ...(promoCode ? { promoCode } : {}) }),
    },
    "Failed to initialize payment",
  );
}
