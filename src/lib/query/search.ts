// The three searches as paged lists (ARCHITECTURE §5). Each query is its own cache entry, which is
// what drops a stale reply: iOS keeps a generation counter and checks it before touching the list
// (`HomeViewModel.swift:101`), while here a late answer lands under the query it was asked for and
// can never be drawn beneath a newer one. The request itself is cancelled too, through the signal.
import { unwrap } from "~/lib/app-api/errors";
import { SEARCH_PAGE_SIZE } from "~/lib/app-api/schemas/search";
import { searchApi } from "~/lib/app-api/search";
import type { SearchPerson } from "~/lib/app-api/types/search";
import type { ClubCardData, EventCardData } from "~/lib/app-api/types/users";
import { searchKeys } from "./keys";
import type { PagedListConfig } from "./paged-list";

export const searchEventsList = (query: string): PagedListConfig<EventCardData> => ({
  key: searchKeys.events(query),
  size: SEARCH_PAGE_SIZE,
  id: (event) => event.id,
  fetchPage: async (page, size, signal) => {
    const answer = unwrap(await searchApi.events(query, page, size, signal));
    return { items: answer.items, lastPage: answer.lastPage };
  },
});

export const searchPeopleList = (query: string): PagedListConfig<SearchPerson> => ({
  key: searchKeys.people(query),
  size: SEARCH_PAGE_SIZE,
  id: (person) => person.id,
  fetchPage: async (page, size, signal) => {
    const answer = unwrap(await searchApi.people(query, page, size, signal));
    return { items: answer.items, lastPage: answer.lastPage };
  },
});

export const searchClubsList = (query: string): PagedListConfig<ClubCardData> => ({
  key: searchKeys.clubs(query),
  size: SEARCH_PAGE_SIZE,
  id: (club) => club.id,
  fetchPage: async (page, size, signal) => {
    const answer = unwrap(await searchApi.clubs(query, page, size, signal));
    return { items: answer.items, lastPage: answer.lastPage };
  },
});
