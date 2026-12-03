// The tier manager a member of a tier club uses (iOS ClubTiersListView).
import type { ClubSubscriptionStatus } from "~/lib/api/types";
import { formatLongDate, parseDateTime } from "~/lib/format/dates";
import { activeSubscription, type SubscriptionLike, type TierLike } from "./subscription";

export type ManagerMode = "notSubscribed" | "activeMember" | "pendingCancel";

export function managerMode(sub: SubscriptionLike | null | undefined): ManagerMode {
  const active = activeSubscription(sub);
  if (!active) return "notSubscribed";
  return active.cancelAtPeriodEnd === true ? "pendingCancel" : "activeMember";
}

/** The card failed: a recovery screen takes over until it's settled. Admins never get it. */
export function managerIsPastDue(isAdmin: boolean, sub: SubscriptionLike | null | undefined): boolean {
  return !isAdmin && sub?.status === "PAST_DUE";
}

/** A picked tier other than the current one (or any pick when there is no current tier). */
export function selectedDiffersFromCurrent(selectedTierId: string | null, subTierId: string | null | undefined): boolean {
  if (selectedTierId && subTierId) return selectedTierId !== subTierId;
  return selectedTierId !== null;
}

export type ManagerCta =
  | { kind: "join"; disabled: boolean }
  | { kind: "priceChange"; label: string }
  | { kind: "switch"; tierId: string; label: string }
  | { kind: "undoSwitch"; label: string }
  | { kind: "resume"; label: string };

/** The primary button (ClubTiersListView.primaryCTA). Admins have none. */
export function managerCta<T extends TierLike>(input: {
  isAdmin: boolean;
  mode: ManagerMode;
  hasOngoingPriceChange: boolean;
  selectedTierId: string | null;
  tiers: readonly T[];
  sub: SubscriptionLike | null | undefined;
}): ManagerCta | null {
  if (input.isAdmin) return null;
  if (input.mode === "notSubscribed") return { kind: "join", disabled: input.selectedTierId === null };
  const differs = selectedDiffersFromCurrent(input.selectedTierId, input.sub?.tierId);
  if (input.hasOngoingPriceChange) {
    return { kind: "priceChange", label: differs ? "Review price change first" : "See price change" };
  }
  const target = differs ? input.tiers.find((t) => t.id === input.selectedTierId) : undefined;
  if (target) return { kind: "switch", tierId: target.id, label: `Switch to ${target.name}` };
  const pendingSwitch = Boolean(input.sub?.pendingTierId);
  if (input.mode === "activeMember") {
    return pendingSwitch ? { kind: "undoSwitch", label: "Undo scheduled switch" } : null;
  }
  // pendingCancel
  if (!input.sub?.tierId) return null;
  return pendingSwitch
    ? { kind: "undoSwitch", label: "Undo scheduled switch" }
    : { kind: "resume", label: "Resume subscription" };
}

/** The leave link. The owner never gets it (R75; iOS shows it to every admin). */
export function showLeaveLink(input: {
  isAdmin: boolean;
  isOwner: boolean;
  isParticipating: boolean;
  mode: ManagerMode;
}): boolean {
  if (input.isOwner) return false;
  return input.isAdmin || input.isParticipating || input.mode === "activeMember" || input.mode === "pendingCancel";
}

/** Whether the bottom bar shows at all (ClubTiersListView.hasBottomContent). */
export function hasBottomContent(input: {
  isAdmin: boolean;
  mode: ManagerMode;
  selectedDiffers: boolean;
  leaveLink: boolean;
  subTierId: string | null | undefined;
}): boolean {
  if (input.isAdmin) return input.leaveLink;
  if (input.mode === "notSubscribed") return true;
  return input.selectedDiffers || input.leaveLink || Boolean(input.subTierId);
}

export function leaveAlertMessage(isAdmin: boolean, currentTierIsPaid: boolean): string {
  if (isAdmin) {
    return "You'll lose your admin status and be removed from the club. If you rejoin later, you'll come back as a regular member.";
  }
  if (currentTierIsPaid) {
    return "Your subscription will be canceled immediately (no refund) and you'll be removed from the club right away. You can rejoin later.";
  }
  return "You'll be removed from the club right away. You can rejoin later.";
}

