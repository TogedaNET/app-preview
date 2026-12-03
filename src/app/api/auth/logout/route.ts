import { type NextRequest, NextResponse } from "next/server";
import { CognitoError, cognitoRevokeToken } from "~/lib/auth/cognito";
import { sessionCookies } from "~/lib/auth/cookies";
import type { SuccessResponse } from "~/lib/app-api/types/common";

/**
 * Signs out: revokes the refresh token with Cognito (best effort: a failure still signs out),
 * then deletes the session cookies, and the pre-0.2 one, with the attributes they were set with.
 */
export async function POST(req: NextRequest) {
  const refreshToken = req.cookies.get(sessionCookies.names.refresh)?.value;
  if (refreshToken) {
    try {
      await cognitoRevokeToken(refreshToken);
      console.info("[session] sign-out: refresh token revoked");
    } catch (err) {
      console.warn(
        `[session] sign-out: revoke failed: ${err instanceof CognitoError ? err.code : err instanceof Error ? err.name : "unknown"}`,
      );
    }
  }

  const res = NextResponse.json<SuccessResponse>({ success: true });
  sessionCookies.clear(res.cookies);
  sessionCookies.clearLegacy(res.cookies);
  return res;
}
