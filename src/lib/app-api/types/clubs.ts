// Our own /api routes, clubs: the viewer's status and membership tiers: the types both sides check against.
// Each route answers with NextResponse.json<T>() and ../clubs.ts returns the same T.
// Types only: safe for client components.
import type { z } from "zod";
import type { EventCardData, PageResponse } from "./users";
import type {
  Club,
  ClubMemberRole,
  ClubMemberType,
  ClubSubscription,
  ClubSubscriptionStatus,
  ClubTier,
  ClubTierFees,
  ParticipantStatus,
  StripePaymentSheet,
  SubscriptionCheckout,
  SuccessResult,
  TierPriceChange,
} from "~/lib/api/types";
import type { PersonRowData } from "./events";
import type {
  clubMembersQuerySchema,
  priceChangeDecisionSchema,
  subscribeTierSchema,
} from "../schemas/clubs";

// The browser passes the club (and tier) with the body; the client puts them in the path.
export type SubscribeTierRequest = { clubId: string } & z.input<typeof subscribeTierSchema>;

export type ClubSubscriptionRequest = { clubId: string };

export type PriceChangeDecisionRequest = { clubId: string; tierId: string } & z.input<typeof priceChangeDecisionSchema>;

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

// ── Club people (ticket 4.2) ──────────────────────────────────────────────────

/**
 * One member as a row draws them (SPEC § 5). The `ClubSubscriptionDto` the backend sends with each
 * member carries a credit balance, a currency, a period end, a pending tier and a price-change
 * status; none of that leaves the server. The tier's colour and price come from the club's own tier
 * list, which the club page already publishes.
 */
export type ClubMemberRow = PersonRowData & {
  type: ClubMemberType;
  tierId?: string;
  tierName?: string;
};

/** One join request. The tier is the whole `ClubTierDto` on the wire, cut to what the capsule needs. */
export type ClubRequestRow = PersonRowData & {
  /** Seconds since 1970, as the backend sends it (`UserRequestComponent.swift:206-220`). */
  expiration?: number;
  tier?: { id: string; name: string; colour?: string };
};

/** Which members list is on screen: All, Mutual or No-Tier (SPEC rule 2). */
export type MemberTab = z.infer<typeof clubMembersQuerySchema>["tab"];

// No `total`: neither screen prints a count, so `listCount` stays on the server (3.4's banned list
// is the one people screen that draws one, and it is the only one that asks for it).
export type ClubMembersResponse = { items: ClubMemberRow[]; lastPage: boolean };
export type ClubRequestsResponse = { items: ClubRequestRow[]; lastPage: boolean };

/**
 * Every club membership write answers the backend's `SuccessDto`, whose `success` is an ordinary
 * boolean — so each route forwards the flag instead of answering the literal `{ success: true }`,
 * and every caller acts only on `true` (QA-FINDINGS § 22.1).
 */
export type ClubMemberWriteResponse = SuccessResult;

/**
 * One page of the club's own events, cut to what a card draws (ticket 4.4). No `total`: iOS's
 * `AllClubEventsView` prints no count — the club page's strip is where `listCount` is shown.
 */
export type ClubEventsResponse = PageResponse<EventCardData>;
