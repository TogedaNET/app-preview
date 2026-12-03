import { type NextRequest, NextResponse } from "next/server";
import { userApi } from "~/lib/api";
import { isConflict } from "~/lib/api/errors";
import { parseBody, routeError } from "~/lib/http/route-helpers";
import type { SuccessResponse } from "~/lib/app-api/types/common";
import { rateLimit } from "~/lib/http/rate-limit";
import { joinSchema } from "~/lib/app-api/schemas/participation";

export async function POST(req: NextRequest) {
  const limited = rateLimit(req, "join:post", 10);
  if (limited) return limited;

  const auth = await userApi(req);
  if (auth.error) return auth.error;

  const parsed = await parseBody(req, joinSchema);
  if (parsed.error) return parsed.error;
  const { type, id } = parsed.data;

  try {
    if (type === "event") await auth.api.posts.tryToJoinPost(id);
    else await auth.api.clubs.tryToJoinClub(id);
    return NextResponse.json<SuccessResponse>({ success: true });
  } catch (err) {
    // Already joined or requested: the browser treats this as success.
    if (isConflict(err)) return NextResponse.json<SuccessResponse>({ success: true }, { status: 409 });
    // iOS's own words when the backend gives no reason.
    return routeError(err, type === "event" ? "Couldn't join the event. Please try again." : "Couldn't join the club. Please try again.");
  }
}
