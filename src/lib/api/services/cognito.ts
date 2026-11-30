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
});
