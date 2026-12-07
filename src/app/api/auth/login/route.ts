import { NextResponse } from "next/server";
import { loginRefusal } from "~/features/auth/logic/cognito-errors";
import { refusedOrThrow } from "~/features/auth/server/refusal";
import { cognitoInitiateAuth } from "~/lib/auth/cognito";
import { openSession } from "~/lib/auth/session";
import { defineRoute } from "~/lib/http/defineRoute";
import { loginSchema } from "~/lib/app-api/schemas/auth";
import type { SignInResponse } from "~/lib/app-api/types/auth";
import type { ErrorResponse } from "~/lib/app-api/types/common";

/**
 * Signs in with email and password. The session goes into httpOnly cookies; the body only says who.
 *
 * Straight to Cognito, not through the backend's `/cognito/login` (ticket 0.2, kept in 1.1 by the
 * owner's decision of 2026-12-07). The trade-off, in full: the password never enters a URL and we
 * get real Cognito error codes, but the backend's own ban check does not run, so a banned account
 * signs in here and is refused by the first backend call that enforces it. Backend ticket B7 is
 * what would move this onto `/cognito/login`; ticket 1.6 shows the block when it arrives.
 */
export const POST = defineRoute({
  rateLimit: { key: "auth:login", perMinute: 5 },
  auth: "none",
  body: loginSchema,
  async handler({ body }) {
    let tokens: Awaited<ReturnType<typeof cognitoInitiateAuth>>;
    try {
      tokens = await cognitoInitiateAuth(body.email, body.password);
    } catch (err) {
      // An unconfirmed account comes back with next: "verify"; a disabled one with UserDisabled.
      return refusedOrThrow(err, loginRefusal, "Login failed");
    }

    const session = await openSession(tokens);
    if (!session) return NextResponse.json<ErrorResponse>({ error: "Login failed" }, { status: 500 });

    const res = NextResponse.json<SignInResponse>({ success: true, user: session.user });
    session.setCookies(res.cookies);
    return res;
  },
  errors: { fallback: "Login failed", forwardMessage: false },
});
