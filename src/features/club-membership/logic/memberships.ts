// The My Memberships row's status pill (iOS `MembershipRowView.statusInfo`).
import { formatShortDate, parseDate } from "~/lib/format/dates";
import type { MyMembership } from "~/lib/app-api/types/users";

/** `Pill`'s tones, standing in for iOS's orange / accent / green / gray. */
export type MembershipTone = "emerald" | "amber" | "blue" | "neutral";

export type MembershipStatus = { text: string; tone: MembershipTone };

/** The fields the pill reads. A whole `MyMembership` satisfies it. */
export type MembershipStatusFields = Pick<
  MyMembership,
  "status" | "cancelAtPeriodEnd" | "currentPeriodEnd" | "pendingTierId" | "pendingTierStartDate"
>;

/**
 * What the row's pill says, first match wins (iOS `statusInfo`):
 * an ending subscription, then a scheduled switch, then the subscription's own status.
 *
 * The dates are iOS's `d MMM` here — the shorter of its two formats, not the `d MMM yyyy` the tier
 * manager uses. A date that is missing or unreadable falls through to the status, exactly as iOS's
 * `if let` does, so a row never reads "Ends" with nothing after it.
 */
export function membershipStatus(sub: MembershipStatusFields): MembershipStatus {
  const end = parseDate(sub.currentPeriodEnd);
  if (sub.cancelAtPeriodEnd === true && end) {
    return { text: `Ends ${formatShortDate(end)}`, tone: "amber" };
  }
  const start = parseDate(sub.pendingTierStartDate);
  if (sub.pendingTierId && start) {
    return { text: `Switching ${formatShortDate(start)}`, tone: "blue" };
  }
  switch (sub.status) {
    case "ACTIVE":
      return { text: "Active", tone: "emerald" };
    case "PAST_DUE":
      return { text: "Payment due", tone: "amber" };
    case "INCOMPLETE":
      return { text: "Incomplete", tone: "amber" };
    case "CANCELED":
      return { text: "Canceled", tone: "neutral" };
  }
}
