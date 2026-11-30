import "server-only";
import type { ApiClient } from "../client";
import { unwrap } from "../errors";
import type { OperationQuery, Schemas } from "../types";

/** Spec tag stripe-controller. Each function is named after its operationId. */
export const stripeService = (client: ApiClient) => ({
  getPaymentSheet: (postId: string) =>
    unwrap(
      "getPaymentSheet",
      client.GET("/stripe/connect/get-payment-sheet/{postId}", {
        params: { path: { postId } },
      }),
    ),

  /** Holds the cart's seats for the checkout window; asking again releases the buyer's previous hold first. */
  getTicketCartPaymentSheet: (postId: string, body: Schemas["TicketCartDto"]) =>
    unwrap(
      "getTicketCartPaymentSheet",
      client.POST("/stripe/connect/get-payment-sheet/{postId}/tickets/cart", {
        params: { path: { postId } },
        body,
      }),
    ),

  /** Idempotent. A payment already submitted is never cancelled (status KEPT). */
  releaseCheckoutHold: (
    postId: string,
    query?: OperationQuery<"releaseCheckoutHold">,
  ) =>
    unwrap(
      "releaseCheckoutHold",
      client.DELETE("/stripe/connect/payment-sheet/{postId}/hold", {
        params: { path: { postId }, query },
      }),
    ),
});
