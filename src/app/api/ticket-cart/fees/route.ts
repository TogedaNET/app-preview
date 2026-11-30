import { type NextRequest } from "next/server";
import { forwardToBackend, parseBody } from "~/lib/api-helpers";
import { env } from "~/env.js";
import { ticketCartSchema } from "~/lib/schemas";
import { verifyAuth } from "~/lib/verify-jwt";

// Quote for a cart of ticket types (read-only; holds nothing). A bad promo code comes back as a 400 with the reason.
export async function POST(req: NextRequest) {
  const auth = await verifyAuth(req);
  if (auth.error) return auth.error;

  const parsed = await parseBody(req, ticketCartSchema);
  if (parsed.error) return parsed.error;
  const { postId, items, promoCode } = parsed.data;

  return forwardToBackend(
    `${env.BACKEND_URL}/posts/${encodeURIComponent(postId)}/tickets/cart/fees`,
    {
      method: "POST",
      headers: { Authorization: auth.authorization, "Content-Type": "application/json" },
      body: JSON.stringify({ items, ...(promoCode ? { promoCode } : {}) }),
    },
    "Couldn't price these tickets",
  );
}
