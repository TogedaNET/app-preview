import { NextResponse } from "next/server";
import { changePasswordRefusal } from "~/features/auth/logic/cognito-errors";
import { CognitoError, cognitoChangePassword } from "~/lib/auth/cognito";
import { defineRoute } from "~/lib/http/defineRoute";
import { changePasswordSchema } from "~/lib/app-api/schemas/users";
import type { AuthErrorResponse } from "~/lib/app-api/types/auth";
import type { SuccessResponse } from "~/lib/app-api/types/common";

const FALLBACK = "Couldn't change your password. Please try again.";

/**
 * Changes the signed-in person's password through **Cognito**, not the backend.
 *
 * `POST /users/changePassword` takes `prevPassword` and `newPassword` as query parameters, so every
 * call would write both passwords into the backend's access logs in plaintext (QA finding §1.7, with
 * a backend ask raised). This is the second place the web routes around that same problem; the first
 * is the password reset in ticket 1.1. See `cognitoChangePassword` for the full reasoning and for
 * why Cognito needs no client credentials here.
 *
 * The access token comes from the verified session, which `defineRoute` has already read. Cognito's
 * refusal is answered as one of **our** codes and **our** copy; its own message text never leaves
 * this file.
 */
export const POST = defineRoute({
  // Tight: this is a password-guessing surface. Per person, since the route needs a session.
  rateLimit: { key: "users:me:password", perMinute: 5 },
  auth: "user",
  body: changePasswordSchema,
  async handler({ body, accessToken }) {
    try {
      await cognitoChangePassword(accessToken, body.currentPassword, body.newPassword);
    } catch (err) {
      if (!(err instanceof CognitoError)) throw err;
      const refusal = changePasswordRefusal(err.code);
      console.warn(`[users:me:password] Cognito refused: ${err.code}`);
      return NextResponse.json<AuthErrorResponse>(
        { error: refusal?.message ?? FALLBACK, code: refusal?.code ?? err.code },
        { status: 400 },
      );
    }
    // ChangePassword doesn't revoke tokens, so the session stays valid and nobody is signed out.
    return NextResponse.json<SuccessResponse>({ success: true });
  },
  errors: { fallback: FALLBACK, forwardMessage: false },
});
