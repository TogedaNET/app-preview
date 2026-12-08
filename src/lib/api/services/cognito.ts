import "server-only";
import type { ApiClient } from "../client";
import { unwrap } from "../errors";

/** Spec tag cognito-controller. Each function is named after its operationId. */
export const cognitoService = (client: ApiClient) => ({
  /**
   * No auth in the spec: call it through publicApi().
   *
   * The one web call that reaches the backend's block wall, so it carries the stored case id when
   * there is one, as iOS does on every auth request (`AuthService.swift:95-98`): "the client keeps
   * this … and sends it back as the X-Block-Case-Id header so an approved appeal clears the block
   * and retries reuse one case number" (`AuthBlockedError.caseId`). The device-check headers beside
   * it stay unset — a browser can produce none of them (backend ticket B6).
   */
  googleSignIn: (googleIdToken: string, blockCaseId?: string) =>
    unwrap(
      "googleSignIn",
      client.POST("/cognito/googleSignIn", {
        params: {
          query: { googleIdToken },
          header: blockCaseId ? { "X-Block-Case-Id": blockCaseId } : undefined,
        },
      }),
    ),

  /**
   * Whether an account exists for this email. The forgot-password precheck; only the backend knows.
   * iOS `AuthService.userExistsWithEmail` (`:387-417`), used by `ForgottenPasswordView.swift:60`.
   */
  userExistsWithEmail: (email: string) =>
    unwrap(
      "userExistsWithEmail",
      client.GET("/cognito/userExistsWithEmail", { params: { query: { email } } }),
    ),

  /**
   * Whether that account was created through Google or Apple, and so has no password to reset.
   * iOS `AuthService.isUserRegisteredFromThirdParty` (`:355-385`), used by
   * `ForgottenPasswordView.swift:61`.
   */
  isUserRegisteredFromThirdParty: (email: string) =>
    unwrap(
      "isUserRegisteredFromThirdParty",
      client.POST("/cognito/isUserRegisteredFromThirdParty", { params: { query: { email } } }),
    ),
});
