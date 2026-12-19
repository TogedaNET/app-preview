import { NextResponse } from "next/server";
import { TogedaApiError } from "~/lib/api/errors";
import { defineRoute } from "~/lib/http/defineRoute";
import { eventIdParams } from "~/lib/validation/params";
import { chatPermissionsSchema } from "~/lib/app-api/schemas/events";
import type { ErrorResponse, SuccessResponse } from "~/lib/app-api/types/common";
import { viewerManagesChatPermissions } from "~/features/events/server/host-gate";

/**
 * Asking for "Needs approval" while the backend has share approval switched off answers 503
 * (`APIClient.swift:994-1003`). iOS turns that one case into its own sentence instead of the outage
 * banner, because the person can act on it: they pick another option.
 */
const SHARE_APPROVAL_UNAVAILABLE = "Share approval isn't available yet. Choose another option.";

/**
 * The event chat's write access and share permission — the one thing the host can still change once
 * the event has ended (iOS `EndedEventChatPermissionView`).
 *
 * The body carries **only what changed**: the backend leaves a missing field as it is, and the schema
 * refuses a body with neither, so a Save that changed nothing cannot reach it.
 *
 * The answer carries nothing about the event, so nothing leaks here — but the call *writes*, and
 * who may make it was left to the backend on an assumption nobody has checked (QA-FINDINGS 21.1),
 * so the route now reads the event and decides for itself.
 */
export const PATCH = defineRoute({
  rateLimit: { key: "events:chat-permissions", perMinute: 20 },
  auth: "user",
  params: eventIdParams,
  body: chatPermissionsSchema,
  async handler({ api, params, body, user }) {
    // The backend is expected to refuse a non-owner too, but that is unconfirmed (QA-FINDINGS
    // 21.1), and this call cannot be taken back. 404, not 403: a stranger guessing ids learns
    // nothing about which events exist.
    if (!(await viewerManagesChatPermissions(api, params.eventId, user.username))) {
      return NextResponse.json<ErrorResponse>({ error: "Not found" }, { status: 404 });
    }
    try {
      await api.posts.updateChatPermission(params.eventId, body);
    } catch (err) {
      // Only this one case is answered here. Everything else is rethrown so `defineRoute` maps it
      // with `blockedBy` in hand — a block refused on this call must still reach `/blocked`.
      if (err instanceof TogedaApiError && err.status === 503 && body.chatSharePermission === "REQUIRES_APPROVAL") {
        return NextResponse.json<ErrorResponse>({ error: SHARE_APPROVAL_UNAVAILABLE }, { status: 503 });
      }
      throw err;
    }
    return NextResponse.json<SuccessResponse>({ success: true });
  },
  errors: {
    // iOS's own words for a failed save (`EventChatPermissionView.swift:236`). The backend's message
    // here is about the call, not written for the host.
    fallback: "Couldn't save the chat permissions. Please try again.",
    forwardMessage: false,
  },
});
