import { type NextRequest, NextResponse } from "next/server";
import { env } from "~/env.js";
import { publicApi } from "~/lib/api";
import { openSession } from "~/lib/auth/session";
import { parseBody, routeError } from "~/lib/http/route-helpers";
import type { SignInResponse } from "~/lib/app-api/types/auth";
import type { ErrorResponse } from "~/lib/app-api/types/common";
import { googleAuthSchema } from "~/lib/app-api/schemas/auth";

interface GoogleTokenResponse {
  id_token?: string;
  error?: string;
  error_description?: string;
}

/** Google's popup code → an id_token → the backend's googleSignIn. The session goes into httpOnly cookies. */
export async function POST(req: NextRequest) {
  try {
    const parsed = await parseBody(req, googleAuthSchema);
    if (parsed.error) return parsed.error;
    const { code } = parsed.data;

    if (!env.GOOGLE_CLIENT_SECRET || !env.NEXT_PUBLIC_GOOGLE_CLIENT_ID) {
      return NextResponse.json({ error: "Google OAuth not configured" }, { status: 503 });
    }

    // Exchange the authorization code for an id_token
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: env.NEXT_PUBLIC_GOOGLE_CLIENT_ID,
        client_secret: env.GOOGLE_CLIENT_SECRET,
        redirect_uri: "postmessage",
        grant_type: "authorization_code",
      }),
    });

    const tokenData = (await tokenRes.json()) as GoogleTokenResponse;

    if (!tokenRes.ok || !tokenData.id_token) {
      return NextResponse.json(
        { error: "Failed to exchange Google code" },
        { status: 400 }
      );
    }

    // Pass the Google id_token to our backend
    const data = await publicApi().cognito.googleSignIn(tokenData.id_token);
    const session = await openSession({ accessToken: data.accessToken, refreshToken: data.refreshToken });
    if (!session) return NextResponse.json<ErrorResponse>({ error: "Google sign-in failed" }, { status: 500 });

    const res = NextResponse.json<SignInResponse>({ success: true, user: session.user });
    session.setCookies(res.cookies);
    return res;
  } catch (err) {
    return routeError(err, "Google sign-in failed", { forwardMessage: false });
  }
}
