import { NextResponse } from "next/server";
import { CognitoError, cognitoInitiateAuth } from "~/lib/auth/cognito";
import { openSession } from "~/lib/auth/session";
import { defineRoute } from "~/lib/http/defineRoute";
import { loginSchema } from "~/lib/app-api/schemas/auth";
import type { SignInResponse } from "~/lib/app-api/types/auth";
import type { ErrorResponse } from "~/lib/app-api/types/common";

/** Signs in with email and password. The session goes into httpOnly cookies; the body only says who. */
export const POST = defineRoute({
  rateLimit: { key: "auth:login", perMinute: 5 },
  auth: "none",
  body: loginSchema,
  async handler({ body }) {
    let tokens: Awaited<ReturnType<typeof cognitoInitiateAuth>>;
    try {
      tokens = await cognitoInitiateAuth(body.email, body.password);
    } catch (err) {
      if (!(err instanceof CognitoError)) throw err;
      // The sign-in modal branches on the code (UserNotConfirmedException).
      const error = err.code === "NotAuthorizedException" ? "Incorrect email or password" : err.message;
      return NextResponse.json<ErrorResponse>({ error, code: err.code }, { status: 400 });
    }

    const session = await openSession(tokens);
    if (!session) return NextResponse.json<ErrorResponse>({ error: "Login failed" }, { status: 500 });

    const res = NextResponse.json<SignInResponse>({ success: true, user: session.user });
    session.setCookies(res.cookies);
    return res;
  },
  errors: { fallback: "Login failed", forwardMessage: false },
});
