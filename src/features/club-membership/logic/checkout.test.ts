import { describe, expect, it } from "vitest";
import type { TierLike } from "./subscription";
import { breakdown, checkoutCtaTitle, checkoutNotice, checkoutOutcome, isPaidToPaid, isSetupIntentSecret } from "./checkout";

const tier = (name: string, monthlyPrice: number): TierLike => ({ id: name, name, monthlyPrice, isPickable: true, sortOrder: 0 });
const free = tier("Free", 0);
const silver = tier("Silver", 3);
const gold = tier("Gold", 5);
const end = new Date(2026, 11, 1, 12).toISOString();

describe("checkoutNotice (TierCheckoutView.notificationBlock)", () => {
  it("explains renewals on a first join", () => {
    expect(checkoutNotice({ kind: "initialJoin" }, "IMMEDIATE", gold, null).text).toBe(
      "Your subscription renews monthly. Cancel anytime from the club page.",
    );
  });
  it("starts immediately from a free tier", () => {
    expect(checkoutNotice({ kind: "switching", current: free }, "IMMEDIATE", gold, null).text).toBe(
      "Your new tier starts immediately. Your card will be charged now.",
    );
    expect(checkoutNotice({ kind: "switching", current: free }, "IMMEDIATE", tier("Basic", 0), null).text).toBe(
      "Your new tier starts immediately. There's nothing to pay.",
    );
  });
  it("credits or warns on an immediate switch from a paid tier", () => {
    expect(checkoutNotice({ kind: "switching", current: silver }, "IMMEDIATE", gold, null)).toEqual({
      tone: "accent",
      icon: "info",
      text: "Your new tier starts now. Unused time on **Silver** is credited toward this switch.",
    });
    expect(checkoutNotice({ kind: "switching", current: silver }, "IMMEDIATE", free, null)).toEqual({
      tone: "warning",
      icon: "warning",
      text: "Your new tier starts now. Remaining time on **Silver** isn't refunded.",
    });
  });
  it("dates a scheduled switch, or says the end of your period", () => {
    expect(checkoutNotice({ kind: "switching", current: silver }, "NEXT_PERIOD", gold, end).text).toBe(
      "Your new tier starts on **1 Dec 2026**. No payment now — your saved card will be charged automatically.",
    );
    expect(checkoutNotice({ kind: "switching", current: silver }, "NEXT_PERIOD", free, null).text).toBe(
      "Your new tier starts on **the end of your period**. You'll keep your **Silver** benefits until then — nothing to pay.",
    );
  });
});

describe("checkoutCtaTitle", () => {
  it("matches iOS per mode and timing", () => {
    expect(checkoutCtaTitle({ kind: "initialJoin" }, "IMMEDIATE", gold)).toBe("Pay");
    expect(checkoutCtaTitle({ kind: "switching", current: free }, "IMMEDIATE", gold)).toBe("Confirm and pay");
    expect(checkoutCtaTitle({ kind: "switching", current: gold }, "IMMEDIATE", free)).toBe("Confirm switch");
    expect(checkoutCtaTitle({ kind: "switching", current: gold }, "NEXT_PERIOD", free)).toBe("Schedule switch");
  });
  it("offers Change your card only paid to paid", () => {
    expect(isPaidToPaid({ kind: "switching", current: silver }, gold)).toBe(true);
    expect(isPaidToPaid({ kind: "switching", current: free }, gold)).toBe(false);
    expect(isPaidToPaid({ kind: "initialJoin" }, gold)).toBe(false);
  });
});

describe("breakdown", () => {
  it("uses the server's prices and shows credit only above 0", () => {
    expect(breakdown({ tierPrice: 5, overallCredit: 2, remainingCredit: 0.5, totalPrice: 3 }, 5)).toEqual({
      subtotal: 5,
      credit: 2,
      total: 3,
      remainingCredit: 0.5,
    });
    expect(breakdown({ tierPrice: 5, overallCredit: 0, totalPrice: 5 }, 5)).toEqual({
      subtotal: 5,
      credit: null,
      total: 5,
      remainingCredit: null,
    });
  });
  it("falls back to the list price without fees", () => {
    expect(breakdown(null, 7.5)).toEqual({ subtotal: 7.5, credit: null, total: 7.5, remainingCredit: null });
  });
});

describe("checkoutOutcome", () => {
  it("is scheduled for NEXT_PERIOD or when the backend says so", () => {
    expect(checkoutOutcome({ kind: "switching", current: gold }, "NEXT_PERIOD", false)).toBe("switchedScheduled");
    expect(checkoutOutcome({ kind: "switching", current: gold }, "IMMEDIATE", true)).toBe("switchedScheduled");
  });
  it("is subscribed on a first join, else switched now", () => {
    expect(checkoutOutcome({ kind: "initialJoin" }, "IMMEDIATE", undefined)).toBe("subscribed");
    expect(checkoutOutcome({ kind: "switching", current: free }, "IMMEDIATE", false)).toBe("switchedImmediate");
  });
  it("tells a SetupIntent from a PaymentIntent", () => {
    expect(isSetupIntentSecret("seti_123_secret_abc")).toBe(true);
    expect(isSetupIntentSecret("pi_123_secret_abc")).toBe(false);
  });
});
