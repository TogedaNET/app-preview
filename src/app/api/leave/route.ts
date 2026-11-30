import { type NextRequest, NextResponse } from "next/server";
import { userApi } from "~/lib/api";
import { parseBody, routeError } from "~/lib/api-helpers";
import type { SuccessResponse } from "~/lib/app-api/types";
import { rateLimit } from "~/lib/rate-limit";
import { leaveSchema } from "~/lib/schemas";

export async function POST(req: NextRequest) {
  const limited = rateLimit(req, "leave:post", 10);
  if (limited) return limited;

  const auth = await userApi(req);
  if (auth.error) return auth.error;

  const parsed = await parseBody(req, leaveSchema);
  if (parsed.error) return parsed.error;
  const { type, id } = parsed.data;

  try {
    if (type === "event") await auth.api.posts.leavePost(id);
    else await auth.api.clubs.leaveClub(id);
    return NextResponse.json<SuccessResponse>({ success: true });
  } catch (err) {
    return routeError(err, "Failed to leave");
  }
}
