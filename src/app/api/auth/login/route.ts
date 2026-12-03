import { type NextRequest, NextResponse } from "next/server";
import { parseBody } from "~/lib/http/route-helpers";
import { CognitoError, cognitoInitiateAuth } from "~/lib/auth/cognito";
import { openSession } from "~/lib/auth/session";
import { rateLimit } from "~/lib/http/rate-limit";
import { loginSchema } from "~/lib/app-api/schemas/auth";
import type { SignInResponse } from "~/lib/app-api/types/auth";
import type { ErrorResponse } from "~/lib/app-api/types/common";

/** Signs in with email and password. The session goes into httpOnly cookies; the body only says who. */
export async function POST(req: NextRequest) {
  const limited = rateLimit(req, "auth:login", 5);
  if (limited) return limited;

  try {
    const parsed = await parseBody(req, loginSchema);
    if (parsed.error) return parsed.error;
    const { email, password } = parsed.data;

    const session = await openSession(await cognitoInitiateAuth(email, password));
    if (!session) return NextResponse.json<ErrorResponse>({ error: "Login failed" }, { status: 500 });

    const res = NextResponse.json<SignInResponse>({ success: true, user: session.user });
    session.setCookies(res.cookies);
    return res;
  } catch (err) {
    const code = err instanceof CognitoError ? err.code : undefined;
    const message =
      code === "NotAuthorizedException"
        ? "Incorrect email or password"
        : err instanceof Error
          ? err.message
          : "Login failed";
    return NextResponse.json<ErrorResponse>({ error: message, code }, { status: 400 });
  }
}
