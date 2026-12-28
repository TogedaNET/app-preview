import { NextResponse } from "next/server";
import { defineRoute } from "~/lib/http/defineRoute";
import { checkInSchema } from "~/lib/app-api/schemas/events";
import type { ParticipantRowResponse } from "~/lib/app-api/types/events";
import { toParticipantRow } from "~/features/events/logic/participant-row";
import { readPeopleContext } from "~/features/events/server/people";
import { eventParticipantParams } from "~/lib/validation/params";

/**
 * Checking in the people on one participant's tickets, from the tickets sheet
 * (`ParticipantTicketsSheet.swift:257-288`). The backend answers that participant's updated row,
 * which replaces the row in every list the browser is holding.
 *
 * Only a host or co-host can get here, so the row goes back with its tickets; the shaping still runs
 * through the same rule, so a backend that one day let a participant check themselves in would not
 * suddenly hand them someone else's data.
 */
export const POST = defineRoute({
  rateLimit: { key: "events:participant-check-in", perMinute: 30 },
  auth: "user",
  params: eventParticipantParams,
  body: checkInSchema,
  async handler({ api, params, body, user }) {
    const [context, updated] = await Promise.all([
      readPeopleContext(api, user.username, params.eventId),
      api.posts.updateParticipantArrivals(params.eventId, params.userId, body),
    ]);
    return NextResponse.json<ParticipantRowResponse>(toParticipantRow(updated, context.viewer));
  },
  errors: { fallback: "Couldn't check them in.", forwardMessage: true },
});
