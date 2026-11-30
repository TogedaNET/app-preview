import { type NextRequest, NextResponse } from "next/server";
import { userApi } from "~/lib/api";
import { parseParams, routeError } from "~/lib/api-helpers";
import type { PostFeesResponse } from "~/lib/app-api/types";
import { rateLimit } from "~/lib/rate-limit";
import { postIdParamSchema } from "~/lib/schemas";

export async function GET(req: NextRequest) {
  const limited = rateLimit(req, "post-fees:read", 30);
  if (limited) return limited;

  const auth = await userApi(req);
  if (auth.error) return auth.error;

  const params = parseParams(new URL(req.url).searchParams, postIdParamSchema);
  if (params.error) return params.error;

  try {
    const fees = await auth.api.posts.getPostFees(params.data.postId);
    return NextResponse.json<PostFeesResponse>(fees);
  } catch (err) {
    return routeError(err, "Failed to fetch fees");
  }
}
