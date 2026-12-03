// The tier checkout (iOS TierCheckoutView): what it says, what its button says, and what it did.
import type { SubscriptionTiming } from "~/lib/api/types";
import { formatLongDate, parseDateTime } from "~/lib/format/dates";
import type { TierLike } from "./subscription";

export type CheckoutMode = { kind: "initialJoin" } | { kind: "switching"; current: TierLike };

export type CheckoutOutcome = "subscribed" | "switchedImmediate" | "switchedScheduled";

export type CheckoutNotice = {
  /** accent: the tier's colour; warning: orange. */
  tone: "accent" | "warning";
  icon: "info" | "warning" | "clock";
  /** `**x**` marks bold. */
  text: string;
};

/** "1 Dec 2026", or "the end of your period" when the date is unknown. */
export function periodEndText(currentPeriodEnd: string | null | undefined): string {
  const date = parseDateTime(currentPeriodEnd);
  return date ? formatLongDate(date) : "the end of your period";
}

export function checkoutNotice(
  mode: CheckoutMode,
  timing: SubscriptionTiming,
  target: TierLike,
  currentPeriodEnd: string | null | undefined,
): CheckoutNotice {
  const targetPaid = target.monthlyPrice > 0;
  if (mode.kind === "initialJoin") {
    return { tone: "accent", icon: "info", text: "Your subscription renews monthly. Cancel anytime from the club page." };
  }
  const current = mode.current;
  if (current.monthlyPrice === 0) {
    return {
      tone: "accent",
      icon: "info",
      text: targetPaid
        ? "Your new tier starts immediately. Your card will be charged now."
        : "Your new tier starts immediately. There's nothing to pay.",
    };
  }
  if (timing === "IMMEDIATE") {
    return targetPaid
      ? {
          tone: "accent",
          icon: "info",
          text: `Your new tier starts now. Unused time on **${current.name}** is credited toward this switch.`,
        }
      : {
          tone: "warning",
          icon: "warning",
          text: `Your new tier starts now. Remaining time on **${current.name}** isn't refunded.`,
        };
  }
  const dateText = periodEndText(currentPeriodEnd);
  return {
    tone: "accent",
    icon: "clock",
    text: targetPaid
      ? `Your new tier starts on **${dateText}**. No payment now — your saved card will be charged automatically.`
      : `Your new tier starts on **${dateText}**. You'll keep your **${current.name}** benefits until then — nothing to pay.`,
  };
}

export function checkoutCtaTitle(mode: CheckoutMode, timing: SubscriptionTiming, target: TierLike): string {
  if (mode.kind === "initialJoin") return "Pay";
  if (timing === "IMMEDIATE") return target.monthlyPrice > 0 ? "Confirm and pay" : "Confirm switch";
  return "Schedule switch";
}

/** A paid→paid switch charges the card on file: the one case that offers "Change your card". */
export function isPaidToPaid(mode: CheckoutMode, target: TierLike): boolean {
  return mode.kind === "switching" && mode.current.monthlyPrice > 0 && target.monthlyPrice > 0;
}

export type Breakdown = {
  subtotal: number;
  /** Shown as "Credit available −€x" only when above 0. */
  credit: number | null;
  total: number;
  /** Shown as "€x credit remains for future charges." only when there is credit. */
  remainingCredit: number | null;
};

/** The server's prices, or the tier's list price while they're missing. Never client math. */
export function breakdown(
  fees: { tierPrice?: number; overallCredit?: number; remainingCredit?: number; totalPrice?: number } | null,
  listPrice: number,
): Breakdown {
  const credit = fees?.overallCredit ?? 0;
  return {
    subtotal: fees?.tierPrice ?? listPrice,
    credit: credit > 0 ? credit : null,
    total: fees?.totalPrice ?? listPrice,
    remainingCredit: credit > 0 ? (fees?.remainingCredit ?? 0) : null,
  };
}

export function checkoutOutcome(
  mode: CheckoutMode,
  timing: SubscriptionTiming,
  scheduledForNextPeriod: boolean | undefined,
): CheckoutOutcome {
  if (timing === "NEXT_PERIOD" || scheduledForNextPeriod === true) return "switchedScheduled";
  return mode.kind === "initialJoin" ? "subscribed" : "switchedImmediate";
}

/** A Stripe client secret for a SetupIntent (a card update, nothing charged). */
export function isSetupIntentSecret(clientSecret: string): boolean {
  return clientSecret.startsWith("seti_");
}
