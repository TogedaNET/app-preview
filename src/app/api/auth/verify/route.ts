import { type NextRequest, NextResponse } from "next/server";
import { parseBody } from "~/lib/http/route-helpers";
import { cognitoConfirmSignUp, cognitoInitiateAuth } from "~/lib/auth/cognito";
import { openSession } from "~/lib/auth/session";
import { rateLimit } from "~/lib/http/rate-limit";
import { verifySchema } from "~/lib/app-api/schemas/auth";
import type { VerifyResponse } from "~/lib/app-api/types/auth";

export async function POST(req: NextRequest) {
  const limited = rateLimit(req, "auth:verify", 5);
  if (limited) return limited;

  try {
    const parsed = await parseBody(req, verifySchema);
    if (parsed.error) return parsed.error;
    const { email, password, code } = parsed.data;

    try {
      await cognitoConfirmSignUp(email, code);
    } catch (err) {
      const error = err as NodeJS.ErrnoException & { message: string };
      return NextResponse.json(
        { error: error.message, code: error.code ?? "UnknownError" },
        { status: 400 }
      );
    }

    // If password was provided (same-session flow), sign in after confirmation: the full session,
    // refresh cookie included.
    if (password) {
      let session: Awaited<ReturnType<typeof openSession>>;
      try {
        session = await openSession(await cognitoInitiateAuth(email, password));
      } catch (err) {
        const error = err as Error;
        return NextResponse.json({ error: error.message }, { status: 400 });
      }
      if (!session) return NextResponse.json({ error: "Sign-in failed" }, { status: 500 });
      const res = NextResponse.json<VerifyResponse>({ success: true, user: session.user });
      session.setCookies(res.cookies);
      return res;
    }

    // No password: confirmed, and the person signs in themselves.
    return NextResponse.json<VerifyResponse>({ success: true, user: null });
  } catch (err) {
    const error = err as Error;
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
}
