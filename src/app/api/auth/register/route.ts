import { NextResponse } from "next/server";
import { CognitoError, cognitoSignUp } from "~/lib/auth/cognito";
import { defineRoute } from "~/lib/http/defineRoute";
import { registerSchema } from "~/lib/app-api/schemas/auth";
import type { ErrorResponse, SuccessResponse } from "~/lib/app-api/types/common";

export const POST = defineRoute({
  rateLimit: { key: "auth:register", perMinute: 5 },
  auth: "none",
  body: registerSchema,
  async handler({ body }) {
    try {
      await cognitoSignUp(body.email, body.password);
    } catch (err) {
      if (!(err instanceof CognitoError)) throw err;
      // Cognito's own words, until ticket 1.1 maps its codes to iOS's copy.
      return NextResponse.json<ErrorResponse>({ error: err.message, code: err.code }, { status: 400 });
    }
    return NextResponse.json<SuccessResponse>({ success: true });
  },
  errors: { fallback: "Registration failed", forwardMessage: false },
});
