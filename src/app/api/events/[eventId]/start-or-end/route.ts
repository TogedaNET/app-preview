import { NextResponse } from "next/server";
import { TogedaApiError } from "~/lib/api/errors";
import { defineRoute } from "~/lib/http/defineRoute";
import { routeError } from "~/lib/http/route-helpers";
import { eventIdParams } from "~/lib/validation/params";
import { eventHostSchema } from "~/lib/app-api/schemas/events";
import type { ErrorResponse, SuccessResponse } from "~/lib/app-api/types/common";
import { viewerOwnsEvent } from "~/features/events/server/host-gate";

// The owner starting or ending their event. This route checks they own it before asking.
export const POST = defineRoute({
  rateLimit: { key: "events:start-or-end", perMinute: 10 },
  auth: "user",
  params: eventIdParams,
  body: eventHostSchema,
  async handler({ api, params, body, req, user }) {
    // The backend is expected to refuse a non-owner too, but that is unconfirmed (QA-FINDINGS
    // 21.1), and this call cannot be taken back. 404, not 403: a stranger guessing ids learns
    // nothing about which events exist.
    if (!(await viewerOwnsEvent(api, params.eventId, user.username))) {
      return NextResponse.json<ErrorResponse>({ error: "Not found" }, { status: 404 });
    }
    try {
      await api.posts.startOrEndPost(params.eventId, { action: body.action });
    } catch (err) {
      // A network failure goes on to defineRoute, which logs it.
      if (!(err instanceof TogedaApiError)) throw err;
      // The fallback names the action, which the shared one below can't. `blockedBy` has to be
      // passed by hand here: `defineRoute` gives it to every other route, but this is the only
      // one that answers `routeError` itself, and without it an account block refused on this
      // call would never write the case cookie or clear the session, leaving `/blocked` empty.
      return routeError(err, body.action === "START" ? "Couldn't start the event" : "Couldn't stop the event", {
        forwardMessage: true,
        blockedBy: { cookies: req.cookies, userId: user.username },
      });
    }
    return NextResponse.json<SuccessResponse>({ success: true });
  },
  errors: { fallback: "Couldn't start or stop the event", forwardMessage: true },
});
