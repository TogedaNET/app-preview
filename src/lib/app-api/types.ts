// The contract between the browser and our own /api routes. Each route declares its response
// with NextResponse.json<T>() using these types, and src/lib/app-api/index.ts returns the same
// types, so both sides check against one definition. Types only: safe for client components.
import type { z } from "zod";
import type {
  ArrivalStatus,
  CheckoutHoldRelease,
  ClubMemberRole,
  EventTicket,
  ParticipantRole,
  ParticipantStatus,
  Post,
  PostFees,
  StripePaymentSheet,
  TicketFeeResponse,
  UserInfo,
} from "~/lib/api/types";
import type {
  cancelJoinSchema,
  confirmArrivalSchema,
  joinSchema,
  leaveSchema,
  loginSchema,
  profileSchema,
  refreshSchema,
  registerSchema,
  resendSchema,
  ticketCartRequestSchema,
  verifySchema,
} from "~/lib/schemas";

// ── Shared ──────────────────────────────────────────────────────────────────────

/** Every error a route sends: a message, the backend's errorCode when there is one, and dev-only detail. */
export type ErrorResponse = {
  error?: string;
  code?: string;
  debugMessage?: string;
};
export type SuccessResponse = { success: true };

// ── Requests (the Zod schemas the routes validate with) ─────────────────────────

export type JoinRequest = z.input<typeof joinSchema>;
export type LeaveRequest = z.input<typeof leaveSchema>;
export type CancelJoinRequest = z.input<typeof cancelJoinSchema>;
export type ConfirmArrivalRequest = z.input<typeof confirmArrivalSchema>;
export type ProfileRequest = z.input<typeof profileSchema>;
export type LoginRequest = z.input<typeof loginSchema>;
export type RegisterRequest = z.input<typeof registerSchema>;
export type VerifyRequest = z.input<typeof verifySchema>;
export type ResendRequest = z.input<typeof resendSchema>;
export type RefreshRequest = z.input<typeof refreshSchema>;
export type TicketCartRequest = z.input<typeof ticketCartRequestSchema>;

// ── Responses built from backend data ───────────────────────────────────────────

/** "NONE" when the backend leaves currentUserStatus out; it isn't a spec value. */
export type EventStatusResponse = {
  currentUserStatus: ParticipantStatus | "NONE";
  currentUserRole: ParticipantRole;
  currentUserArrivalStatus: ArrivalStatus;
};

/** "NONE" and "NORMAL" are the route's defaults when the backend leaves the fields out. */
export type ClubStatusResponse = {
  currentUserStatus: ParticipantStatus | "NONE";
  currentUserRole: ClubMemberRole | "NORMAL";
};

export type EventDetailsResponse = Pick<
  Post,
  "status" | "allowJoinAfterStart" | "participantsCount" | "maximumPeople"
>;
export type PostFeesResponse = PostFees;
export type PaymentSheetResponse = StripePaymentSheet;
export type EventTicketsResponse = EventTicket[];
export type TicketCartFeesResponse = TicketFeeResponse;
export type ReleaseHoldResponse = CheckoutHoldRelease;
export type MeResponse = UserInfo;
/** /api/auth/me answers 404 with this when the person has no profile yet. */
export type MeNotFoundResponse = ErrorResponse & { needsProfile: true };

// ── Responses of our own (Cognito, Google, S3) ──────────────────────────────────

export type TokenResponse = { token: string };
export type LoginResponse = { success: true; token: string };
/** token is null when the password wasn't available (page refreshed): the person must log in. */
export type VerifyResponse = { success: true; token: string | null };
export type UploadResponse = { url: string };
