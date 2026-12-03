import { type NextRequest, NextResponse } from "next/server";
import { userApi } from "~/lib/api";
import { parseBody, routeError } from "~/lib/http/route-helpers";
import type { SuccessResponse } from "~/lib/app-api/types/common";
import { rateLimit } from "~/lib/http/rate-limit";
import { cancelJoinSchema } from "~/lib/app-api/schemas/participation";

export async function POST(req: NextRequest) {
  const limited = rateLimit(req, "cancel-join:post", 10);
  if (limited) return limited;

  const auth = await userApi(req);
  if (auth.error) return auth.error;

  const parsed = await parseBody(req, cancelJoinSchema);
  if (parsed.error) return parsed.error;
  const { type, id } = parsed.data;

  try {
    // A missing type means event.
    if (type === "club") await auth.api.clubs.cancelJoinRequestForClub(id);
    else await auth.api.posts.cancelJoinRequestForPost(id);
    return NextResponse.json<SuccessResponse>({ success: true });
  } catch (err) {
    return routeError(err, "Failed to cancel request");
  }
}
