import { type NextRequest } from "next/server";
import { forwardToBackend, parseParams } from "~/lib/api-helpers";
import { env } from "~/env.js";
import { postIdParamSchema } from "~/lib/schemas";
import { verifyAuth } from "~/lib/verify-jwt";

// Ticket types of an event, priced for the signed-in user (club-tier discount in `discountedPrice`).
export async function GET(req: NextRequest) {
  const auth = await verifyAuth(req);
  if (auth.error) return auth.error;

  const params = parseParams(new URL(req.url).searchParams, postIdParamSchema);
  if (params.error) return params.error;

  return forwardToBackend(
    `${env.BACKEND_URL}/posts/${encodeURIComponent(params.data.postId)}/tickets`,
    { headers: { Authorization: auth.authorization } },
    "Couldn't load tickets",
  );
}
