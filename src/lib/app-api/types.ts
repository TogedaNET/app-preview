// The contract between the browser and our own /api routes. Each route declares its response
// with NextResponse.json<T>() using these types, and src/lib/app-api/index.ts returns the same
// types, so both sides check against one definition. Types only: safe for client components.
import type { z } from "zod";
import type {
  ArrivalStatus,
  CheckoutHoldRelease,
  Club,
  ClubMemberRole,
  ClubSubscription,
  ClubSubscriptionStatus,
  ClubTier,
  ClubTierFees,
  EventTicket,
  ParticipantRole,
  ParticipantStatus,
  Post,
  PostFees,
  StripePaymentSheet,
  SubscriptionCheckout,
  SuccessResult,
  TicketFeeResponse,
  TierPriceChange,
  UserInfo,
} from "~/lib/api/types";
import type {
  cancelJoinSchema,
  clubSubscriptionSchema,
  confirmArrivalSchema,
  eventHostSchema,
  joinSchema,
  leaveSchema,
  loginSchema,
  priceChangeDecisionSchema,
  profileSchema,
  refreshSchema,
  registerSchema,
  resendSchema,
  subscribeTierSchema,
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
export type SubscribeTierRequest = z.input<typeof subscribeTierSchema>;
export type ClubSubscriptionRequest = z.input<typeof clubSubscriptionSchema>;
export type PriceChangeDecisionRequest = z.input<typeof priceChangeDecisionSchema>;
export type EventHostRequest = z.input<typeof eventHostSchema>;

// ── Responses built from backend data ───────────────────────────────────────────

/**
 * The event as the signed-in viewer sees it: what the join sheet decides with (iOS reloads the
 * PostResponseDto). Dev-only fields (`toPayment`, `bannedForCurrentUser`) are absent on prod.
 */
export type EventViewer = Pick<
  Post,
  | "id"
  | "title"
  | "status"
  | "currentUserStatus"
  | "currentUserArrivalStatus"
  | "askToJoin"
  | "payment"
  | "toPayment"
  | "currency"
  | "maximumPeople"
  | "participantsCount"
  | "allowJoinAfterStart"
  | "needsLocationalConfirmation"
  | "fromDate"
  | "toDate"
  | "bannedForCurrentUser"
  | "clubId"
  | "ownerPaysStripeFee"
  | "description"
> & {
  image: string | null;
  /** "City, Country" (locationCityAndCountry). */
  place: string;
  /**
   * The venue's name and address. Null on an ask-to-join event until the viewer is in, as iOS
   * reveals the exact location only after approval.
   */
  venue: { name: string; address: string | null } | null;
  requiredTierIds: string[];
  /** The viewer owns the event (owner.id is the token's username). */
  isOwner: boolean;
  /** The event's club banned the viewer. Looked up only when the event itself is banned. */
  clubBannedForCurrentUser: boolean;
};

/** "NONE" when the backend leaves currentUserStatus out; it isn't a spec value. */
export type EventStatusResponse = {
  currentUserStatus: ParticipantStatus | "NONE";
  currentUserRole: ParticipantRole;
  currentUserArrivalStatus: ArrivalStatus;
  event: EventViewer;
};

/** confirmed: the arrival was sent. tooFar: more than 50 m from the event (nothing sent). */
export type ConfirmArrivalResponse = { success: boolean; result: "confirmed" | "tooFar"; meters?: number };

/**
 * "NONE" and "NORMAL" are the route's defaults when the backend leaves the fields out.
 * The rest is what the club buttons and the membership polls need (bannedForCurrentUser is false when the backend leaves it out).
 */
export type ClubStatusResponse = {
  currentUserStatus: ParticipantStatus | "NONE";
  currentUserRole: ClubMemberRole | "NORMAL";
  hasTiers: boolean;
  askToJoin: boolean;
  bannedForCurrentUser: boolean;
  subscriptionTierId: string | null;
  subscriptionTierName: string | null;
  subscriptionStatus: ClubSubscriptionStatus | null;
  /** The viewer owns the club (owner.id is the token's username). */
  isOwner: boolean;
  membersCount: number;
};

// ── Club membership tiers ───────────────────────────────────────────────────────

/** The club facts the membership sheet needs, about the viewer. */
export type MembershipClub = Pick<
  Club,
  | "id"
  | "title"
  | "askToJoin"
  | "currentUserStatus"
  | "currentUserRole"
  | "membersCount"
> & {
  hasTiers: boolean;
  bannedForCurrentUser: boolean;
  image: string | null;
  /** "City, Country" as iOS shows it (locationCityAndCountry). */
  place: string;
};

/** A tier as the browser sees it: no subscriber count. */
export type MembershipTier = Omit<ClubTier, "subscriberCount">;

export type MembershipPriceChange = Pick<
  TierPriceChange,
  "tierId" | "tierName" | "oldPrice" | "newPrice" | "currencyCode" | "priceChangeDeadline"
>;

export type ClubMembershipResponse = {
  club: MembershipClub;
  isOwner: boolean;
  /** Sorted by sortOrder. Empty with tiersLoadFailed means "try again", not "no tiers". */
  tiers: MembershipTier[];
  tiersLoadFailed: boolean;
  subscription: ClubSubscription | null;
  pendingPriceChange: MembershipPriceChange | null;
};

export type ClubTierFeesResponse = Pick<
  ClubTierFees,
  "tierPrice" | "overallCredit" | "remainingCredit" | "totalPrice"
>;
export type SubscribeTierResponse = SubscriptionCheckout;
export type UpdateCardResponse = StripePaymentSheet;
/** success false: there was no open invoice to retry. */
export type RetryPaymentResponse = SuccessResult;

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
