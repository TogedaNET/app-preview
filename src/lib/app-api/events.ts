// The viewer's status in an event, tickets, payment and host actions. One function per route; safe for client components.
import { call, get, postJson, bearer, q } from "./core";
import type { SuccessResponse } from "./types/common";
import type { ConfirmArrivalRequest, ConfirmArrivalResponse, EventHostRequest, EventStatusResponse, EventTicketsResponse, PaymentSheetResponse, PostFeesResponse, ReleaseHoldResponse, TicketCartFeesResponse, TicketCartRequest } from "./types/events";

export const eventsApi = {
  getEventStatus: (token: string, postId: string) =>
    call<EventStatusResponse>(
      `/api/event-status?postId=${q(postId)}`,
      get(token),
    ),

  getPostFees: (token: string, postId: string) =>
    call<PostFeesResponse>(`/api/post-fees?postId=${q(postId)}`, get(token)),

  getPaymentSheet: (token: string, postId: string) =>
    call<PaymentSheetResponse>(
      `/api/payment-sheet/event?postId=${q(postId)}`,
      get(token),
    ),

  getEventTickets: (token: string, postId: string) =>
    call<EventTicketsResponse>(
      `/api/event-tickets?postId=${q(postId)}`,
      get(token),
    ),

  /** The backend's quote for a cart. A bad promo code answers 400 with the reason. */
  getTicketCartFees: (token: string, body: TicketCartRequest, signal?: AbortSignal) =>
    call<TicketCartFeesResponse>("/api/ticket-cart/fees", {
      ...postJson(body, token),
      signal,
    }),

  /** For a cart that costs nothing (order.free). */
  joinWithTicketCart: (token: string, body: TicketCartRequest) =>
    call<SuccessResponse>("/api/ticket-cart/join", postJson(body, token)),

  /** Holds the seats for the checkout window and returns the PaymentIntent. */
  getTicketCartPaymentSheet: (token: string, body: TicketCartRequest) =>
    call<PaymentSheetResponse>(
      "/api/payment-sheet/event/cart",
      postJson(body, token),
    ),

  /** keepalive, so the release still goes out when the tab is closing. */
  releaseCheckoutHold: (token: string, postId: string, paymentIntentId?: string | null) =>
    call<ReleaseHoldResponse>(
      `/api/payment-sheet/hold?postId=${q(postId)}${paymentIntentId ? `&paymentIntentId=${q(paymentIntentId)}` : ""}`,
      { method: "DELETE", headers: bearer(token), keepalive: true },
    ),

  /** The route checks the 50 m from the browser's position itself and may answer `tooFar`. */
  confirmArrival: (token: string, body: ConfirmArrivalRequest) =>
    call<ConfirmArrivalResponse>("/api/confirm-arrival", postJson(body, token)),

  /** The host starting (START) or ending (END) their event. */
  startOrEndEvent: (token: string, body: EventHostRequest) =>
    call<SuccessResponse>("/api/event-host", postJson(body, token)),

  deleteEvent: (token: string, postId: string) =>
    call<SuccessResponse>(`/api/event-host?postId=${q(postId)}`, { method: "DELETE", headers: bearer(token) }),
};
