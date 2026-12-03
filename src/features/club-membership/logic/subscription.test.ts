import { describe, expect, it } from "vitest";
import type { SubscriptionLike, TierLike } from "./subscription";
import { activeSubscription, currentTier, hasOngoingPriceChange, isFirstJoin, isPastDue, rowBadge } from "./subscription";

const tier = (id: string, monthlyPrice = 0): TierLike => ({ id, name: id, monthlyPrice, isPickable: true, sortOrder: 0 });
const sub = (over: Partial<SubscriptionLike> = {}): SubscriptionLike => ({
  status: "ACTIVE",
  tierId: "gold",
  tierName: "Gold",
  ...over,
});

describe("activeSubscription", () => {
  it("counts ACTIVE, PAST_DUE and INCOMPLETE, not CANCELED", () => {
    expect(activeSubscription(sub())).not.toBeNull();
    expect(activeSubscription(sub({ status: "PAST_DUE" }))).not.toBeNull();
    expect(activeSubscription(sub({ status: "INCOMPLETE" }))).not.toBeNull();
    expect(activeSubscription(sub({ status: "CANCELED" }))).toBeNull();
    expect(activeSubscription(null)).toBeNull();
  });
  it("makes a canceled subscriber a first join", () => {
    expect(isFirstJoin(sub({ status: "CANCELED" }))).toBe(true);
    expect(isFirstJoin(sub())).toBe(false);
  });
});

describe("currentTier", () => {
  it("is the active subscription's tier among the loaded tiers", () => {
    expect(currentTier([tier("free"), tier("gold")], sub())?.id).toBe("gold");
    expect(currentTier([tier("free")], sub())).toBeNull();
    expect(currentTier([tier("gold")], sub({ status: "CANCELED" }))).toBeNull();
  });
});

describe("hasOngoingPriceChange / isPastDue", () => {
  it("needs both the ONGOING status and the change's details", () => {
    expect(hasOngoingPriceChange(sub({ priceChangeStatus: "PRICE_CHANGE_ONGOING" }), {})).toBe(true);
    expect(hasOngoingPriceChange(sub({ priceChangeStatus: "PRICE_CHANGE_ONGOING" }), null)).toBe(false);
    expect(hasOngoingPriceChange(sub({ priceChangeStatus: "PRICE_CHANGE_ACCEPTED" }), {})).toBe(false);
  });
  it("is past due only on PAST_DUE", () => {
    expect(isPastDue(sub({ status: "PAST_DUE" }))).toBe(true);
    expect(isPastDue(sub())).toBe(false);
  });
});

describe("rowBadge", () => {
  const end = "2026-12-01T10:00:00Z";
  it("marks a scheduled switch with its start", () => {
    const s = sub({ pendingTierId: "free", pendingTierStartDate: "2026-12-05T00:00:00Z", currentPeriodEnd: end });
    expect(rowBadge("free", s, "manager")).toEqual({ kind: "scheduled", date: "2026-12-05T00:00:00Z" });
    expect(rowBadge("free", s, "join")).toEqual({ kind: "scheduled", date: "2026-12-05T00:00:00Z" });
  });
  it("falls back to the period end for the start", () => {
    expect(rowBadge("free", sub({ pendingTierId: "free", currentPeriodEnd: end }), "manager")).toEqual({
      kind: "scheduled",
      date: end,
    });
  });
  it("shows a price change on the current tier as ending, not starting", () => {
    const s = sub({ pendingTierId: "gold", priceChangeStatus: "PRICE_CHANGE_ONGOING", currentPeriodEnd: end });
    expect(rowBadge("gold", s, "manager")).toEqual({ kind: "ending", date: end });
  });
  it("marks a subscription ending at period end, else current", () => {
    expect(rowBadge("gold", sub({ cancelAtPeriodEnd: true, currentPeriodEnd: end }), "join")).toEqual({ kind: "ending", date: end });
    expect(rowBadge("gold", sub(), "join")).toEqual({ kind: "current" });
    expect(rowBadge("free", sub(), "join")).toBeNull();
  });
  it("differs only for a canceled subscription still marked to end", () => {
    const s = sub({ status: "CANCELED", cancelAtPeriodEnd: true, currentPeriodEnd: end });
    expect(rowBadge("gold", s, "manager")).toEqual({ kind: "ending", date: end });
    expect(rowBadge("gold", s, "join")).toBeNull();
    expect(rowBadge("gold", sub({ status: "CANCELED" }), "manager")).toBeNull();
  });
});
