import "server-only";
import type { ApiClient } from "../client";
import { unwrap } from "../errors";
import type { OperationQuery } from "../types";

/** Spec tag club-controller. Each function is named after its operationId. */
export const clubsService = (client: ApiClient) => ({
  getClubById: (clubId: string) =>
    unwrap(
      "getClubById",
      client.GET("/clubs/{clubId}", { params: { path: { clubId } } }),
    ),

  getClubMembers: (clubId: string, query: OperationQuery<"getClubMembers">) =>
    unwrap(
      "getClubMembers",
      client.GET("/clubs/{clubId}/members", {
        params: { path: { clubId }, query },
      }),
    ),

  /** The club's own events, newest first (iOS `getClubEvents`; 4.4 pages through them). */
  getClubPosts: (clubId: string, query: OperationQuery<"getClubPosts">) =>
    unwrap(
      "getClubPosts",
      client.GET("/clubs/{clubId}/posts", {
        params: { path: { clubId }, query },
      }),
    ),

  tryToJoinClub: (clubId: string, query?: OperationQuery<"tryToJoinClub">) =>
    unwrap(
      "tryToJoinClub",
      client.POST("/clubs/{clubId}/members", {
        params: { path: { clubId }, query },
      }),
    ),

  leaveClub: (clubId: string) =>
    unwrap(
      "leaveClub",
      client.POST("/clubs/{clubId}/leave", { params: { path: { clubId } } }),
    ),

  cancelJoinRequestForClub: (clubId: string) =>
    unwrap(
      "cancelJoinRequestForClub",
      client.POST("/clubs/{clubId}/cancelJoinRequest", {
        params: { path: { clubId } },
      }),
    ),

  // ── Membership tiers (member side) ─────────────────────────────────────────────

  getClubTiers: (clubId: string) =>
    unwrap(
      "getClubTiers",
      client.GET("/clubs/{clubId}/tiers", { params: { path: { clubId } } }),
    ),

  /** The viewer's subscription. Fails for someone who never subscribed. */
  getMySubscription: (clubId: string) =>
    unwrap(
      "getMySubscription",
      client.GET("/clubs/{clubId}/my-subscription", {
        params: { path: { clubId } },
      }),
    ),

  /** Every club subscription of the viewer, paged (iOS `MyMembershipsViewModel`). Takes no user id. */
  getMySubscriptions: (query: OperationQuery<"getMySubscriptions">) =>
    unwrap(
      "getMySubscriptions",
      client.GET("/clubs/my-subscriptions", { params: { query } }),
    ),

  /** Server-computed checkout prices for the viewer, credit included. */
  getClubTierFees: (clubId: string, tierId: string) =>
    unwrap(
      "getClubTierFees",
      client.GET("/clubs/{clubId}/tiers/{tierId}/fees", {
        params: { path: { clubId, tierId } },
      }),
    ),

  /** Join, switch or resume. A paid change returns the PaymentSheet to confirm. */
  subscribeMemberToTier: (
    clubId: string,
    tierId: string,
    query: OperationQuery<"subscribeMemberToTier">,
  ) =>
    unwrap(
      "subscribeMemberToTier",
      client.POST("/clubs/{clubId}/tiers/{tierId}/subscribe", {
        params: { path: { clubId, tierId }, query },
      }),
    ),

  /** A SetupIntent sheet (seti_) to replace the card on file. */
  updateSubscriptionCard: (clubId: string) =>
    unwrap(
      "updateSubscriptionCard",
      client.POST("/clubs/{clubId}/my-subscription/update-card", {
        params: { path: { clubId } },
      }),
    ),

  /** success false means there was no open invoice to retry. */
  retrySubscriptionPayment: (clubId: string) =>
    unwrap(
      "retrySubscriptionPayment",
      client.POST("/clubs/{clubId}/my-subscription/retry-payment", {
        params: { path: { clubId } },
      }),
    ),

  /** Undoes a scheduled switch, or resumes a subscription set to cancel at period end. */
  cancelPendingTierSwitch: (clubId: string) =>
    unwrap(
      "cancelPendingTierSwitch",
      client.DELETE("/clubs/{clubId}/my-subscription/pending-tier", {
        params: { path: { clubId } },
      }),
    ),

  getPendingPriceChange: (clubId: string, tierId: string) =>
    unwrap(
      "getPendingPriceChange",
      client.GET(
        "/clubs/{clubId}/tiers/{tierId}/subscription/pending-price-change",
        { params: { path: { clubId, tierId } } },
      ),
    ),

  acceptPriceChange: (clubId: string, tierId: string) =>
    unwrap(
      "acceptPriceChange",
      client.POST(
        "/clubs/{clubId}/tiers/{tierId}/subscription/accept-price-change",
        { params: { path: { clubId, tierId } } },
      ),
    ),

  declinePriceChange: (clubId: string, tierId: string) =>
    unwrap(
      "declinePriceChange",
      client.POST(
        "/clubs/{clubId}/tiers/{tierId}/subscription/decline-price-change",
        { params: { path: { clubId, tierId } } },
      ),
    ),

  // The club's own ban pair. The spec's operationIds are suffixed because the post-controller owns
  // the unsuffixed names; CLAUDE.md § Backend API rule 3 keeps a service function named after its
  // operationId, so the suffix stays here too — `api.clubs` already says which entity it is.

  /** The people a club admin removed and banned from this club (iOS `getClubBans`). */
  getBannedUsers_1: (clubId: string, query: OperationQuery<"getBannedUsers_1">) =>
    unwrap(
      "getBannedUsers_1",
      client.GET("/clubs/{clubId}/bans", {
        params: { path: { clubId }, query },
      }),
    ),

  /** Lets them join again (iOS `unbanClubUser`). */
  unbanUser_1: (clubId: string, userId: string) =>
    unwrap(
      "unbanUser_1",
      client.DELETE("/clubs/{clubId}/bans/{userId}", {
        params: { path: { clubId, userId } },
      }),
    ),
});
