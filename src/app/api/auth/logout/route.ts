import { NextResponse } from "next/server";
import { CognitoError, cognitoRevokeToken } from "~/lib/auth/cognito";
import { sessionCookies } from "~/lib/auth/cookies";
import { defineRoute } from "~/lib/http/defineRoute";
import { clientIp, hit } from "~/lib/http/rate-limit";
import type { SuccessResponse } from "~/lib/app-api/types/common";

/** Cognito RevokeToken calls per IP per minute. Over it the revoke is skipped; the cookies still go. */
const REVOKES_PER_MINUTE = 30;

/**
 * Signs out: revokes the refresh token with Cognito (best effort: a failure still signs out),
 * then deletes the session cookies, and the pre-0.2 one, with the attributes they were set with.
 */
export const POST = defineRoute({
  // Only a flood guard: the browser shows the person signed out whatever this answers, so a
  // refused sign-out would leave the cookies behind. The Cognito call has its own budget below.
  rateLimit: { key: "auth:logout", perMinute: 600 },
  auth: "none",
  async handler({ req }) {
    const refreshToken = req.cookies.get(sessionCookies.names.refresh)?.value;
    if (refreshToken && (await hit(`auth:logout:revoke:ip:${clientIp(req)}`, REVOKES_PER_MINUTE))) {
      try {
        await cognitoRevokeToken(refreshToken);
        console.info("[session] sign-out: refresh token revoked");
      } catch (err) {
        console.warn(
          `[session] sign-out: revoke failed: ${err instanceof CognitoError ? err.code : err instanceof Error ? err.name : "unknown"}`,
        );
      }
    } else if (refreshToken) {
      console.warn("[session] sign-out: revoke skipped, over the per-IP budget");
    }

    const res = NextResponse.json<SuccessResponse>({ success: true });
    sessionCookies.clear(res.cookies);
    sessionCookies.clearLegacy(res.cookies);
    return res;
  },
  errors: { fallback: "Couldn't sign out", forwardMessage: false },
});
