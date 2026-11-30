// The browser's typed client for our own /api routes: one function per route.
// Safe for client components. It never talks to the Togeda backend directly; the routes do.
// Each route declares its response with NextResponse.json<T>() using the same types from ./types.
import type {
  CancelJoinRequest,
  ClubMembershipResponse,
  ClubStatusResponse,
  ClubSubscriptionRequest,
  ClubTierFeesResponse,
  ConfirmArrivalRequest,
  ConfirmArrivalResponse,
  ErrorResponse,
  EventHostRequest,
  EventStatusResponse,
  EventTicketsResponse,
  JoinRequest,
  LeaveRequest,
  LoginRequest,
  LoginResponse,
  MeNotFoundResponse,
  MeResponse,
  PaymentSheetResponse,
  PostFeesResponse,
  PriceChangeDecisionRequest,
  ProfileRequest,
  RefreshRequest,
  RegisterRequest,
  ReleaseHoldResponse,
  ResendRequest,
  RetryPaymentResponse,
  SubscribeTierRequest,
  SubscribeTierResponse,
  SuccessResponse,
  TicketCartFeesResponse,
  TicketCartRequest,
  TokenResponse,
  UpdateCardResponse,
  UploadResponse,
  VerifyRequest,
  VerifyResponse,
} from "./types";

/** A route's answer: its typed body on success, its error body otherwise. Network failures throw, as fetch does. */
export type AppApiResult<T, E = ErrorResponse> =
  | { ok: true; status: number; data: T }
  | { ok: false; status: number; data: E };

async function call<T, E = ErrorResponse>(
  path: string,
  init: RequestInit = {},
  // Statuses the route answers with a success body even though they aren't 2xx (join: 409).
  successStatuses: readonly number[] = [],
): Promise<AppApiResult<T, E>> {
  const res = await fetch(path, init);
  if (res.ok || successStatuses.includes(res.status)) {
    // The one trusted boundary: the route declares this same T with NextResponse.json<T>().
    // A body that isn't JSON throws here, as res.json() always has.
    const data = (await res.json()) as T;
    return { ok: true, status: res.status, data };
  }
  // An error body that isn't JSON (an unhandled crash page) reads as an empty error.
  const data = (await res.json().catch(() => ({}))) as E;
  return { ok: false, status: res.status, data };
}

const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });

const get = (token: string): RequestInit => ({ headers: bearer(token) });

const postJson = (body: unknown, token?: string): RequestInit => ({
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    ...(token ? bearer(token) : {}),
  },
  body: JSON.stringify(body),
});

const q = encodeURIComponent;

