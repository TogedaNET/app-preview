// The viewer's status in an event, tickets, payment and host actions. One function per route; safe for client components.
import { call, postJson, q } from "./core";
import type { SuccessResponse } from "./types/common";
import type { ConfirmArrivalRequest, ConfirmArrivalResponse, EventHostRequest, EventStatusResponse, EventTicketsResponse, PaymentSheetResponse, PostFeesResponse, ReleaseHoldResponse, TicketCartFeesResponse, TicketCartRequest } from "./types/events";

export const eventsApi = {
  getEventStatus: (postId: string) =>
    call<EventStatusResponse>(`/api/event-status?postId=${q(postId)}`),

  getPostFees: (postId: string) =>
    call<PostFeesResponse>(`/api/post-fees?postId=${q(postId)}`),

  getPaymentSheet: (postId: string) =>
    call<PaymentSheetResponse>(`/api/payment-sheet/event?postId=${q(postId)}`),

  getEventTickets: (postId: string) =>
    call<EventTicketsResponse>(`/api/event-tickets?postId=${q(postId)}`),

  /** The backend's quote for a cart. A bad promo code answers 400 with the reason. */
  getTicketCartFees: (body: TicketCartRequest, signal?: AbortSignal) =>
    call<TicketCartFeesResponse>("/api/ticket-cart/fees", {
      ...postJson(body),
      signal,
    }),

  /** For a cart that costs nothing (order.free). */
  joinWithTicketCart: (body: TicketCartRequest) =>
    call<SuccessResponse>("/api/ticket-cart/join", postJson(body)),

  /** Holds the seats for the checkout window and returns the PaymentIntent. */
  getTicketCartPaymentSheet: (body: TicketCartRequest) =>
    call<PaymentSheetResponse>(
      "/api/payment-sheet/event/cart",
      postJson(body),
    ),

  /** keepalive, so the release still goes out when the tab is closing. */
  releaseCheckoutHold: (postId: string, paymentIntentId?: string | null) =>
    call<ReleaseHoldResponse>(
      `/api/payment-sheet/hold?postId=${q(postId)}${paymentIntentId ? `&paymentIntentId=${q(paymentIntentId)}` : ""}`,
      { method: "DELETE", keepalive: true },
    ),

  /** The route checks the 50 m from the browser's position itself and may answer `tooFar`. */
  confirmArrival: (body: ConfirmArrivalRequest) =>
    call<ConfirmArrivalResponse>("/api/confirm-arrival", postJson(body)),

  /** The host starting (START) or ending (END) their event. */
  startOrEndEvent: (body: EventHostRequest) =>
    call<SuccessResponse>("/api/event-host", postJson(body)),

  deleteEvent: (postId: string) =>
    call<SuccessResponse>(`/api/event-host?postId=${q(postId)}`, { method: "DELETE" }),
};
