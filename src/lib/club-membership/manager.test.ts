import { describe, expect, it } from "vitest";
import {
  hasBottomContent,
  leaveAlertMessage,
  managerCta,
  managerIsPastDue,
  managerMode,
  pendingBanner,
  renewalLine,
  retryMessage,
  retryResult,
  selectedDiffersFromCurrent,
  showLeaveLink,
  undoOrResumeMessages,
  updateCardMessage,
} from "./manager";
import type { SubscriptionLike, TierLike } from "./subscription";

const tier = (id: string, monthlyPrice: number): TierLike => ({
  id,
  name: id[0]?.toUpperCase() + id.slice(1),
  monthlyPrice,
  isPickable: true,
  sortOrder: 0,
});
const free = tier("free", 0);
const gold = tier("gold", 5);
const tiers = [free, gold];
const sub = (over: Partial<SubscriptionLike> = {}): SubscriptionLike => ({ status: "ACTIVE", tierId: "gold", tierName: "Gold", ...over });
const end = new Date(2026, 11, 1, 12).toISOString();

describe("managerMode", () => {
  it("is notSubscribed without an active subscription", () => {
    expect(managerMode(null)).toBe("notSubscribed");
    expect(managerMode(sub({ status: "CANCELED" }))).toBe("notSubscribed");
  });
  it("is pendingCancel when set to end, else activeMember", () => {
    expect(managerMode(sub({ cancelAtPeriodEnd: true }))).toBe("pendingCancel");
    expect(managerMode(sub({ status: "PAST_DUE" }))).toBe("activeMember");
  });
  it("never shows past due to admins", () => {
    expect(managerIsPastDue(false, sub({ status: "PAST_DUE" }))).toBe(true);
    expect(managerIsPastDue(true, sub({ status: "PAST_DUE" }))).toBe(false);
  });
});

describe("managerCta (ClubTiersListView.primaryCTA)", () => {
  const base = { isAdmin: false, hasOngoingPriceChange: false, tiers };
  it("has none for admins", () => {
    expect(managerCta({ ...base, isAdmin: true, mode: "activeMember", selectedTierId: "free", sub: sub() })).toBeNull();
  });
  it("is a Join disabled until a pick when not subscribed", () => {
    expect(managerCta({ ...base, mode: "notSubscribed", selectedTierId: null, sub: null })).toEqual({ kind: "join", disabled: true });
    expect(managerCta({ ...base, mode: "notSubscribed", selectedTierId: "free", sub: null })).toEqual({ kind: "join", disabled: false });
  });
  it("sends a price change to review first", () => {
    const s = sub({ priceChangeStatus: "PRICE_CHANGE_ONGOING" });
    expect(managerCta({ ...base, hasOngoingPriceChange: true, mode: "activeMember", selectedTierId: "free", sub: s })).toEqual({
      kind: "priceChange",
      label: "Review price change first",
    });
    expect(managerCta({ ...base, hasOngoingPriceChange: true, mode: "activeMember", selectedTierId: "gold", sub: s })).toEqual({
      kind: "priceChange",
      label: "See price change",
    });
  });
  it("switches to a different pick", () => {
    expect(managerCta({ ...base, mode: "activeMember", selectedTierId: "free", sub: sub() })).toEqual({
      kind: "switch",
      tierId: "free",
      label: "Switch to Free",
    });
  });
  it("undoes a scheduled switch, or nothing", () => {
    expect(managerCta({ ...base, mode: "activeMember", selectedTierId: "gold", sub: sub({ pendingTierId: "free" }) })?.kind).toBe("undoSwitch");
    expect(managerCta({ ...base, mode: "activeMember", selectedTierId: "gold", sub: sub() })).toBeNull();
  });
  it("resumes a subscription set to end", () => {
    expect(managerCta({ ...base, mode: "pendingCancel", selectedTierId: "gold", sub: sub({ cancelAtPeriodEnd: true }) })).toEqual({
      kind: "resume",
      label: "Resume subscription",
    });
    expect(
      managerCta({ ...base, mode: "pendingCancel", selectedTierId: "gold", sub: sub({ cancelAtPeriodEnd: true, pendingTierId: "free" }) })
        ?.kind,
    ).toBe("undoSwitch");
  });
});

