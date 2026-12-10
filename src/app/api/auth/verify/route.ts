import { NextResponse } from "next/server";
import { verifyRefusal, loginRefusal } from "~/features/auth/logic/cognito-errors";
import { setEmailChoiceCookie } from "~/features/auth/server/email-choice";
import { refusedOrThrow } from "~/features/auth/server/refusal";
import { cognitoConfirmSignUp, cognitoInitiateAuth } from "~/lib/auth/cognito";
import { recordSignIn } from "~/lib/auth/block-case";
import { openSession } from "~/lib/auth/session";
import { defineRoute } from "~/lib/http/defineRoute";
import { verifySchema } from "~/lib/app-api/schemas/auth";
import type { VerifyResponse } from "~/lib/app-api/types/auth";
import type { ErrorResponse } from "~/lib/app-api/types/common";

/**
 * Confirms the emailed code and, when the password came with it, signs in in the same step — as iOS
 * does (`RegistrationCodeView.swift:94-113`).
 *
 * This is also where the email-updates choice is stored, at exactly the point iOS stores it
 * (`:105`): after the sign-in succeeds, keyed to the account that signed in. Onboarding reads it
 * back and clears it.
 */
export const POST = defineRoute({
  rateLimit: { key: "auth:verify", perMinute: 5 },
  auth: "none",
  body: verifySchema,
  async handler({ body }) {
    const { email, password, code, subToEmail } = body;
    try {
      await cognitoConfirmSignUp(email, code);
    } catch (err) {
      return refusedOrThrow(err, verifyRefusal, "Verification failed");
    }

    // No password: confirmed, and the person signs in themselves.
    if (!password) return NextResponse.json<VerifyResponse>({ success: true, user: null });

    // Same-session flow: sign in after confirmation, the full session with its refresh cookie.
    let tokens: Awaited<ReturnType<typeof cognitoInitiateAuth>>;
    try {
      tokens = await cognitoInitiateAuth(email, password);
    } catch (err) {
      return refusedOrThrow(err, loginRefusal, "Verification failed");
    }
    const session = await openSession(tokens);
    if (!session) return NextResponse.json<ErrorResponse>({ error: "Sign-in failed" }, { status: 500 });

    const res = NextResponse.json<VerifyResponse>({ success: true, user: session.user });
    session.setCookies(res.cookies);
    // A different person may be at the keyboard, so the previous one's block case must not
    // linger (ticket 1.6, iOS `AuthService.swift:251`). The email they signed in with stays,
    // so an appeal they have to make later still carries one.
    recordSignIn(res.cookies, body.email);
    // Only when the Register page actually sent a choice. An unconfirmed account arriving from
    // Login sends none, so it stays unsubscribed, as iOS's default parameter does
    // (`RegistrationCodeView.swift:21-22`).
    if (subToEmail !== undefined) {
      setEmailChoiceCookie(res.cookies, { userId: session.user.id, subscribed: subToEmail });
    }
    return res;
  },
  errors: { fallback: "Verification failed", forwardMessage: false },
});
