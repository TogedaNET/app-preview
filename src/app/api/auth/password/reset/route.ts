import { NextResponse } from "next/server";
import { passwordResetRefusal } from "~/features/auth/logic/cognito-errors";
import { refusedOrThrow } from "~/features/auth/server/refusal";
import { cognitoConfirmForgotPassword } from "~/lib/auth/cognito";
import { defineRoute } from "~/lib/http/defineRoute";
import { passwordResetSchema } from "~/lib/app-api/schemas/auth";
import type { SuccessResponse } from "~/lib/app-api/types/common";

/**
 * Step 2 of a forgotten password: the code from the email plus the new password
 * (iOS `ConfirmForgottenPasswordView.swift:141-153`).
 *
 * The new password goes to Cognito in a JSON body, never through the backend's
 * `confirmForgotPassword`, whose spec puts `newPassword` in the query string
 * (`cognitoConfirmForgotPassword` explains why that matters). It signs nobody in: iOS pops back to
 * Login, and so do we.
 */
export const POST = defineRoute({
  rateLimit: { key: "auth:password:reset", perMinute: 5 },
  auth: "none",
  body: passwordResetSchema,
  async handler({ body }) {
    try {
      await cognitoConfirmForgotPassword(body.email, body.password, body.code);
    } catch (err) {
      return refusedOrThrow(err, passwordResetRefusal, "Couldn't change your password");
    }
    return NextResponse.json<SuccessResponse>({ success: true });
  },
  errors: { fallback: "Couldn't change your password", forwardMessage: false },
});
