// The membership tiers step of the club sheet and the members-only event gate (iOS MembershipTiersPage).
import type { TierLike } from "./subscription";

/** The tiers on offer: all of them, or only the event's allowed ones, in the club's order. */
export function offeredTiers<T extends TierLike>(tiers: readonly T[], allowedTierIds: ReadonlySet<string> | null): T[] {
  const list = allowedTierIds ? tiers.filter((t) => allowedTierIds.has(t.id)) : [...tiers];
  return list.sort((a, b) => a.sortOrder - b.sortOrder);
}

/** The user's tier already lets them into the event. Only in the event gate. */
export function currentTierCounts(
  allowedTierIds: ReadonlySet<string> | null,
  current: TierLike | null,
  offered: readonly TierLike[],
): boolean {
  if (!allowedTierIds || !current) return false;
  return offered.some((t) => t.id === current.id);
}

/** The picked tier, unless it's the one the user is already on. */
export function selectedTier<T extends TierLike>(
  selectedTierId: string | null,
  current: TierLike | null,
  offered: readonly T[],
): T | null {
  if (!selectedTierId || selectedTierId === current?.id) return null;
  return offered.find((t) => t.id === selectedTierId) ?? null;
}

/** The picked row, or the current tier while nothing is picked. */
export function highlightedTierId(selectedTierId: string | null, current: TierLike | null): string | null {
  return selectedTierId ?? current?.id ?? null;
}

export type TiersBar<T extends TierLike = TierLike> =
  | { kind: "reviewPriceChange" }
  | { kind: "fixPayment" }
  | { kind: "continueCurrent" }
  | { kind: "joinFree"; tier: T }
  | { kind: "review"; tier: T; label: string }
  | { kind: "chooseTier" };

/** The step's bottom bar: the first that applies (MembershipTiersPage.bottomBar). */
export function tiersPageBar<T extends TierLike>(input: {
  hasOngoingPriceChange: boolean;
  isPastDue: boolean;
  currentTierCounts: boolean;
  selected: T | null;
  isFirstJoin: boolean;
}): TiersBar<T> {
  if (input.hasOngoingPriceChange) return { kind: "reviewPriceChange" };
  if (input.isPastDue) return { kind: "fixPayment" };
  if (input.currentTierCounts && input.selected === null) return { kind: "continueCurrent" };
  if (input.selected) {
    if (input.isFirstJoin && input.selected.monthlyPrice === 0) return { kind: "joinFree", tier: input.selected };
    return {
      kind: "review",
      tier: input.selected,
      label: input.isFirstJoin ? "Continue" : `Switch to ${input.selected.name}`,
    };
  }
  return { kind: "chooseTier" };
}

/** Every offered tier is given out by admins and the current one doesn't count. */
export function showAdminOnlyNotice(offered: readonly TierLike[], currentCounts: boolean): boolean {
  return offered.length > 0 && offered.every((t) => !t.isPickable) && !currentCounts;
}

/** The step's header. `**x**` marks bold. */
export function tiersHeader(input: {
  isEventGate: boolean;
  clubTitle: string;
  current: TierLike | null;
  currentTierCounts: boolean;
}): { title: string; subtitle: string } {
  if (!input.isEventGate) {
    return { title: "Choose a membership", subtitle: `Pick a tier to join **${input.clubTitle}**.` };
  }
  if (input.current && !input.currentTierCounts) {
    return {
      title: "Members only",
      subtitle: `Your tier **${input.current.name}** isn't included in this event. Switch to one of these to take part.`,
    };
  }
  return {
    title: "Members only",
    subtitle: `This event is for members of **${input.clubTitle}** on the tiers below. Join with one to take part.`,
  };
}

/** One tier to pick from: pick it (EventJoinModel.loadMembership). */
export function preselectSingle(tiers: readonly TierLike[], allowedTierIds: ReadonlySet<string>): string | null {
  const pickable = tiers.filter((t) => allowedTierIds.has(t.id) && t.isPickable);
  return pickable.length === 1 ? (pickable[0]?.id ?? null) : null;
}
