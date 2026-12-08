import { NextResponse } from "next/server";
import { defineRoute } from "~/lib/http/defineRoute";
import { privacySchema } from "~/lib/app-api/schemas/users";
import type { SuccessResponse } from "~/lib/app-api/types/common";

/**
 * Who can see the person's events and clubs (iOS `UserPrivacyView.swift:173-179`). Both flags always
 * travel together, as iOS sends them, so a partial write is impossible even though the spec marks
 * each query parameter optional.
 */
export const PATCH = defineRoute({
  rateLimit: { key: "users:me:privacy", perMinute: 20 },
  auth: "user",
  body: privacySchema,
  async handler({ api, body }) {
    await api.users.updatePrivacy(body);
    return NextResponse.json<SuccessResponse>({ success: true });
  },
  // Not written for this person: it is about our own request shape.
  errors: { fallback: "Couldn't save your privacy settings. Please try again.", forwardMessage: false },
});
