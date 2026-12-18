import { NextResponse } from "next/server";
import { TogedaApiError } from "~/lib/api/errors";
import { defineRoute } from "~/lib/http/defineRoute";
import { routeError } from "~/lib/http/route-helpers";
import { eventIdParams } from "~/lib/validation/params";
import { eventHostSchema } from "~/lib/app-api/schemas/events";
import type { SuccessResponse } from "~/lib/app-api/types/common";

// The host starting or ending their event. The backend checks that the caller owns it.
export const POST = defineRoute({
  rateLimit: { key: "events:start-or-end", perMinute: 10 },
  auth: "user",
  params: eventIdParams,
  body: eventHostSchema,
  async handler({ api, params, body, req, user }) {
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
