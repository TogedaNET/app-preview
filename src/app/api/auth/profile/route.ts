import { type NextRequest, NextResponse } from "next/server";
import { userApi } from "~/lib/api";
import { isConflict } from "~/lib/api/errors";
import { parseBody, routeError } from "~/lib/http/route-helpers";
import type { SuccessResponse } from "~/lib/app-api/types/common";
import { profileSchema } from "~/lib/app-api/schemas/auth";

export async function POST(req: NextRequest) {
  const auth = await userApi(req);
  if (auth.error) return auth.error;

  const parsed = await parseBody(req, profileSchema);
  if (parsed.error) return parsed.error;

  try {
    await auth.api.users.addBasicInfo(parsed.data);
    return NextResponse.json<SuccessResponse>({ success: true });
  } catch (err) {
    // The profile already exists: treat it as saved.
    if (isConflict(err)) return NextResponse.json<SuccessResponse>({ success: true });
    return routeError(err, "Failed to create profile", { forwardMessage: false });
  }
}
