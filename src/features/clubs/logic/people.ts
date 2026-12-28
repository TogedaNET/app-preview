// The club members screen's rules (SPEC rules 2-21, `ClubMembersListView.swift`,
// `ChangeMemberTierSheet.swift`). Pure: the routes gate with them, the screen draws with them, and
// the tests pin the whole matrix instead of leaving it in JSX. iOS has no unit tests for any club
// screen, so the cases come from the Swift and from the spec.
import type { Club, ClubMemberRole, ClubTier, ExtendedMiniUserForClub, MiniUser } from "~/lib/api/types";
import type { ClubJoinRequest } from "~/lib/api/types";
import { toPersonRow } from "~/features/events/logic/participant-row";
import type { ClubMemberRow, ClubRequestRow, MemberTab } from "~/lib/app-api/types/clubs";
import { given } from "~/lib/dto/given";

/**
 * A club's admins are its owner and whoever the owner promoted (`ClubDto.currentUserRole`, which the
 * spec marks optional — an absent role is never an admin). `isClubBanManager`
 * (`features/moderation/logic/banned-list.ts`) is the same predicate under 3.4's name, for a
 * different right; they are deliberately two statements rather than one shared one.
 */
export const isClubAdmin = (role: ClubMemberRole | "NORMAL" | null | undefined): boolean => role === "ADMIN";

// ── Who may act (SPEC § 4) ────────────────────────────────────────────────────

/** What one read of the club tells a write route about this viewer. */
export type ClubGate = {
  isAdmin: boolean;
  isOwner: boolean;
  ownerId: string;
  hasTiers: boolean;
  tiers: ClubTier[];
};

/**
 * The gate, from a club read as the viewer. `viewerId` is `user.username` — the claim the backend
 * keys people on, which `owner.id` carries — never `sub` (3.3's hour-long trap).
 */
export function clubGateFrom(club: Club, viewerId: string): ClubGate {
  return {
    isAdmin: isClubAdmin(club.currentUserRole),
    isOwner: club.owner.id === viewerId,
    ownerId: club.owner.id,
    hasTiers: club.hasTiers === true,
    tiers: club.tiers ?? [],
  };
}

/** Why a tier assignment was refused, or `null` when it may go ahead (SPEC § 4). */
export type TierRefusal = "notOwner" | "unknownTier" | "paidTier";

/**
 * Who may assign which tier: the owner, and only a **free** tier of **this** club. Rule 16 lives
 * here as well as in the sheet, because a menu is not a gate — iOS only dims the paid rows.
 *
 * What this cannot check is rule 17, whether the *member* is already on a paid tier: the backend has
 * no "read one member" operation, only paged lists, so that stays a UI rule plus whatever
 * `assignFreeTierToMember` itself refuses.
 */
export function tierAssignmentRefusal(gate: ClubGate, tierId: string): TierRefusal | null {
  if (!gate.isOwner) return "notOwner";
  const tier = gate.tiers.find((candidate) => candidate.id === tierId);
  if (!tier) return "unknownTier";
  if (tier.monthlyPrice > 0) return "paidTier";
  return null;
}

/**
 * Whether this viewer may remove or demote that person. The **owner is never a target**: iOS's menu
 * cannot offer it (their row is an ADMIN row), but a crafted request could, and a club whose owner
 * has been thrown out of it has no one who can act.
 */
export function mayActOnMember(gate: ClubGate, targetId: string, need: "admin" | "owner"): boolean {
  if (targetId === gate.ownerId) return false;
  return need === "owner" ? gate.isOwner : gate.isAdmin;
}

// ── The tabs (SPEC rule 2) ────────────────────────────────────────────────────

/** All and Mutual always; No-Tier only for an admin of a club with tiers (`:88`). */
export function memberTabs(context: { hasTiers: boolean; isAdmin: boolean }): MemberTab[] {
  const tabs: MemberTab[] = ["all", "mutual"];
  if (context.hasTiers && context.isAdmin) tabs.push("no-tier");
  return tabs;
}

// ── The ⋯ menu (SPEC rules 5-9) ───────────────────────────────────────────────

export type ClubMemberAction = "makeAdmin" | "removeAdmin" | "changeTier" | "remove";

/** What the screen knows about the viewer and the club when it draws a row's menu. */
export type MemberActionContext = {
  /** `user.username`, so the viewer's own row has no menu. */
  viewerId: string;
  isAdmin: boolean;
  isOwner: boolean;
  /** `club.currentUserStatus === "PARTICIPATING"` (`:296`). */
  isParticipating: boolean;
  hasTiers: boolean;
};

/**
 * The actions this viewer may take on this row, in iOS's order (`:293-358`).
 *
 * Empty for the viewer's own row and for anyone who is not a participating admin. The owner gets the
 * role and tier rows; every admin gets Remove, and never on another admin — so an admin who is not
 * the owner gets Remove alone, which is iOS's matrix exactly.
 */
export function memberActions(
  row: Pick<ClubMemberRow, "id" | "type">,
  context: MemberActionContext,
): ClubMemberAction[] {
  if (row.id === context.viewerId || !context.isParticipating || !context.isAdmin) return [];

  const actions: ClubMemberAction[] = [];
  if (context.isOwner) {
    if (row.type === "MEMBER") actions.push("makeAdmin");
    else actions.push("removeAdmin");
    if (row.type === "MEMBER" && context.hasTiers) actions.push("changeTier");
  }
  if (row.type !== "ADMIN") actions.push("remove");
  return actions;
}

