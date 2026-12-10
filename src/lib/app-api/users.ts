// The signed-in person's own profile data: one function per /api/users/me route.
// Safe for client components. No user id crosses the wire — the routes read it from the session.
import { call, q } from "./core";
import type { MeBadgesResponse, MeClubsResponse, MeEventsResponse, MeStatsResponse } from "./types/users";

const page = (pageNumber: number, pageSize: number) =>
  `pageNumber=${q(String(pageNumber))}&pageSize=${q(String(pageSize))}`;

export const usersApi = {
  /** Friends, likes and no-shows — the stats row's three numbers. */
  getMyStats: (signal?: AbortSignal) => call<MeStatsResponse>("/api/users/me/stats", { signal }),

  /** The earned badges, the badge task to show, and the remaining badge supply. */
  getMyBadges: (signal?: AbortSignal) => call<MeBadgesResponse>("/api/users/me/badges", { signal }),

  getMyEvents: (pageNumber: number, pageSize: number, signal?: AbortSignal) =>
    call<MeEventsResponse>(`/api/users/me/events?${page(pageNumber, pageSize)}`, { signal }),

  getMyClubs: (pageNumber: number, pageSize: number, signal?: AbortSignal) =>
    call<MeClubsResponse>(`/api/users/me/clubs?${page(pageNumber, pageSize)}`, { signal }),
};
