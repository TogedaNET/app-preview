import { type NextRequest, NextResponse } from "next/server";
import { userApi } from "~/lib/api";
import { parseParams, routeError } from "~/lib/api-helpers";
import type { EventStatusResponse } from "~/lib/app-api/types";
import { postIdParamSchema } from "~/lib/schemas";

export async function GET(req: NextRequest) {
  const auth = await userApi(req);
  if (auth.error) return auth.error;

  const params = parseParams(new URL(req.url).searchParams, postIdParamSchema);
  if (params.error) return params.error;

  try {
    const post = await auth.api.posts.getPostById(params.data.postId);
    return NextResponse.json<EventStatusResponse>({
      // The spec requires currentUserStatus, but this route has always defaulted it.
      currentUserStatus: post.currentUserStatus ?? "NONE",
      currentUserRole: post.currentUserRole ?? "NORMAL",
      currentUserArrivalStatus: post.currentUserArrivalStatus ?? "NONE",
    });
  } catch (err) {
    return routeError(err, "Failed to fetch status", { forwardMessage: false });
  }
}
