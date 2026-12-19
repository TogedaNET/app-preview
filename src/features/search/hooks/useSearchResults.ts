"use client";

import { usePagedList } from "~/hooks/usePagedList";
import { searchClubsList, searchEventsList, searchPeopleList } from "~/lib/query/search";

/**
 * The three searches, each 15 a page (iOS `HomeViewModel.searchPosts` / `searchUsers` /
 * `searchClubs`).
 *
 * One hook per segment rather than one with a `kind`, because a hook cannot be called conditionally:
 * a single hook would have to start all three lists and throw two away, searching three times for
 * every query typed. The screen mounts the one segment that is on show.
 *
 * `enabled` is not needed: the screen only mounts a list once a query has settled, and the query is
 * part of the key, so an old answer lands under its own query and is never drawn under a newer one.
 */
export const useEventSearch = (query: string) => usePagedList(searchEventsList(query));

export const usePeopleSearch = (query: string) => usePagedList(searchPeopleList(query));

export const useClubSearch = (query: string) => usePagedList(searchClubsList(query));
