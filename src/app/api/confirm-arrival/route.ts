import { type NextRequest, NextResponse } from "next/server";
import { userApi } from "~/lib/api";
import { parseBody, routeError } from "~/lib/api-helpers";
import type { SuccessResponse } from "~/lib/app-api/types";
import { confirmArrivalSchema } from "~/lib/schemas";

export async function POST(req: NextRequest) {
  const auth = await userApi(req);
  if (auth.error) return auth.error;

  const parsed = await parseBody(req, confirmArrivalSchema);
  if (parsed.error) return parsed.error;

  try {
    await auth.api.posts.sendUserArrival(parsed.data.postId);
    return NextResponse.json<SuccessResponse>({ success: true });
  } catch (err) {
    return routeError(err, "Failed to confirm arrival");
  }
}
