// The viewer's status in a club and its membership tiers. One function per route; safe for client components.
import { call, get, postJson, q } from "./core";
import type { ClubMembershipResponse, ClubStatusResponse, ClubSubscriptionRequest, ClubTierFeesResponse, PriceChangeDecisionRequest, RetryPaymentResponse, SubscribeTierRequest, SubscribeTierResponse, UpdateCardResponse } from "./types/clubs";
import type { SuccessResponse } from "./types/common";

export const clubsApi = {
  getClubStatus: (token: string, clubId: string) =>
    call<ClubStatusResponse>(
      `/api/club-status?clubId=${q(clubId)}`,
      get(token),
    ),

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
};
