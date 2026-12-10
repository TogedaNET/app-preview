import { NextResponse } from "next/server";
import { defineRoute } from "~/lib/http/defineRoute";
import { birthdaySchema } from "~/lib/app-api/schemas/users";
import type { BirthdayResponse } from "~/lib/app-api/types/users";

/**
 * The one-time birthday change (ticket 1.8, iOS `EditProfileBirthdayView.swift`).
 *
 * The rate limit is deliberately tight. This can only ever succeed once per account, so a person has
 * no reason to call it repeatedly and nothing is lost by refusing a flood.
 *
 * `success: false` is forwarded as-is rather than turned into an error: the backend declining
 * without raising is a real answer, and the form shows iOS's own retry copy for it
 * (`EditProfileBirthdayView.swift:160-164`). The age range is re-checked by `birthdaySchema`,
 * because a gate only the browser enforces is not a gate.
 */
export const PATCH = defineRoute({
  rateLimit: { key: "users:me:birthday", perMinute: 5 },
  auth: "user",
  body: birthdaySchema,
  async handler({ api, body }) {
    const res = await api.users.updateBirthday(body);
    return NextResponse.json<BirthdayResponse>({ success: res.success });
  },
  errors: { fallback: "We couldn't update your birthday. Please try again.", forwardMessage: false },
});
