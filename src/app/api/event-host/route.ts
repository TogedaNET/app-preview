import { type NextRequest, NextResponse } from "next/server";
import { userApi } from "~/lib/api";
import { parseBody, parseParams, routeError } from "~/lib/api-helpers";
import type { SuccessResponse } from "~/lib/app-api/types";
import { rateLimit } from "~/lib/rate-limit";
import { eventHostSchema, postIdParamSchema } from "~/lib/schemas";

// The host starting or ending their event. The backend checks that the caller owns it.
export async function POST(req: NextRequest) {
  const limited = rateLimit(req, "event-host:action", 10);
  if (limited) return limited;

  const auth = await userApi(req);
  if (auth.error) return auth.error;

  const parsed = await parseBody(req, eventHostSchema);
  if (parsed.error) return parsed.error;

  try {
    await auth.api.posts.startOrEndPost(parsed.data.postId, { action: parsed.data.action });
    return NextResponse.json<SuccessResponse>({ success: true });
  } catch (err) {
    return routeError(err, parsed.data.action === "START" ? "Couldn't start the event" : "Couldn't stop the event");
  }
}

// The host deleting their event. The backend refuses paid events with participants.
export async function DELETE(req: NextRequest) {
  const limited = rateLimit(req, "event-host:action", 10);
  if (limited) return limited;

  const auth = await userApi(req);
  if (auth.error) return auth.error;

  const params = parseParams(new URL(req.url).searchParams, postIdParamSchema);
  if (params.error) return params.error;

  try {
    await auth.api.posts.deletePost(params.data.postId);
    return NextResponse.json<SuccessResponse>({ success: true });
  } catch (err) {
    return routeError(err, "Couldn't delete the event");
  }
}
