import { type NextRequest, NextResponse } from "next/server";
import { userApi } from "~/lib/api";
import { isNotFound } from "~/lib/api/errors";
import { routeError } from "~/lib/http/route-helpers";
import type { MeNotFoundResponse, MeResponse } from "~/lib/app-api/types/auth";

export async function GET(req: NextRequest) {
  const auth = await userApi(req);
  if (auth.error) return auth.error;

  try {
    const user = await auth.api.users.getUserInfo(auth.user.sub);
    return NextResponse.json<MeResponse>(user);
  } catch (err) {
    if (isNotFound(err)) {
      return NextResponse.json<MeNotFoundResponse>(
        { error: "Not found", needsProfile: true },
        { status: 404 },
      );
    }
    return routeError(err, "Failed to fetch user", { forwardMessage: false });
  }
}
