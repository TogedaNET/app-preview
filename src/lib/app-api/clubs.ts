// The viewer's status in a club and its membership tiers. One function per route; safe for client components.
import { call, postJson, q } from "./core";
import type { ClubMembershipResponse, ClubStatusResponse, ClubSubscriptionRequest, ClubTierFeesResponse, PriceChangeDecisionRequest, RetryPaymentResponse, SubscribeTierRequest, SubscribeTierResponse, UpdateCardResponse } from "./types/clubs";
import type { SuccessResponse } from "./types/common";

export const clubsApi = {
  getClubStatus: (clubId: string) =>
    call<ClubStatusResponse>(`/api/club-status?clubId=${q(clubId)}`),

  /** The club, its tiers, the viewer's subscription and any pending price change. */
  getClubMembership: (clubId: string) =>
    call<ClubMembershipResponse>(`/api/club-membership?clubId=${q(clubId)}`),

  getClubTierFees: (clubId: string, tierId: string, signal?: AbortSignal) =>
    call<ClubTierFeesResponse>(
      `/api/club-tier-fees?clubId=${q(clubId)}&tierId=${q(tierId)}`,
      { signal },
    ),

  /** Join, switch or resume a tier. A paid change answers with the PaymentSheet to confirm. */
  subscribeToTier: (body: SubscribeTierRequest) =>
    call<SubscribeTierResponse>(
      "/api/club-subscription/subscribe",
      postJson(body),
    ),

  /** A SetupIntent to replace the card on file. */
  updateSubscriptionCard: (body: ClubSubscriptionRequest) =>
    call<UpdateCardResponse>(
      "/api/club-subscription/update-card",
      postJson(body),
    ),

  retrySubscriptionPayment: (body: ClubSubscriptionRequest) =>
    call<RetryPaymentResponse>(
      "/api/club-subscription/retry-payment",
      postJson(body),
    ),

  /** Undoes a scheduled switch, or resumes a subscription set to end. */
  cancelPendingTierSwitch: (body: ClubSubscriptionRequest) =>
    call<SuccessResponse>("/api/club-subscription/pending-tier", {
      ...postJson(body),
      method: "DELETE",
    }),

  resolvePriceChange: (body: PriceChangeDecisionRequest) =>
    call<SuccessResponse>(
      "/api/club-subscription/price-change",
      postJson(body),
    ),
};
