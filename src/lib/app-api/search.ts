// Search across events, people and clubs, and the re-read that happens before a recent is opened.
// One function per route; safe for client components — no token and no user id crosses the wire.
import { call, q } from "./core";
import type { RecentKind } from "./schemas/search";
import type {
  RecentSnapshot,
  SearchClubsResponse,
  SearchEventsResponse,
  SearchPeopleResponse,
} from "./types/search";

const page = (query: string, page: number, size: number) =>
  `query=${q(query)}&page=${q(String(page))}&size=${q(String(size))}`;

export const searchApi = {
  events: (query: string, pageNumber: number, size: number, signal?: AbortSignal) =>
    call<SearchEventsResponse>(`/api/search/events?${page(query, pageNumber, size)}`, { signal }),

  people: (query: string, pageNumber: number, size: number, signal?: AbortSignal) =>
    call<SearchPeopleResponse>(`/api/search/people?${page(query, pageNumber, size)}`, { signal }),

  clubs: (query: string, pageNumber: number, size: number, signal?: AbortSignal) =>
    call<SearchClubsResponse>(`/api/search/clubs?${page(query, pageNumber, size)}`, { signal }),

  /**
   * The thing a recent points at, as it is now. A 404 means it is gone, which is the answer the
   * recents list acts on (iOS `RecentSearchesViewModel.open`).
   */
  recent: (kind: RecentKind, id: string, signal?: AbortSignal) =>
    call<RecentSnapshot>(`/api/search/recents/${q(kind)}/${q(id)}`, { signal }),
};
