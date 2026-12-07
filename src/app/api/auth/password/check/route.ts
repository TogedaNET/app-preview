import { NextResponse } from "next/server";
import { cognitoForgotPassword } from "~/lib/auth/cognito";
import { defineRoute } from "~/lib/http/defineRoute";
import { passwordCheckSchema } from "~/lib/app-api/schemas/auth";
import type { AuthErrorResponse, PasswordCheckResponse } from "~/lib/app-api/types/auth";

/** iOS `ForgottenPasswordView.swift:77`. */
const NO_ACCOUNT = "There is no account associated with the provided email address.";
/** iOS `ForgottenPasswordView.swift:74`. */
const THIRD_PARTY =
  "This account was created using a third-party service (Google or Apple) and does not have an associated password.";
/** iOS `ForgottenPasswordView.swift:80`, `:84`. */
const UNAVAILABLE = "Something went wrong.";

const refused = (code: string, error: string) =>
  NextResponse.json<AuthErrorResponse>({ error, code }, { status: 400 });

/**
 * Step 1 of a forgotten password: does the account exist, is it a Google or Apple one, and if
 * neither stops us, email a reset code. iOS runs the same three in the same order
 * (`ForgottenPasswordView.swift:60-85`).
 *
 * **One route, not three.** Three browser-visible routes would make the account-enumeration oracle
 * three times cheaper to drive and would let a caller skip the prechecks and hit the code-sending
 * step directly. The prechecks go to the backend because only it knows about social accounts; the
 * code itself comes from Cognito (see `cognitoConfirmForgotPassword` for why).
 *
 * Its 3/min per IP is the tightest limit in the ticket, and the only guard on both the oracle and
 * email-bombing a third party. Keeping iOS's explicit copy was the owner's decision (2026-12-07).
 */
export const POST = defineRoute({
  rateLimit: { key: "auth:password:check", perMinute: 3 },
  auth: "none",
  body: passwordCheckSchema,
  async handler({ api, body }) {
    const { email } = body;

    // A ban or block (403 with a caseId) is left to throw, so defineRoute passes it through for 1.6.
    const exists = await api.cognito.userExistsWithEmail(email);
    if (exists.success !== true) return refused("NoAccount", NO_ACCOUNT);

    const thirdParty = await api.cognito.isUserRegisteredFromThirdParty(email);
    if (thirdParty.success === true) return refused("ThirdPartyAccount", THIRD_PARTY);

    try {
      await cognitoForgotPassword(email);
    } catch {
      // iOS shows one string for every failure of this step; the code is not worth leaking here.
      return refused("Unavailable", UNAVAILABLE);
    }
    return NextResponse.json<PasswordCheckResponse>({ sent: true });
  },
  // The backend's message here is about an address a stranger supplied: not written for the caller.
  errors: { fallback: UNAVAILABLE, forwardMessage: false },
});
