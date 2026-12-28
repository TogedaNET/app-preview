// The viewer's status in a club and its membership tiers. One function per route; safe for client components.
import { call, postJson, q } from "./core";
import type { ClubEventsResponse, ClubMembershipResponse, ClubStatusResponse, ClubSubscriptionRequest, ClubTierFeesResponse, PriceChangeDecisionRequest, RetryPaymentResponse, SubscribeTierRequest, SubscribeTierResponse, UpdateCardResponse } from "./types/clubs";
import type { SuccessResponse } from "./types/common";

const club = (clubId: string) => `/api/clubs/${q(clubId)}`;
const tier = (clubId: string, tierId: string) => `${club(clubId)}/tiers/${q(tierId)}`;

export const clubsApi = {
  /** The club's own events, a page at a time (ticket 4.4). */
  getClubEvents: (clubId: string, page: number, size: number, signal?: AbortSignal) =>
    call<ClubEventsResponse>(`${club(clubId)}/events?page=${page}&size=${size}`, { signal }),

  getClubStatus: (clubId: string, signal?: AbortSignal) =>
    call<ClubStatusResponse>(`${club(clubId)}/status`, { signal }),

  /** The club, its tiers, the viewer's subscription and any pending price change. */
  getClubMembership: (clubId: string, signal?: AbortSignal) =>
    call<ClubMembershipResponse>(`${club(clubId)}/membership`, { signal }),

  getClubTierFees: (clubId: string, tierId: string, signal?: AbortSignal) =>
    call<ClubTierFeesResponse>(`${tier(clubId, tierId)}/fees`, { signal }),

  /** Join, switch or resume a tier. A paid change answers with the PaymentSheet to confirm. */
  subscribeToTier: ({ clubId, ...body }: SubscribeTierRequest) =>
    call<SubscribeTierResponse>(`${club(clubId)}/subscription`, postJson(body)),

  /** A SetupIntent to replace the card on file. */
  updateSubscriptionCard: ({ clubId }: ClubSubscriptionRequest) =>
    call<UpdateCardResponse>(`${club(clubId)}/subscription/card`, { method: "POST" }),

  retrySubscriptionPayment: ({ clubId }: ClubSubscriptionRequest) =>
    call<RetryPaymentResponse>(`${club(clubId)}/subscription/retry-payment`, { method: "POST" }),

  /** Undoes a scheduled switch, or resumes a subscription set to end. */
  cancelPendingTierSwitch: ({ clubId }: ClubSubscriptionRequest) =>
    call<SuccessResponse>(`${club(clubId)}/subscription/pending-tier`, { method: "DELETE" }),

  resolvePriceChange: ({ clubId, tierId, ...body }: PriceChangeDecisionRequest) =>
    call<SuccessResponse>(`${tier(clubId, tierId)}/price-change`, postJson(body)),
};
