import { type NextRequest, NextResponse } from "next/server";
import { userApi } from "~/lib/api";
import { parseBody, routeError } from "~/lib/api-helpers";
import type { ConfirmArrivalResponse, ErrorResponse } from "~/lib/app-api/types";
import { ARRIVAL_RADIUS_METERS, haversineMeters } from "~/lib/event-join/arrival";
import { rateLimit } from "~/lib/rate-limit";
import { confirmArrivalSchema } from "~/lib/schemas";

// Check-in at the venue (iOS ArrivalCheck). The distance from the browser's position is measured here
// against the event's own location, so the browser never needs the exact venue coordinates.
export async function POST(req: NextRequest) {
  // Everyone at a venue may share one IP, so the tight limit is per person.
  const flooded = rateLimit(req, "confirm-arrival:ip", 200);
  if (flooded) return flooded;

  const auth = await userApi(req);
  if (auth.error) return auth.error;

  const limited = rateLimit(req, `confirm-arrival:${auth.user.username}`, 10);
  if (limited) return limited;

  const parsed = await parseBody(req, confirmArrivalSchema);
  if (parsed.error) return parsed.error;
  const { postId, latitude, longitude } = parsed.data;

  try {
    const post = await auth.api.posts.getPostById(postId);
    // Only a participant of a check-in event learns how far away the venue is.
    if (post.currentUserStatus !== "PARTICIPATING" || !post.needsLocationalConfirmation) {
      return NextResponse.json<ErrorResponse>({ error: "Couldn't confirm your arrival. Please try again." }, { status: 403 });
    }
    const meters = Math.round(haversineMeters(latitude, longitude, post.location.latitude, post.location.longitude));
    if (meters > ARRIVAL_RADIUS_METERS) {
      return NextResponse.json<ConfirmArrivalResponse>({ success: false, result: "tooFar", meters });
    }
    await auth.api.posts.sendUserArrival(postId);
    return NextResponse.json<ConfirmArrivalResponse>({ success: true, result: "confirmed" });
  } catch (err) {
    return routeError(err, "Couldn't confirm your arrival. Please try again.", { forwardMessage: false });
  }
}
