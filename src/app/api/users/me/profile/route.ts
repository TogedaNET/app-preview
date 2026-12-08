import { NextResponse } from "next/server";
import { emailSubscriptionFor } from "~/features/auth/logic/email-subscription";
import {
  clearEmailChoiceCookie,
  EMAIL_CHOICE_COOKIE,
  readEmailChoiceCookie,
} from "~/features/auth/server/email-choice";
import { clearAppleNameCookie } from "~/features/auth/server/apple-name";
import { defineRoute } from "~/lib/http/defineRoute";
import { profileRequestSchema } from "~/lib/app-api/schemas/auth";
import type { SuccessResponse } from "~/lib/app-api/types/common";

/**
 * Creates the signed-in person's profile (addBasicInfo). One that already exists counts as saved.
 *
 * `subToEmail` is **not** taken from the body. The browser chose it on the Register screen, and the
 * server wrote that choice to an httpOnly cookie once the sign-in succeeded; here it is read back
 * for the account that is actually signed in, as iOS reads its keychain item
 * (`RegistrationViewModel.swift:218-239`). A consent record the client could assert in a request
 * body would be worth nothing. No cookie, another account's cookie, or a tampered one all mean
 * unsubscribed (`logic/email-subscription.ts`, iOS's four test cases).
 *
 * The name Apple returned on a first sign-in travels the same way, and `/onboarding` has already
 * read it to fill in step 1 (ticket 1.5). This route only clears it: a name, unlike consent, is the
 * person's to state, and what they left in the field is what gets validated and saved.
 */
export const POST = defineRoute({
  rateLimit: { key: "users:me:profile", perMinute: 10 },
  auth: "user",
  body: profileRequestSchema,
  async handler({ api, body, req, user }) {
    const choice = readEmailChoiceCookie(req.cookies.get(EMAIL_CHOICE_COOKIE)?.value);
    await api.users.addBasicInfo({ ...body, subToEmail: emailSubscriptionFor(choice, user.username) });
    const res = NextResponse.json<SuccessResponse>({ success: true });
    // Used, so it goes, whatever it said: the choice belongs to this one profile creation.
    clearEmailChoiceCookie(res.cookies);
    // Used or not, it belonged to this one profile creation.
    clearAppleNameCookie(res.cookies);
    return res;
  },
  errors: { fallback: "Failed to create profile", forwardMessage: false, conflictIsSuccess: true },
});
