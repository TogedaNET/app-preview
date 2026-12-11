import { NextResponse } from "next/server";
import { defineRoute } from "~/lib/http/defineRoute";
import { userIdSchema } from "~/lib/app-api/schemas/users";
import type { SuccessResponse } from "~/lib/app-api/types/common";

/**
 * Blocking someone (ticket 1.9, iOS `UserProfileView.swift:536-566`).
 *
 * `reason` and `blockedUntil` exist on the operation for Togeda's own staff tooling; a person
 * blocking another person sends neither, as iOS doesn't. Unblocking lives in settings, where the
 * list of blocked people is (1.10).
 */
export const POST = defineRoute({
  rateLimit: { key: "users:block", perMinute: 10 },
  auth: "user",
  params: userIdSchema,
  async handler({ api, params }) {
    await api.users.blockUser(params.userId);
    return NextResponse.json<SuccessResponse>({ success: true });
  },
  // Already blocked is the state the person wanted.
  errors: { fallback: "Couldn't block them. Please try again.", forwardMessage: false, conflictIsSuccess: true },
});
