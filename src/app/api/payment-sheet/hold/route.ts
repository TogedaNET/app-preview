import { type NextRequest } from "next/server";
import { forwardToBackend, parseParams } from "~/lib/api-helpers";
import { env } from "~/env.js";
import { releaseHoldParamSchema } from "~/lib/schemas";
import { verifyAuth } from "~/lib/verify-jwt";

// Give back the seats of a ticket checkout the buyer walked away from (sheet closed without paying).
// Idempotent; a payment already submitted is never cancelled (backend answers KEPT).
export async function DELETE(req: NextRequest) {
  const auth = await verifyAuth(req);
  if (auth.error) return auth.error;

  const params = parseParams(new URL(req.url).searchParams, releaseHoldParamSchema);
  if (params.error) return params.error;
  const { postId, paymentIntentId } = params.data;

  const url = new URL(
    `${env.BACKEND_URL}/stripe/connect/payment-sheet/${encodeURIComponent(postId)}/hold`,
  );
  if (paymentIntentId) url.searchParams.set("paymentIntentId", paymentIntentId);

  return forwardToBackend(
    url,
    { method: "DELETE", headers: { Authorization: auth.authorization } },
    "Couldn't release the held tickets",
  );
}