export const appApi = {
  // ── Events and clubs ──────────────────────────────────────────────────────────
  getEventStatus: (token: string, postId: string) =>
    call<EventStatusResponse>(
      `/api/event-status?postId=${q(postId)}`,
      get(token),
    ),

  getClubStatus: (token: string, clubId: string) =>
    call<ClubStatusResponse>(
      `/api/club-status?clubId=${q(clubId)}`,
      get(token),
    ),

  getPostFees: (token: string, postId: string) =>
    call<PostFeesResponse>(`/api/post-fees?postId=${q(postId)}`, get(token)),

  getPaymentSheet: (token: string, postId: string) =>
    call<PaymentSheetResponse>(
      `/api/payment-sheet/event?postId=${q(postId)}`,
      get(token),
    ),

  // ── Ticket checkout (multi-ticketing) ─────────────────────────────────────────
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

  /** 409 (already joined or requested) counts as success. */
  join: (token: string, body: JoinRequest) =>
    call<SuccessResponse>("/api/join", postJson(body, token), [409]),

  leave: (token: string, body: LeaveRequest) =>
    call<SuccessResponse>("/api/leave", postJson(body, token)),

  cancelJoin: (token: string, body: CancelJoinRequest) =>
    call<SuccessResponse>("/api/cancel-join", postJson(body, token)),

  /** The route checks the 50 m from the browser's position itself and may answer `tooFar`. */
  confirmArrival: (token: string, body: ConfirmArrivalRequest) =>
    call<ConfirmArrivalResponse>("/api/confirm-arrival", postJson(body, token)),

  /** The host starting (START) or ending (END) their event. */
  startOrEndEvent: (token: string, body: EventHostRequest) =>
    call<SuccessResponse>("/api/event-host", postJson(body, token)),

  deleteEvent: (token: string, postId: string) =>
    call<SuccessResponse>(`/api/event-host?postId=${q(postId)}`, { method: "DELETE", headers: bearer(token) }),

  // ── Club membership tiers ─────────────────────────────────────────────────────
  /** The club, its tiers, the viewer's subscription and any pending price change. */
  getClubMembership: (token: string, clubId: string) =>
    call<ClubMembershipResponse>(
      `/api/club-membership?clubId=${q(clubId)}`,
      get(token),
    ),

  getClubTierFees: (token: string, clubId: string, tierId: string, signal?: AbortSignal) =>
    call<ClubTierFeesResponse>(
      `/api/club-tier-fees?clubId=${q(clubId)}&tierId=${q(tierId)}`,
      { ...get(token), signal },
    ),

  /** Join, switch or resume a tier. A paid change answers with the PaymentSheet to confirm. */
  subscribeToTier: (token: string, body: SubscribeTierRequest) =>
    call<SubscribeTierResponse>(
      "/api/club-subscription/subscribe",
      postJson(body, token),
    ),

  /** A SetupIntent to replace the card on file. */
  updateSubscriptionCard: (token: string, body: ClubSubscriptionRequest) =>
    call<UpdateCardResponse>(
      "/api/club-subscription/update-card",
      postJson(body, token),
    ),

  retrySubscriptionPayment: (token: string, body: ClubSubscriptionRequest) =>
    call<RetryPaymentResponse>(
      "/api/club-subscription/retry-payment",
      postJson(body, token),
    ),

  /** Undoes a scheduled switch, or resumes a subscription set to end. */
  cancelPendingTierSwitch: (token: string, body: ClubSubscriptionRequest) =>
    call<SuccessResponse>("/api/club-subscription/pending-tier", {
      ...postJson(body, token),
      method: "DELETE",
    }),

  resolvePriceChange: (token: string, body: PriceChangeDecisionRequest) =>
    call<SuccessResponse>(
      "/api/club-subscription/price-change",
      postJson(body, token),
    ),

  // ── Account ───────────────────────────────────────────────────────────────────
  /** 404 with `needsProfile` when the person has no profile yet. */
  getMe: (token: string) =>
    call<MeResponse, MeNotFoundResponse | ErrorResponse>(
      "/api/auth/me",
      get(token),
    ),

  saveProfile: (token: string, body: ProfileRequest) =>
    call<SuccessResponse>("/api/auth/profile", postJson(body, token)),

  /** `form` holds file, bucketName and keyName. */
  uploadPhoto: (token: string | null, form: FormData) =>
    call<UploadResponse>("/api/upload/presign", {
      method: "POST",
      headers: token ? bearer(token) : {},
      body: form,
    }),

  googleSignIn: (code: string) =>
    call<TokenResponse>("/api/auth/google", postJson({ code })),

  login: (body: LoginRequest) =>
    call<LoginResponse>("/api/auth/login", postJson(body)),

  register: (body: RegisterRequest) =>
    call<SuccessResponse>("/api/auth/register", postJson(body)),

  verify: (body: VerifyRequest) =>
    call<VerifyResponse>("/api/auth/verify", postJson(body)),

  resendCode: (body: ResendRequest) =>
    call<SuccessResponse>("/api/auth/resend", postJson(body)),

  /** Uses the httpOnly refresh cookie. */
  refresh: (body: RefreshRequest) =>
    call<TokenResponse>("/api/auth/refresh", postJson(body)),

  logout: () => call<SuccessResponse>("/api/auth/logout", { method: "POST" }),
};