/** "Renews on 1 Dec 2026": an active paid tier with no switch scheduled. */
export function renewalLine(
  mode: ManagerMode,
  sub: SubscriptionLike | null | undefined,
  current: TierLike | null,
): string | null {
  if (mode !== "activeMember" || sub?.pendingTierId) return null;
  const end = parseDateTime(sub?.currentPeriodEnd);
  if (!end || (current?.monthlyPrice ?? 0) <= 0) return null;
  return `Renews on ${formatLongDate(end)}`;
}

export type PendingBanner =
  | { kind: "switch"; text: string }
  | { kind: "cancel"; text: string };

const dateOrPeriodEnd = (value: string | null | undefined) => {
  const date = parseDateTime(value);
  return date ? formatLongDate(date) : "the end of your period";
};

/** The scheduled switch or the ending subscription. Shown for pendingCancel or a pending switch. */
export function pendingBanner(
  sub: SubscriptionLike | null | undefined,
  tiers: readonly TierLike[],
  current: TierLike | null,
): PendingBanner | null {
  if (!sub) return null;
  const mode = managerMode(sub);
  if (mode !== "pendingCancel" && !sub.pendingTierId) return null;
  const currentName = current?.name ?? sub.tierName ?? "your current tier";
  const pendingTier = sub.pendingTierId ? tiers.find((t) => t.id === sub.pendingTierId) : undefined;
  if (pendingTier) {
    const start = dateOrPeriodEnd(sub.pendingTierStartDate ?? sub.currentPeriodEnd);
    return {
      kind: "switch",
      text: `Your **${currentName}** plan ends on **${start}** and you'll switch to **${pendingTier.name}**.`,
    };
  }
  return {
    kind: "cancel",
    text: `Subscription ends on **${dateOrPeriodEnd(sub.currentPeriodEnd)}**. After that, you'll no longer be a member of the club.`,
  };
}

/** The price-change warning in the manager. */
export function managerPriceChangeText(tierName: string, deadline: string): string {
  return `The price of your **${tierName}** tier is changing. Accept the new price by **${deadline}** or you'll no longer be a member of the club. To switch to another tier, accept or decline the price change first.`;
}

export type RetryResult = "settled" | "nothingToRetry" | "declined";

/** retrySubscriptionPayment: success true / false / an error. */
export function retryResult(response: { ok: boolean; success?: boolean }): RetryResult {
  if (!response.ok) return "declined";
  return response.success === true ? "settled" : "nothingToRetry";
}

export function retryMessage(result: RetryResult): { tone: "success" | "error"; text: string } {
  switch (result) {
    case "settled":
      return { tone: "success", text: "Payment successful." };
    case "nothingToRetry":
      return { tone: "success", text: "Refreshed — nothing to retry." };
    case "declined":
      return { tone: "error", text: "Still declined. Try updating your card." };
  }
}

/** After a new card is saved, the overdue invoice is retried with it. */
export function updateCardMessage(result: RetryResult): { tone: "success" | "error"; text: string } {
  switch (result) {
    case "settled":
      return { tone: "success", text: "Card updated — payment successful." };
    case "nothingToRetry":
      return { tone: "success", text: "Card updated." };
    case "declined":
      return { tone: "error", text: "Card updated, but the payment is still pending. Try again shortly." };
  }
}

export function undoOrResumeMessages(wasScheduledSwitch: boolean, stayingTierName: string) {
  return wasScheduledSwitch
    ? {
        success: `Scheduled switch canceled — you're staying on ${stayingTierName}.`,
        failure: "Couldn't undo the scheduled switch. Please try again.",
      }
    : {
        success: `Subscription resumed — you're staying on ${stayingTierName}.`,
        failure: "Couldn't resume your subscription. Please try again.",
      };
}

/** A subscription status that makes someone a member. */
export function isActiveStatus(status: ClubSubscriptionStatus | null | undefined): boolean {
  return status === "ACTIVE" || status === "PAST_DUE" || status === "INCOMPLETE";
}
