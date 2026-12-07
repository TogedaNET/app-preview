import { NextResponse } from "next/server";
import { resendRefusal } from "~/features/auth/logic/cognito-errors";
import { refusedOrThrow } from "~/features/auth/server/refusal";
import { cognitoResendCode } from "~/lib/auth/cognito";
import { defineRoute } from "~/lib/http/defineRoute";
import { resendSchema } from "~/lib/app-api/schemas/auth";
import type { SuccessResponse } from "~/lib/app-api/types/common";

/** Emails the confirmation code again. Tight limit: it sends mail to an address a caller supplied. */
export const POST = defineRoute({
  rateLimit: { key: "auth:resend", perMinute: 3 },
  auth: "none",
  body: resendSchema,
  async handler({ body }) {
    try {
      await cognitoResendCode(body.email);
    } catch (err) {
      return refusedOrThrow(err, resendRefusal, "Couldn't send the code");
    }
    return NextResponse.json<SuccessResponse>({ success: true });
  },
  errors: { fallback: "Couldn't send the code", forwardMessage: false },
});
