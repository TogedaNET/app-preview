// The club steps in front of a members-only event (iOS ClubGate, EventJoinPlan.membershipSteps).
import type { ClubMemberRole, ParticipantStatus } from "~/lib/api/types";

/** The viewer's standing in the event's club. */
export type GateClub = {
  currentUserStatus: ParticipantStatus | "NONE";
  currentUserRole: ClubMemberRole | "NORMAL" | null | undefined;
  askToJoin: boolean;
  subscriptionTierId: string | null;
};

/** The club approves its members and this user isn't one yet. Club admins skip it. */
export function needsApproval(requiredTierIds: readonly string[], club: GateClub): boolean {
  if (requiredTierIds.length === 0) return false;
  if (club.currentUserRole === "ADMIN") return false;
  return club.askToJoin && club.currentUserStatus !== "PARTICIPATING";
}

/** Not a member, or a member on a tier the event doesn't include. Club admins skip it. */
export function needsTier(requiredTierIds: readonly string[], club: GateClub): boolean {
  if (requiredTierIds.length === 0) return false;
  if (club.currentUserRole === "ADMIN") return false;
  if (club.currentUserStatus !== "PARTICIPATING") return true;
  if (!club.subscriptionTierId) return true;
  return !requiredTierIds.includes(club.subscriptionTierId);
}

export type GateStep = "clubRequest" | "tiers" | "review";

/** Approval, then a tier. An ask-to-join club's new member usually needs a tier too. */
export function membershipSteps(requiredTierIds: readonly string[], club: GateClub): GateStep[] {
  if (needsApproval(requiredTierIds, club)) return ["clubRequest", "tiers", "review"];
  if (needsTier(requiredTierIds, club)) return ["tiers", "review"];
  return [];
}

export const EVENT_CLUB_REMOVED_MESSAGE =
  "You were removed from this event's club, so you can't join its events unless a club admin lets you back in.";

export const MEMBERSHIP_STILL_ACTIVATING = "Your membership is still activating. Select Continue in a moment.";
export const MEMBERSHIP_STARTS_LATER = "Your new tier starts later, so you can't join this event with it yet.";

/** The gate facts in a loaded membership (the viewer, their role and their subscription's tier). */
export function gateClubFromMembership(m: {
  club: { currentUserStatus: ParticipantStatus | "NONE"; currentUserRole?: ClubMemberRole | null; askToJoin: boolean };
  subscription: { tierId: string } | null;
}): GateClub {
  return {
    currentUserStatus: m.club.currentUserStatus,
    currentUserRole: m.club.currentUserRole,
    askToJoin: m.club.askToJoin,
    subscriptionTierId: m.subscription?.tierId ?? null,
  };
}
