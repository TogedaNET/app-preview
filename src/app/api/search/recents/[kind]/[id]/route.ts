import { NextResponse } from "next/server";
import { clubSnapshot, eventSnapshot, userSnapshot } from "~/features/search/logic/dto";
import type { TogedaApi } from "~/lib/api";
import { recentTargetParams } from "~/lib/app-api/schemas/search";
import type { ErrorResponse } from "~/lib/app-api/types/common";
import type { RecentSnapshot } from "~/lib/app-api/types/search";
import { defineRoute } from "~/lib/http/defineRoute";

/**
 * The thing a recent search points at, as it is now (iOS `RecentSearchesViewModel.open`).
 *
 * Opening a recent re-reads it first, so something that has been deleted is caught here — dropped
 * from the list with "no longer available" — instead of opening a page that cannot load. The
 * browser tells the two cases apart by the status: a 404 means gone, anything else means try again.
 *
 * It answers the five fields a recent remembers and nothing else, so a "does this still exist"
 * check cannot be used to read a whole event, club or person by id.
 */
export const GET = defineRoute({
  // Opening a recent is one tap, and the list holds ten per segment.
  rateLimit: { key: "search:recent", perMinute: 30 },
  auth: "user",
  params: recentTargetParams,
  async handler({ api, params }) {
    const snapshot = await read(api, params);
    // A deleted account answers 200 with `isDeleted`, so the route turns it into the same 404 the
    // browser already acts on (iOS checks `info.isDeleted` for exactly this reason).
    if (!snapshot) return NextResponse.json<ErrorResponse>({ error: "This is no longer available" }, { status: 404 });
    return NextResponse.json<RecentSnapshot>(snapshot);
  },
  // The backend's 404 passes straight through, which is the answer that matters here.
  errors: { fallback: "Couldn't open this", forwardMessage: false },
});

/** The snapshot, or null when the thing exists but counts as gone. */
async function read(api: TogedaApi, params: { kind: "event" | "user" | "club"; id: string }): Promise<RecentSnapshot | null> {
  switch (params.kind) {
    case "event":
      return eventSnapshot(await api.posts.getPostById(params.id));
    case "club":
      return clubSnapshot(await api.clubs.getClubById(params.id));
    case "user": {
      const user = await api.users.getUserInfo(params.id);
      return user.isDeleted ? null : userSnapshot(user);
    }
  }
}
