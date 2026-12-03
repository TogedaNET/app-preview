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
  async handler({ api, params, body }) {
    try {
      await api.posts.startOrEndPost(params.eventId, { action: body.action });
    } catch (err) {
      // A network failure goes on to defineRoute, which logs it.
      if (!(err instanceof TogedaApiError)) throw err;
      // The fallback names the action, which the shared one below can't.
      return routeError(err, body.action === "START" ? "Couldn't start the event" : "Couldn't stop the event", {
        forwardMessage: true,
      });
    }
    return NextResponse.json<SuccessResponse>({ success: true });
  },
  errors: { fallback: "Couldn't start or stop the event", forwardMessage: true },
});
