import { NextResponse } from "next/server";
import { defineRoute } from "~/lib/http/defineRoute";
import { profileSchema } from "~/lib/app-api/schemas/auth";
import type { SuccessResponse } from "~/lib/app-api/types/common";

/** Creates the signed-in person's profile (addBasicInfo). One that already exists counts as saved. */
export const POST = defineRoute({
  rateLimit: { key: "users:me:profile", perMinute: 10 },
  auth: "user",
  body: profileSchema,
  async handler({ api, body }) {
    await api.users.addBasicInfo(body);
    return NextResponse.json<SuccessResponse>({ success: true });
  },
  errors: { fallback: "Failed to create profile", forwardMessage: false, conflictIsSuccess: true },
});
