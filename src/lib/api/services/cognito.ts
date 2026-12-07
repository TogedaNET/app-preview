import "server-only";
import type { ApiClient } from "../client";
import { unwrap } from "../errors";

/** Spec tag cognito-controller. Each function is named after its operationId. */
export const cognitoService = (client: ApiClient) => ({
  /** No auth in the spec: call it through publicApi(). */
  googleSignIn: (googleIdToken: string) =>
    unwrap(
      "googleSignIn",
      client.POST("/cognito/googleSignIn", {
        params: { query: { googleIdToken } },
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
