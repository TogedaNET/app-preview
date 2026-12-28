import { NextResponse } from "next/server";
import { defineRoute } from "~/lib/http/defineRoute";
import type { SuccessResponse } from "~/lib/app-api/types/common";
import { eventIdParams } from "~/lib/validation/params";

/**
 * Apply No-Show: marks everyone the host left unmarked as a no-show
 * (`UsersListView.swift:505-520`). Once, after the event has ended; the host alone may, and the
 * backend decides. The screen's own guard is `noShowsApplied` from the participants list.
 */
export const POST = defineRoute({
  rateLimit: { key: "events:no-shows", perMinute: 5 },
  auth: "user",
  params: eventIdParams,
  async handler({ api, params }) {
    await api.posts.applyNoShows(params.eventId);
    return NextResponse.json<SuccessResponse>({ success: true });
  },
  errors: { fallback: "Couldn't apply the no-shows.", forwardMessage: true },
});
