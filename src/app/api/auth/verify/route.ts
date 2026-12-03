import { NextResponse } from "next/server";
import { CognitoError, cognitoConfirmSignUp, cognitoInitiateAuth } from "~/lib/auth/cognito";
import { openSession } from "~/lib/auth/session";
import { defineRoute } from "~/lib/http/defineRoute";
import { verifySchema } from "~/lib/app-api/schemas/auth";
import type { VerifyResponse } from "~/lib/app-api/types/auth";
import type { ErrorResponse } from "~/lib/app-api/types/common";

// Cognito's own words, until ticket 1.1 maps its codes to iOS's copy.
const refused = (err: CognitoError) =>
  NextResponse.json<ErrorResponse>({ error: err.message, code: err.code }, { status: 400 });

export const POST = defineRoute({
  rateLimit: { key: "auth:verify", perMinute: 5 },
  auth: "none",
  body: verifySchema,
  async handler({ body }) {
    const { email, password, code } = body;
    try {
      await cognitoConfirmSignUp(email, code);
    } catch (err) {
      if (err instanceof CognitoError) return refused(err);
      throw err;
    }

    // No password: confirmed, and the person signs in themselves.
    if (!password) return NextResponse.json<VerifyResponse>({ success: true, user: null });

    // Same-session flow: sign in after confirmation, the full session with its refresh cookie.
    let tokens: Awaited<ReturnType<typeof cognitoInitiateAuth>>;
    try {
      tokens = await cognitoInitiateAuth(email, password);
    } catch (err) {
      if (err instanceof CognitoError) return refused(err);
      throw err;
    }
    const session = await openSession(tokens);
    if (!session) return NextResponse.json<ErrorResponse>({ error: "Sign-in failed" }, { status: 500 });
    const res = NextResponse.json<VerifyResponse>({ success: true, user: session.user });
    session.setCookies(res.cookies);
    return res;
  },
  errors: { fallback: "Verification failed", forwardMessage: false },
});
