import { NextResponse } from "next/server";
import { z } from "zod";
import { env } from "~/env.js";
import { readBlockCase, recordSignIn } from "~/lib/auth/block-case";
import { openSession } from "~/lib/auth/session";
import { defineRoute } from "~/lib/http/defineRoute";
import { googleAuthSchema } from "~/lib/app-api/schemas/auth";
import type { SignInResponse } from "~/lib/app-api/types/auth";
import type { ErrorResponse } from "~/lib/app-api/types/common";

// Google's token endpoint answer; only the id_token matters here.
const googleTokenSchema = z.object({ id_token: z.string().min(1) });

/** Google's popup code → an id_token → the backend's googleSignIn. The session goes into httpOnly cookies. */
export const POST = defineRoute({
  rateLimit: { key: "auth:google", perMinute: 10 },
  auth: "none",
  body: googleAuthSchema,
  async handler({ api, req, body }) {
    if (!env.GOOGLE_CLIENT_SECRET || !env.NEXT_PUBLIC_GOOGLE_CLIENT_ID) {
      return NextResponse.json<ErrorResponse>({ error: "Google OAuth not configured" }, { status: 503 });
    }

    // Google, not the Togeda backend, so it stays a plain fetch.
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code: body.code,
        client_id: env.NEXT_PUBLIC_GOOGLE_CLIENT_ID,
        client_secret: env.GOOGLE_CLIENT_SECRET,
        redirect_uri: "postmessage",
        grant_type: "authorization_code",
      }),
    });
    const token = googleTokenSchema.safeParse(await tokenRes.json().catch(() => null));
    if (!tokenRes.ok || !token.success) {
      return NextResponse.json<ErrorResponse>({ error: "Failed to exchange Google code" }, { status: 400 });
    }

    // The stored case, so an approved appeal and this sign-in reuse one case number. A 403 here is
    // the one web sign-in the backend can refuse with a block; defineRoute's error mapping records
    // it and signs out, exactly as it does for any other route (ticket 1.6).
    const data = await api.cognito.googleSignIn(token.data.id_token, readBlockCase(req.cookies)?.caseId);
    const session = await openSession({ accessToken: data.accessToken, refreshToken: data.refreshToken });
    if (!session) return NextResponse.json<ErrorResponse>({ error: "Google sign-in failed" }, { status: 500 });

    const res = NextResponse.json<SignInResponse>({ success: true, user: session.user });
    session.setCookies(res.cookies);
    // As above (ticket 1.6), but with no email to keep: we never decode Google's id_token, so the
    // previous person's case is simply dropped. /api/users/me fills the identity back in.
    recordSignIn(res.cookies, undefined);
    return res;
  },
  errors: { fallback: "Google sign-in failed", forwardMessage: false },
});
