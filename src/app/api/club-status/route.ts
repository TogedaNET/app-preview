import { type NextRequest, NextResponse } from "next/server";
import { userApi } from "~/lib/api";
import { parseParams, routeError } from "~/lib/api-helpers";
import type { ClubStatusResponse } from "~/lib/app-api/types";
import { clubIdParamSchema } from "~/lib/schemas";

export async function GET(req: NextRequest) {
  const auth = await userApi(req);
  if (auth.error) return auth.error;

  const params = parseParams(new URL(req.url).searchParams, clubIdParamSchema);
  if (params.error) return params.error;

  try {
    const club = await auth.api.clubs.getClubById(params.data.clubId);
    return NextResponse.json<ClubStatusResponse>({
      // The spec requires currentUserStatus, but this route has always defaulted it.
      currentUserStatus: club.currentUserStatus ?? "NONE",
      currentUserRole: club.currentUserRole ?? "NORMAL",
    });
  } catch (err) {
    return routeError(err, "Failed to fetch status", { forwardMessage: false });
  }
}
