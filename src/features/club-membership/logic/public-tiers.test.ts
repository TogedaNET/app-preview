import { describe, expect, it } from "vitest";
import type { ClubTier } from "~/lib/api/types";
import { publicTiers } from "./public-tiers";

const tier = (id: string, sortOrder: number, subscriberCount: number): ClubTier => ({
  benefits: [],
  currencyCode: "EUR",
  discountPercentage: 0,
  id,
  isActive: true,
  isPickable: true,
  monthlyPrice: 0,
  name: id,
  sortOrder,
  subscriberCount,
});

describe("publicTiers", () => {
  it("keeps the club's order and drops the subscriber count", () => {
    const tiers = [tier("Gold", 2, 40), tier("Free", 0, 900), tier("Silver", 1, 120)];
    const shown = publicTiers(tiers);
    expect(shown.map((t) => t.id)).toEqual(["Free", "Silver", "Gold"]);
    expect(shown.every((t) => !("subscriberCount" in t))).toBe(true);
    expect(tiers.map((t) => t.id)).toEqual(["Gold", "Free", "Silver"]);
  });
});
