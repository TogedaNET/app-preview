// The banned list's rules, ported from iOS `Core/Bans` (SPEC rules 1-6, 11-13). Pure: the routes
// use the gate, the screen uses the labels, and the unban uses the cache edit, none of them needing
// React or a backend. iOS has no unit tests for `Core/Bans`, so the cases come from the Swift source.
import type { InfiniteData } from "@tanstack/react-query";
import { formatLongDate, formatShortDate } from "~/lib/format/dates";
import type { Page } from "~/lib/query/paged-list";

/** The cache's own shape for one banned list, as `usePagedList` stores it. */
export type BannedListData<T> = InfiniteData<Page<T>, number>;

// ── Who may manage bans ───────────────────────────────────────────────────────
// The backend refuses anyone else too, but a route that shapes other people's names and photos
// checks for itself (CLAUDE.md § Security). The roles are `PostResponseDto.currentUserRole`
// (HOST | CO_HOST | NORMAL) and `ClubDto.currentUserRole` (ADMIN | MEMBER); both are optional in the
// spec, and an absent role is never staff.

/** An event's bans: its host and co-hosts (`UsersListView.swift:214`, `isHostOrCoHost`). */
export function isEventBanManager(role: string | null | undefined): boolean {
  return role === "HOST" || role === "CO_HOST";
}

/** A club's bans: its admins (`ClubMembersListView.swift:125`). */
export function isClubBanManager(role: string | null | undefined): boolean {
  return role === "ADMIN";
}

// ── What the screen says ──────────────────────────────────────────────────────

/** "1 banned" or "N banned" (`BannedUsersView.swift:38`). */
export function bannedCountLabel(total: number): string {
  return total === 1 ? "1 banned" : `${total} banned`;
}

/**
 * "Banned 5 Dec" (`BannedUsersView.swift:118`, iOS `formatDateToDayAndMonthString`, `"d MMM"`).
 * A ban from an earlier year carries its year: iOS prints a two-year-old ban as a bare "5 Dec",
 * which is wrong rather than terse, and this repo already made that call in `formatCardDate`.
 */
export function bannedAtLabel(bannedAt: Date, now: Date): string {
  const sameYear = bannedAt.getFullYear() === now.getFullYear();
  return `Banned ${sameYear ? formatShortDate(bannedAt) : formatLongDate(bannedAt)}`;
}

/** The entry row's wording (`UserBannedTab.swift:28-40`), for `entryRowCaption`. */
export const BANNED_ENTRY = {
  title: "View Banned List.",
  single: (name: string) => `${name} was removed`,
  others: (name: string) => `${name} & others`,
} as const;

// ── After an unban ────────────────────────────────────────────────────────────

/**
 * The row leaves the list and the count drops by one, never below zero
 * (`BannedUsersViewModel.swift:88-91`). Every page's `total` is corrected, not just the one the row
 * sat on, so whichever page the screen reads its count from is right. An id that isn't in the list
 * changes nothing, which is what a second press of a button already pressed must do.
 */
export function removeBanned<T extends { id: string }>(
  data: BannedListData<T> | undefined,
  userId: string,
): BannedListData<T> | undefined {
  if (!data) return data;
  const present = data.pages.some((page) => page.items.some((item) => item.id === userId));
  if (!present) return data;
  return {
    ...data,
    pages: data.pages.map((page) => ({
      ...page,
      items: page.items.filter((item) => item.id !== userId),
      ...(page.total === undefined ? {} : { total: Math.max(0, page.total - 1) }),
    })),
  };
}
