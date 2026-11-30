import { type NextRequest } from "next/server";
import { forwardToBackend, parseBody } from "~/lib/api-helpers";
import { env } from "~/env.js";
import { ticketCartSchema } from "~/lib/schemas";
import { verifyAuth } from "~/lib/verify-jwt";

// Join with a cart that costs nothing (order.free in the quote) — e.g. a 100% promo code.
export async function POST(req: NextRequest) {
  const auth = await verifyAuth(req);
  if (auth.error) return auth.error;

  const parsed = await parseBody(req, ticketCartSchema);
  if (parsed.error) return parsed.error;
  const { postId, items, promoCode } = parsed.data;

  return forwardToBackend(
    `${env.BACKEND_URL}/posts/${encodeURIComponent(postId)}/tickets/cart/join`,
    {
      method: "POST",
      headers: { Authorization: auth.authorization, "Content-Type": "application/json" },
      body: JSON.stringify({ items, ...(promoCode ? { promoCode } : {}) }),
    },
    "Couldn't join",
  );
}
