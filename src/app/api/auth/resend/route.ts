import { NextResponse } from "next/server";
import { CognitoError, cognitoResendCode } from "~/lib/auth/cognito";
import { defineRoute } from "~/lib/http/defineRoute";
import { resendSchema } from "~/lib/app-api/schemas/auth";
import type { ErrorResponse, SuccessResponse } from "~/lib/app-api/types/common";

export const POST = defineRoute({
  rateLimit: { key: "auth:resend", perMinute: 3 },
  auth: "none",
  body: resendSchema,
  async handler({ body }) {
    try {
      await cognitoResendCode(body.email);
    } catch (err) {
      if (!(err instanceof CognitoError)) throw err;
      // Cognito's own words, until ticket 1.1 maps its codes to iOS's copy.
      return NextResponse.json<ErrorResponse>({ error: err.message, code: err.code }, { status: 400 });
    }
    return NextResponse.json<SuccessResponse>({ success: true });
  },
  errors: { fallback: "Couldn't send the code", forwardMessage: false },
});
