// The browser's typed client for our own /api routes: one function per route.
// Safe for client components. It never talks to the Togeda backend directly; the routes do.
// Each route declares its response with NextResponse.json<T>() using the same types from ./types.
import type {
  CancelJoinRequest,
  ClubStatusResponse,
  ConfirmArrivalRequest,
  ErrorResponse,
  EventDetailsResponse,
  EventStatusResponse,
  JoinRequest,
  LeaveRequest,
  LoginRequest,
  LoginResponse,
  MeNotFoundResponse,
  MeResponse,
  PaymentSheetResponse,
  PostFeesResponse,
  ProfileRequest,
  RefreshRequest,
  RegisterRequest,
  ResendRequest,
  SuccessResponse,
  TokenResponse,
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

  getEventDetails: (token: string, postId: string) =>
    call<EventDetailsResponse>(
      `/api/event-details?postId=${q(postId)}`,
      get(token),
    ),

  getPostFees: (token: string, postId: string) =>
    call<PostFeesResponse>(`/api/post-fees?postId=${q(postId)}`, get(token)),

  getPaymentSheet: (token: string, postId: string) =>
    call<PaymentSheetResponse>(
      `/api/payment-sheet/event?postId=${q(postId)}`,
      get(token),
    ),

  /** 409 (already joined or requested) counts as success. */
  join: (token: string, body: JoinRequest) =>
    call<SuccessResponse>("/api/join", postJson(body, token), [409]),

  leave: (token: string, body: LeaveRequest) =>
    call<SuccessResponse>("/api/leave", postJson(body, token)),

  cancelJoin: (token: string, body: CancelJoinRequest) =>
    call<SuccessResponse>("/api/cancel-join", postJson(body, token)),

  confirmArrival: (token: string, body: ConfirmArrivalRequest) =>
    call<SuccessResponse>("/api/confirm-arrival", postJson(body, token)),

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
