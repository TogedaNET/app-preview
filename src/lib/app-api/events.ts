// The viewer's status in an event, tickets, payment and host actions. One function per route; safe for client components.
import { call, postJson, q } from "./core";
import type { SuccessResponse } from "./types/common";
import type { ChatPermissionsRequest, ConfirmArrivalRequest, ConfirmArrivalResponse, EventHostRequest, EventStatusResponse, EventTicketsResponse, HideEventResponse, PaymentSheetResponse, PostFeesResponse, ReleaseHoldResponse, TicketCartFeesResponse, TicketCartRequest } from "./types/events";

const event = (postId: string) => `/api/events/${q(postId)}`;

export const eventsApi = {
  getEventStatus: (postId: string, signal?: AbortSignal) =>
    call<EventStatusResponse>(`${event(postId)}/status`, { signal }),

  getPostFees: (postId: string, signal?: AbortSignal) =>
    call<PostFeesResponse>(`${event(postId)}/fees`, { signal }),

  /** POST: the backend creates a PaymentIntent for it. */
  getPaymentSheet: (postId: string) =>
    call<PaymentSheetResponse>(`${event(postId)}/payment-sheet`, { method: "POST" }),

  getEventTickets: (postId: string, signal?: AbortSignal) =>
    call<EventTicketsResponse>(`${event(postId)}/tickets`, { signal }),

  /** The backend's quote for a cart. A bad promo code answers 400 with the reason. */
  getTicketCartFees: ({ postId, ...cart }: TicketCartRequest, signal?: AbortSignal) =>
    call<TicketCartFeesResponse>(`${event(postId)}/cart/fees`, { ...postJson(cart), signal }),

  /** For a cart that costs nothing (order.free). */
  joinWithTicketCart: ({ postId, ...cart }: TicketCartRequest) =>
    call<SuccessResponse>(`${event(postId)}/cart/join`, postJson(cart)),

  /** Holds the seats for the checkout window and returns the PaymentIntent. */
  getTicketCartPaymentSheet: ({ postId, ...cart }: TicketCartRequest) =>
    call<PaymentSheetResponse>(`${event(postId)}/cart/payment-sheet`, postJson(cart)),

  /** keepalive, so the release still goes out when the tab is closing. */
  releaseCheckoutHold: (postId: string, paymentIntentId?: string | null) =>
    call<ReleaseHoldResponse>(
      `${event(postId)}/cart/hold${paymentIntentId ? `?paymentIntentId=${q(paymentIntentId)}` : ""}`,
      { method: "DELETE", keepalive: true },
    ),

  /** The route checks the 50 m from the browser's position itself and may answer `tooFar`. */
  confirmArrival: ({ postId, ...position }: ConfirmArrivalRequest) =>
    call<ConfirmArrivalResponse>(`${event(postId)}/arrival`, postJson(position)),

  /** The host starting (START) or ending (END) their event. */
  startOrEndEvent: ({ postId, ...body }: EventHostRequest) =>
    call<SuccessResponse>(`${event(postId)}/start-or-end`, postJson(body)),

  /** Hide this event from your own feed, or reveal it again (ticket 2.5). */
  hideEvent: (postId: string, hide: boolean) =>
    call<HideEventResponse>(`${event(postId)}/hide`, postJson({ hide })),

  deleteEvent: (postId: string) =>
    call<SuccessResponse>(event(postId), { method: "DELETE" }),

  /** The feed card's bookmark (ticket 2.1). Already in that state answers success. */
  saveEvent: (postId: string, save: boolean) =>
    call<SuccessResponse>(`${event(postId)}/save`, postJson({ save })),

  /** The ended event's chat permissions. Send only the fields that changed (ticket 3.5, R9). */
  updateChatPermissions: ({ postId, ...body }: ChatPermissionsRequest) =>
    call<SuccessResponse>(`${event(postId)}/chat-permissions`, { ...postJson(body), method: "PATCH" }),
};
