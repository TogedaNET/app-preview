import { type NextRequest, NextResponse } from "next/server";
import { userApi } from "~/lib/api";
import { parseParams, routeError } from "~/lib/http/route-helpers";
import type { EventStatusResponse } from "~/lib/app-api/types/events";
import { toEventViewer } from "~/features/event-join/logic/viewer";
import { rateLimit } from "~/lib/http/rate-limit";
import { postIdParamSchema } from "~/lib/validation/params";

// The event as the viewer sees it. The join sheet reloads it after every action and on focus.
export async function GET(req: NextRequest) {
  // Everyone at an event may share one IP, so the tight limit is per person.
  const flooded = rateLimit(req, "event-status:ip", 300);
  if (flooded) return flooded;

  const auth = await userApi(req);
  if (auth.error) return auth.error;

  const limited = rateLimit(req, `event-status:${auth.user.username}`, 60);
  if (limited) return limited;

  const params = parseParams(new URL(req.url).searchParams, postIdParamSchema);
  if (params.error) return params.error;

  try {
    const post = await auth.api.posts.getPostById(params.data.postId);
    // The removed caption names the club when the club banned them (EventView.bottomBar).
    let clubBanned = false;
    if (post.bannedForCurrentUser === true && post.clubId) {
      clubBanned = await auth.api.clubs
        .getClubById(post.clubId)
        .then((club) => club.bannedForCurrentUser === true)
        .catch(() => false);
    }
    return NextResponse.json<EventStatusResponse>({
      // The spec requires currentUserStatus, but this route has always defaulted it.
      currentUserStatus: post.currentUserStatus ?? "NONE",
      currentUserRole: post.currentUserRole ?? "NORMAL",
      currentUserArrivalStatus: post.currentUserArrivalStatus ?? "NONE",
      event: toEventViewer(post, auth.user.username, clubBanned),
    });
  } catch (err) {
    return routeError(err, "Failed to fetch status", { forwardMessage: false });
  }
}