describe("leave link and bottom bar", () => {
  it("never shows the leave link to the owner", () => {
    expect(showLeaveLink({ isAdmin: true, isOwner: true, isParticipating: true, mode: "notSubscribed" })).toBe(false);
    expect(showLeaveLink({ isAdmin: true, isOwner: false, isParticipating: true, mode: "notSubscribed" })).toBe(true);
    expect(showLeaveLink({ isAdmin: false, isOwner: false, isParticipating: false, mode: "activeMember" })).toBe(true);
    expect(showLeaveLink({ isAdmin: false, isOwner: false, isParticipating: false, mode: "notSubscribed" })).toBe(false);
  });
  it("shows the bar as iOS does", () => {
    expect(hasBottomContent({ isAdmin: true, mode: "activeMember", selectedDiffers: true, leaveLink: false, subTierId: "gold" })).toBe(false);
    expect(hasBottomContent({ isAdmin: false, mode: "notSubscribed", selectedDiffers: false, leaveLink: false, subTierId: null })).toBe(true);
    expect(hasBottomContent({ isAdmin: false, mode: "activeMember", selectedDiffers: false, leaveLink: false, subTierId: null })).toBe(false);
    expect(hasBottomContent({ isAdmin: false, mode: "activeMember", selectedDiffers: false, leaveLink: false, subTierId: "gold" })).toBe(true);
  });
  it("words the leave alert by role and tier", () => {
    expect(leaveAlertMessage(true, true)).toMatch(/^You'll lose your admin status/);
    expect(leaveAlertMessage(false, true)).toBe(
      "Your subscription will be canceled immediately (no refund) and you'll be removed from the club right away. You can rejoin later.",
    );
    expect(leaveAlertMessage(false, false)).toBe("You'll be removed from the club right away. You can rejoin later.");
  });
  it("compares the pick with the current tier", () => {
    expect(selectedDiffersFromCurrent("free", "gold")).toBe(true);
    expect(selectedDiffersFromCurrent("gold", "gold")).toBe(false);
    expect(selectedDiffersFromCurrent(null, "gold")).toBe(false);
    expect(selectedDiffersFromCurrent("free", null)).toBe(true);
  });
});

describe("header lines and banners", () => {
  it("shows Renews on only for an active paid tier with nothing scheduled", () => {
    expect(renewalLine("activeMember", sub({ currentPeriodEnd: end }), gold)).toBe("Renews on 1 Dec 2026");
    expect(renewalLine("activeMember", sub({ currentPeriodEnd: end, pendingTierId: "free" }), gold)).toBeNull();
    expect(renewalLine("activeMember", sub({ currentPeriodEnd: end }), free)).toBeNull();
    expect(renewalLine("pendingCancel", sub({ currentPeriodEnd: end }), gold)).toBeNull();
  });
  it("explains a scheduled switch to a known tier", () => {
    expect(pendingBanner(sub({ pendingTierId: "free", pendingTierStartDate: end }), tiers, gold)).toEqual({
      kind: "switch",
      text: "Your **Gold** plan ends on **1 Dec 2026** and you'll switch to **Free**.",
    });
  });
  it("explains an ending subscription", () => {
    expect(pendingBanner(sub({ cancelAtPeriodEnd: true, currentPeriodEnd: end }), tiers, gold)).toEqual({
      kind: "cancel",
      text: "Subscription ends on **1 Dec 2026**. After that, you'll no longer be a member of the club.",
    });
    expect(pendingBanner(sub(), tiers, gold)).toBeNull();
  });
});

describe("switching and recovery", () => {
  it("reads retry answers", () => {
    expect(retryResult({ ok: true, success: true })).toBe("settled");
    expect(retryResult({ ok: true, success: false })).toBe("nothingToRetry");
    expect(retryResult({ ok: false })).toBe("declined");
    expect(retryMessage("settled").text).toBe("Payment successful.");
    expect(retryMessage("nothingToRetry").text).toBe("Refreshed — nothing to retry.");
    expect(retryMessage("declined")).toEqual({ tone: "error", text: "Still declined. Try updating your card." });
    expect(updateCardMessage("settled").text).toBe("Card updated — payment successful.");
    expect(updateCardMessage("nothingToRetry").text).toBe("Card updated.");
    expect(updateCardMessage("declined").text).toBe("Card updated, but the payment is still pending. Try again shortly.");
  });
  it("words undo and resume", () => {
    expect(undoOrResumeMessages(true, "Gold").success).toBe("Scheduled switch canceled — you're staying on Gold.");
    expect(undoOrResumeMessages(false, "Gold").failure).toBe("Couldn't resume your subscription. Please try again.");
  });
});
