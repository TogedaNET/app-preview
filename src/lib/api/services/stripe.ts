import "server-only";
import type { ApiClient } from "../client";
import { unwrap } from "../errors";

/** Spec tag stripe-controller. Each function is named after its operationId. */
export const stripeService = (client: ApiClient) => ({
  getPaymentSheet: (postId: string) =>
    unwrap(
      "getPaymentSheet",
      client.GET("/stripe/connect/get-payment-sheet/{postId}", {
        params: { path: { postId } },
      }),
    ),
});
