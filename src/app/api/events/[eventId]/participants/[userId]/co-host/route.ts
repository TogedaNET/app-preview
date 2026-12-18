import { NextResponse } from "next/server";
import { defineRoute } from "~/lib/http/defineRoute";
import type { SuccessResponse } from "~/lib/app-api/types/common";
import { eventParticipantParams } from "~/lib/validation/params";

/** Make a Co-Host (`UsersListView.swift:599-608`). The host alone may; the backend decides. */
export const POST = defineRoute({
  rateLimit: { key: "events:participant-co-host", perMinute: 15 },
  auth: "user",
  params: eventParticipantParams,
  async handler({ api, params }) {
    await api.posts.addCoHostRole(params.eventId, params.userId);
    return NextResponse.json<SuccessResponse>({ success: true });
  },
  errors: { fallback: "Couldn't make them a co-host.", forwardMessage: true },
});

/** Remove as a Co-Host (`UsersListView.swift:610-619`). */
export const DELETE = defineRoute({
  rateLimit: { key: "events:participant-co-host", perMinute: 15 },
  auth: "user",
  params: eventParticipantParams,
  async handler({ api, params }) {
    await api.posts.removeCoHostRole(params.eventId, params.userId);
    return NextResponse.json<SuccessResponse>({ success: true });
  },
  errors: { fallback: "Couldn't remove them as a co-host.", forwardMessage: true },
});