// ── Tiers on a row (SPEC rules 11-12) ─────────────────────────────────────────

/** The club tier a member is on, when the club has tiers and the tier is still one of them. */
export function memberTier(row: Pick<ClubMemberRow, "tierId">, tiers: readonly ClubTier[]): ClubTier | null {
  if (!row.tierId) return null;
  return tiers.find((tier) => tier.id === row.tierId) ?? null;
}

/** On a paid tier: what decides the refund sentence and the "Refunding…" label (`:526-533`). */
export function onPaidTier(row: Pick<ClubMemberRow, "tierId">, tiers: readonly ClubTier[]): boolean {
  const tier = memberTier(row, tiers);
  return tier !== null && tier.monthlyPrice > 0;
}

/** iOS's two messages under "Remove <name>?" (`:272-275`), verbatim. */
export function removeMessage(paid: boolean): string {
  const banned = "Banned people can't join again until an admin unbans them.";
  return paid ? `Their last payment will be refunded automatically. ${banned}` : banned;
}

/** The row's trailing label while a removal runs (`:578`). */
export const removeBusyLabel = (paid: boolean): string => (paid ? "Refunding…" : "Removing…");

// ── The Change Tier sheet (SPEC rules 15-19) ──────────────────────────────────

/** The tiers in the order the sheet lists them (`ChangeMemberTierViewModel.load`). */
export const sortedTiers = (tiers: readonly ClubTier[]): ClubTier[] =>
  [...tiers].sort((a, b) => a.sortOrder - b.sortOrder);

/** Which of them an owner may actually assign: the free ones (`:225`). */
export const assignableTiers = (tiers: readonly ClubTier[]): ClubTier[] =>
  tiers.filter((tier) => tier.monthlyPrice === 0);

export type TierSheetState = {
  /** The member pays for their tier: nothing can be picked and there is no Save (rule 17). */
  readOnly: boolean;
  /** "Current tier" or "Pick a new tier for" (`:131`). */
  heading: string;
  /** The line under the name, when there is one (`:150`). */
  note: string | null;
  /** The lock block, only in the read-only state (`:170`). */
  lock: string | null;
  tiers: ClubTier[];
};

const PAID_LOCK = "This member has a paid subscription. Only the member can change their tier.";
const FREE_ONLY = "Owners can only assign free tiers.";

/** The sheet's whole shape for one member, so the component only draws it. */
export function tierSheetState(row: Pick<ClubMemberRow, "tierId">, tiers: readonly ClubTier[]): TierSheetState {
  const sorted = sortedTiers(tiers);
  const readOnly = onPaidTier(row, sorted);
  const hasPaid = sorted.some((tier) => tier.monthlyPrice > 0);
  return {
    readOnly,
    heading: readOnly ? "Current tier" : "Pick a new tier for",
    note: !readOnly && hasPaid ? FREE_ONLY : null,
    lock: readOnly ? PAID_LOCK : null,
    tiers: sorted,
  };
}

/** Save is live only once a different, assignable tier is picked (`:43-47`). */
export function canSaveTier(picked: string | null, state: TierSheetState, current: string | undefined): boolean {
  if (state.readOnly || !picked || picked === current) return false;
  return assignableTiers(state.tiers).some((tier) => tier.id === picked);
}

// ── What leaves the server (SPEC § 5) ─────────────────────────────────────────

/**
 * One member, cut to what the row draws. `ExtendedMiniUserForClub` wraps a `MiniUser` — home
 * coordinates, birth date, occupation — and a `ClubSubscriptionDto` — a credit balance, a currency,
 * a period end, a pending tier, a price-change status. A row shows a name, a photo, a seal, an Admin
 * badge and a tier name, so that is all it gets; the tier's colour and price come from the club's own
 * tier list, which the club page already publishes.
 */
export function toClubMemberRow(entry: ExtendedMiniUserForClub): ClubMemberRow {
  return {
    ...toPersonRow(entry.user),
    type: entry.type,
    ...(entry.subscription ? { tierId: entry.subscription.tierId, tierName: entry.subscription.tierName } : {}),
  };
}

/**
 * One join request. `ClubJoinRequestDto.user` is optional in the spec, and iOS skips a request
 * without one (`ClubJoinRequestsView.swift:44`), so the caller filters first — hence the `MiniUser`
 * argument rather than the whole DTO.
 */
export function toClubRequestRow(user: MiniUser, request: Pick<ClubJoinRequest, "expiration" | "tier">): ClubRequestRow {
  return {
    ...toPersonRow(user),
    // `given`, not `=== undefined`: the spec marks expiration optional and this backend fills an
    // optional field with an explicit null, which `daysLeftLabel` then reads as "0 days left" —
    // a request that looks like it expires today when it has no expiry at all.
    ...(given(request.expiration) ? { expiration: request.expiration } : {}),
    ...(request.tier ? { tier: { id: request.tier.id, name: request.tier.name, colour: request.tier.colour } } : {}),
  };
}
