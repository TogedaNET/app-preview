// Changing one card in the pages already loaded, rather than reading the whole feed again: the
// bookmark answers at once (SPEC Adaptation A6), and a sheet's fresh copy updates the card it was
// opened from (SPEC rule 15, iOS's localRefreshEventOnAction). Pure.
import type { ClubStatusResponse } from "~/lib/app-api/types/clubs";
import type { FeedEvent } from "~/lib/app-api/types/feed";
import type { Page } from "~/lib/query/paged-list";

/** What a sheet can tell an event card about itself. */
type EventChange = Pick<FeedEvent, "id" | "currentUserStatus" | "participantsCount" | "status">;

/** What a sheet can tell a club card: its own row carries the standing the sheet re-read. */
type ClubChange = { id: string; status: ClubStatusResponse; hasTiers: boolean; membersCount: number };

/** Replaces one row, leaving every page and row it did not touch exactly as it was. */
function replaceRow<T extends { id: string }>(
  pages: readonly Page<T>[],
  id: string,
  change: (row: T) => T,
): Page<T>[] {
  return pages.map((page) =>
    page.items.some((item) => item.id === id)
      ? { ...page, items: page.items.map((item) => (item.id === id ? change(item) : item)) }
      : page,
  );
}

/**
 * The same pages with one event's `savedByCurrentUser` set. Every other row keeps its identity, so
 * React re-renders the one card that changed; an id that is not in the pages changes nothing, which
 * is what happens when a refresh lands between the press and the answer.
 */
export function toggleSaved<T extends { id: string; savedByCurrentUser: boolean }>(
  pages: readonly Page<T>[],
  id: string,
  saved: boolean,
): Page<T>[] {
  return replaceRow(pages, id, (row) => ({ ...row, savedByCurrentUser: saved }));
}

/**
 * The card a sheet was opened from, told what the sheet learned: where the viewer now stands and
 * how many are going. iOS writes the sheet's whole post back into its feed array; the web writes
 * back only what a card draws, because its row holds nothing else that could have changed.
 */
export function applyEventChange<T extends EventChange>(
  pages: readonly Page<T>[],
  fresh: EventChange,
): Page<T>[] {
  return replaceRow(pages, fresh.id, (row) => ({
    ...row,
    currentUserStatus: fresh.currentUserStatus,
    participantsCount: fresh.participantsCount,
    status: fresh.status,
  }));
}

/** The same for a club card, from the standing its sheet read back. */
export function applyClubStatus<T extends ClubChange>(
  pages: readonly Page<T>[],
  clubId: string,
  status: ClubStatusResponse,
): Page<T>[] {
  return replaceRow(pages, clubId, (row) => ({
    ...row,
    status,
    hasTiers: status.hasTiers,
    membersCount: status.membersCount,
  }));
}
