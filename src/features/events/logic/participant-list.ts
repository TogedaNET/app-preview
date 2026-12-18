// Editing a loaded people list in place (SPEC rules 19-22). iOS edits three `@Published` arrays at
// once (`EventViewModel.swift:67-99`, `UsersListView.swift:750-756`); the web applies the same four
// edits to every cached page of every participants list. Pure functions over the cache's own shape,
// so a removal or a check-in can be checked without React.
import type { InfiniteData } from "@tanstack/react-query";
import type { Page } from "~/lib/query/paged-list";

export type ListData<T> = InfiniteData<Page<T>, number>;

/** Maps every page's items, keeping the page boundaries and the page params as they are. */
function mapPages<T>(data: ListData<T>, change: (items: T[]) => T[]): ListData<T> {
  return { ...data, pages: data.pages.map((page) => ({ ...page, items: change(page.items) })) };
}

/** Drops one person from every page (a removal, a refund, an answered request). */
export function removeFromList<T extends { id: string }>(data: ListData<T> | undefined, id: string): ListData<T> | undefined {
  if (!data) return data;
  return mapPages(data, (items) => items.filter((item) => item.id !== id));
}

/** Replaces one person's row wherever it appears (what a check-in answers). */
export function replaceInList<T extends { id: string }>(data: ListData<T> | undefined, row: T): ListData<T> | undefined {
  if (!data) return data;
  return mapPages(data, (items) => items.map((item) => (item.id === row.id ? row : item)));
}

/** Rewrites one person's row from the row itself (an arrival, a co-host change). */
export function patchInList<T extends { id: string }>(
  data: ListData<T> | undefined,
  id: string,
  change: (row: T) => T,
): ListData<T> | undefined {
  if (!data) return data;
  return mapPages(data, (items) => items.map((item) => (item.id === id ? change(item) : item)));
}

/**
 * Puts people at the top of the first page (waitlisted people moving in, as iOS inserts them at
 * index 0). Nobody already in the list is added again, and nothing is added to a list that has not
 * loaded — there is no page 0 to put them on, and the next read brings them anyway.
 */
export function prependToList<T extends { id: string }>(
  data: ListData<T> | undefined,
  rows: readonly T[],
): ListData<T> | undefined {
  if (!data || rows.length === 0) return data;
  const present = new Set(data.pages.flatMap((page) => page.items.map((item) => item.id)));
  const fresh = rows.filter((row) => !present.has(row.id));
  if (fresh.length === 0) return data;
  const [first, ...rest] = data.pages;
  if (!first) return data;
  return { ...data, pages: [{ ...first, items: [...fresh, ...first.items] }, ...rest] };
}

/** Every id a loaded list is holding, for the "already a participant" check. */
export function idsInList<T extends { id: string }>(data: ListData<T> | undefined): Set<string> {
  return new Set((data?.pages ?? []).flatMap((page) => page.items.map((item) => item.id)));
}
