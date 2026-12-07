import { NextResponse } from "next/server";
import { registerRefusal } from "~/features/auth/logic/cognito-errors";
import { refusedOrThrow } from "~/features/auth/server/refusal";
import { cognitoSignUp } from "~/lib/auth/cognito";
import { defineRoute } from "~/lib/http/defineRoute";
import { registerSchema } from "~/lib/app-api/schemas/auth";
import type { SuccessResponse } from "~/lib/app-api/types/common";

/** Creates the Cognito account. The person then confirms the emailed code at /verify. */
export const POST = defineRoute({
  rateLimit: { key: "auth:register", perMinute: 5 },
  auth: "none",
  body: registerSchema,
  async handler({ body }) {
    try {
      await cognitoSignUp(body.email, body.password);
    } catch (err) {
      // A taken email comes back as iOS's "User already exists." with next: "login".
      return refusedOrThrow(err, registerRefusal, "Registration failed");
    }
    return NextResponse.json<SuccessResponse>({ success: true });
  },
  errors: { fallback: "Registration failed", forwardMessage: false },
});
