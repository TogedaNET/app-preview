import { describe, expect, it } from "vitest";
import type { TierLike } from "./subscription";
import {
  currentTierCounts,
  highlightedTierId,
  offeredTiers,
  preselectSingle,
  selectedTier,
  showAdminOnlyNotice,
  tiersHeader,
  tiersPageBar,
} from "./tiers-page";

const tier = (id: string, monthlyPrice = 0, sortOrder = 0, isPickable = true): TierLike => ({
  id,
  name: id[0]?.toUpperCase() + id.slice(1),
  monthlyPrice,
  isPickable,
  sortOrder,
});
const free = tier("free", 0, 0);
const gold = tier("gold", 5, 2);
const silver = tier("silver", 3, 1);

describe("offeredTiers", () => {
  it("sorts by sortOrder and keeps only the allowed ones in the event gate", () => {
    expect(offeredTiers([gold, free, silver], null).map((t) => t.id)).toEqual(["free", "silver", "gold"]);
    expect(offeredTiers([gold, free, silver], new Set(["gold", "free"])).map((t) => t.id)).toEqual(["free", "gold"]);
  });
});

describe("selection", () => {
  it("never selects the current tier", () => {
    expect(selectedTier("gold", gold, [free, gold])).toBeNull();
    expect(selectedTier("free", gold, [free, gold])?.id).toBe("free");
    expect(selectedTier(null, null, [free])).toBeNull();
  });
  it("highlights the pick, else the current tier", () => {
    expect(highlightedTierId("free", gold)).toBe("free");
    expect(highlightedTierId(null, gold)).toBe("gold");
    expect(highlightedTierId(null, null)).toBeNull();
  });
  it("counts the current tier only in the event gate", () => {
    expect(currentTierCounts(null, gold, [gold])).toBe(false);
    expect(currentTierCounts(new Set(["gold"]), gold, [gold])).toBe(true);
    expect(currentTierCounts(new Set(["free"]), gold, [free])).toBe(false);
  });
});

describe("tiersPageBar (MembershipTiersPage.bottomBar)", () => {
  const base = { hasOngoingPriceChange: false, isPastDue: false, currentTierCounts: false, selected: null, isFirstJoin: true };
  it("puts a price change before past due, and past due before a pick", () => {
    expect(tiersPageBar({ ...base, hasOngoingPriceChange: true, isPastDue: true, selected: gold }).kind).toBe("reviewPriceChange");
    expect(tiersPageBar({ ...base, isPastDue: true, selected: gold }).kind).toBe("fixPayment");
  });
  it("continues with a current tier that counts while nothing else is picked", () => {
    expect(tiersPageBar({ ...base, currentTierCounts: true }).kind).toBe("continueCurrent");
    expect(tiersPageBar({ ...base, currentTierCounts: true, selected: gold }).kind).toBe("review");
  });
  it("joins a free tier on a first join right away", () => {
    expect(tiersPageBar({ ...base, selected: free })).toEqual({ kind: "joinFree", tier: free });
  });
  it("reviews a paid tier: Continue on a first join, Switch to <tier> otherwise", () => {
    expect(tiersPageBar({ ...base, selected: gold })).toEqual({ kind: "review", tier: gold, label: "Continue" });
    expect(tiersPageBar({ ...base, selected: gold, isFirstJoin: false })).toEqual({ kind: "review", tier: gold, label: "Switch to Gold" });
    expect(tiersPageBar({ ...base, selected: free, isFirstJoin: false })).toEqual({ kind: "review", tier: free, label: "Switch to Free" });
  });
  it("asks to choose when nothing is picked (or only the current tier)", () => {
    expect(tiersPageBar(base).kind).toBe("chooseTier");
  });
});

describe("notices and header", () => {
  const locked = tier("vip", 0, 0, false);
  it("shows the admin-only notice when nothing is pickable and the current tier doesn't count", () => {
    expect(showAdminOnlyNotice([locked], false)).toBe(true);
    expect(showAdminOnlyNotice([locked], true)).toBe(false);
    expect(showAdminOnlyNotice([locked, gold], false)).toBe(false);
    expect(showAdminOnlyNotice([], false)).toBe(false);
  });
  it("words the header for the club and the event gate", () => {
    expect(tiersHeader({ isEventGate: false, clubTitle: "Runners", current: null, currentTierCounts: false })).toEqual({
      title: "Choose a membership",
      subtitle: "Pick a tier to join **Runners**.",
    });
    expect(tiersHeader({ isEventGate: true, clubTitle: "Runners", current: silver, currentTierCounts: false }).subtitle).toBe(
      "Your tier **Silver** isn't included in this event. Switch to one of these to take part.",
    );
    expect(tiersHeader({ isEventGate: true, clubTitle: "Runners", current: null, currentTierCounts: false })).toEqual({
      title: "Members only",
      subtitle: "This event is for members of **Runners** on the tiers below. Join with one to take part.",
    });
  });
  it("preselects the only pickable allowed tier", () => {
    expect(preselectSingle([free, gold, locked], new Set(["gold", "vip"]))).toBe("gold");
    expect(preselectSingle([free, gold], new Set(["gold", "free"]))).toBeNull();
  });
});
