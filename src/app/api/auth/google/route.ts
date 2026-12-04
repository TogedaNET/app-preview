import { type NextRequest, NextResponse } from "next/server";
import { env } from "~/env.js";
import { publicApi } from "~/lib/api";
import { parseBody, routeError } from "~/lib/http/route-helpers";
import type { TokenResponse } from "~/lib/app-api/types/auth";
import { googleAuthSchema } from "~/lib/app-api/schemas/auth";

interface GoogleTokenResponse {
  id_token?: string;
  error?: string;
  error_description?: string;
}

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
    const res = NextResponse.json<TokenResponse>({ token: data.accessToken });
    if (data.refreshToken) {
      res.cookies.set("togeda_refresh", data.refreshToken, {
        httpOnly: true,
        sameSite: "lax",
        path: "/api/auth",
        secure: process.env.NODE_ENV === "production",
        maxAge: 60 * 60 * 24 * 400,
      });
    }
    return res;
  } catch (err) {
    return routeError(err, "Google sign-in failed", { forwardMessage: false });
  }
}
