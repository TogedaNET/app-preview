// What the viewer's club subscription means (iOS MembershipTiersPage extensions, ClubTiersListView).
import type { ClubSubscription, ClubTier } from "~/lib/api/types";

/** The tier fields the membership rules read. */
export type TierLike = Pick<ClubTier, "id" | "name" | "monthlyPrice" | "isPickable" | "sortOrder">;

export type SubscriptionLike = Pick<
  ClubSubscription,
  | "status"
  | "tierId"
  | "tierName"
  | "cancelAtPeriodEnd"
  | "currentPeriodEnd"
  | "pendingTierId"
  | "pendingTierStartDate"
  | "priceChangeStatus"
>;

/** The subscription that makes the user a member now. A canceled one doesn't. */
export function activeSubscription<S extends SubscriptionLike>(sub: S | null | undefined): S | null {
  if (!sub) return null;
  return sub.status === "ACTIVE" || sub.status === "PAST_DUE" || sub.status === "INCOMPLETE" ? sub : null;
}

/** No active subscription: joining, not switching. */
export function isFirstJoin(sub: SubscriptionLike | null | undefined): boolean {
  return activeSubscription(sub) === null;
}

/** The tier of the active subscription, when it's among the loaded tiers. */
export function currentTier<T extends TierLike>(tiers: readonly T[], sub: SubscriptionLike | null | undefined): T | null {
  const active = activeSubscription(sub);
  if (!active) return null;
  return tiers.find((t) => t.id === active.tierId) ?? null;
}

/** An unresolved price change blocks switching tiers. It needs the change's details to act on. */
export function hasOngoingPriceChange(sub: SubscriptionLike | null | undefined, pendingPriceChange: unknown): boolean {
  return sub?.priceChangeStatus === "PRICE_CHANGE_ONGOING" && pendingPriceChange != null;
}

export function isPastDue(sub: SubscriptionLike | null | undefined): boolean {
  return sub?.status === "PAST_DUE";
}

export type TierBadge =
  | { kind: "current" }
  | { kind: "ending"; date: string }
  | { kind: "scheduled"; date: string };

/**
 * The badge on a tier row. `manager` follows ClubTiersListView, `join` MembershipTiersPage: they
 * differ only for a canceled subscription still marked to end, which the join page doesn't badge.
 */
export function rowBadge(
  tierId: string,
  sub: SubscriptionLike | null | undefined,
  context: "manager" | "join",
): TierBadge | null {
  const start = sub?.pendingTierStartDate ?? sub?.currentPeriodEnd;
  if (sub?.pendingTierId && sub.pendingTierId === tierId && start) {
    // An unaccepted price change comes back as a pending "switch" to the same tier:
    // that date is when the current price ends, not a start.
    if (sub.priceChangeStatus === "PRICE_CHANGE_ONGOING" && sub.pendingTierId === sub.tierId) {
      return { kind: "ending", date: start };
    }
    return { kind: "scheduled", date: start };
  }
  if (context === "join") {
    const active = activeSubscription(sub);
    if (active?.tierId !== tierId) return null;
    if (active.cancelAtPeriodEnd === true && active.currentPeriodEnd) {
      return { kind: "ending", date: active.currentPeriodEnd };
    }
    return { kind: "current" };
  }
  if (sub?.tierId !== tierId) return null;
  if (sub.cancelAtPeriodEnd === true && sub.currentPeriodEnd) {
    return { kind: "ending", date: sub.currentPeriodEnd };
  }
  return activeSubscription(sub) ? { kind: "current" } : null;
}
