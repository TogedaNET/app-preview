import { NextResponse } from "next/server";
import { defineRoute } from "~/lib/http/defineRoute";
import { blockedUserSchema } from "~/lib/app-api/schemas/users";
import type { SuccessResponse } from "~/lib/app-api/types/common";

/** Unblocks someone (iOS `BlockedUsersView.swift:47-56`, `removeBlock`). */
export const DELETE = defineRoute({
  rateLimit: { key: "users:me:blocked:remove", perMinute: 20 },
  auth: "user",
  params: blockedUserSchema,
  async handler({ api, params }) {
    await api.users.removeBlock(params.userId);
    return NextResponse.json<SuccessResponse>({ success: true });
  },
  // Already unblocked is the state the person wanted.
  errors: { fallback: "Couldn't unblock them. Please try again.", forwardMessage: false, conflictIsSuccess: true },
});
