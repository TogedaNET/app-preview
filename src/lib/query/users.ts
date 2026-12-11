// The signed-in person's reads, as query options. Here rather than in a feature because the shell
// (components/layout) reads them too.
import { queryOptions } from "@tanstack/react-query";
import { authApi } from "~/lib/app-api/auth";
import { unwrap } from "~/lib/app-api/errors";
import { PROFILE_PAGE_SIZE } from "~/lib/app-api/schemas/users";
import { userProfileApi } from "~/lib/app-api/user-profile";
import { usersApi } from "~/lib/app-api/users";
import { userKeys } from "./keys";

/**
 * The signed-in person's profile, or null while they have none (`/api/users/me` answers 404
 * `needsProfile`). Enable it only while signed in: the cache is emptied on every session change.
 */
export const meQuery = () =>
  queryOptions({
    queryKey: userKeys.me(),
    queryFn: async ({ signal }) => {
      const res = await authApi.getMe(signal);
      if (!res.ok && res.status === 404) return null;
      return unwrap(res);
    },
  });

/** The stats row's three numbers (`/api/users/me/stats`). */
export const meStatsQuery = () =>
  queryOptions({
    queryKey: userKeys.meStats(),
    queryFn: async ({ signal }) => unwrap(await usersApi.getMyStats(signal)),
  });

/** The earned badges, the badge task on show, and the badge supply (`/api/users/me/badges`). */
export const meBadgesQuery = () =>
  queryOptions({
    queryKey: userKeys.meBadges(),
    queryFn: async ({ signal }) => unwrap(await usersApi.getMyBadges(signal)),
  });

/** The profile's Events strip: iOS's first page of 15 (`ProfileViewModel.swift:226`). */
export const meEventsQuery = () =>
  queryOptions({
    queryKey: userKeys.meEvents(),
    queryFn: async ({ signal }) => unwrap(await usersApi.getMyEvents(0, PROFILE_PAGE_SIZE, signal)),
  });

/** The profile's Clubs strip: iOS's first page of 15 (`ProfileViewModel.swift:287`). */
export const meClubsQuery = () =>
  queryOptions({
    queryKey: userKeys.meClubs(),
    queryFn: async ({ signal }) => unwrap(await usersApi.getMyClubs(0, PROFILE_PAGE_SIZE, signal)),
  });

// --- Somebody else's profile (ticket 1.9) ---

/**
 * Their profile, or the reason it is covered. The answer is a union, so a component has to look at
 * `state` before it can reach a name — which is the point.
 */
export const userQuery = (id: string) =>
  queryOptions({
    queryKey: userKeys.user(id),
    queryFn: async ({ signal }) => unwrap(await userProfileApi.get(id, signal)),
  });

/** Friends, likes, no-shows and mutuals (`/api/users/[userId]/stats`). */
export const userStatsQuery = (id: string) =>
  queryOptions({
    queryKey: userKeys.userStats(id),
    queryFn: async ({ signal }) => unwrap(await userProfileApi.stats(id, signal)),
  });

/** Their earned badges, for the About card. */
export const userBadgesQuery = (id: string) =>
  queryOptions({
    queryKey: userKeys.userBadges(id),
    queryFn: async ({ signal }) => unwrap(await userProfileApi.badges(id, signal)),
  });

/** Their Events strip: the same first page of 15 the owner's own profile reads. */
export const userEventsQuery = (id: string) =>
  queryOptions({
    queryKey: userKeys.userEvents(id),
    queryFn: async ({ signal }) => unwrap(await userProfileApi.events(id, 0, PROFILE_PAGE_SIZE, signal)),
  });

/** Their Clubs strip. */
export const userClubsQuery = (id: string) =>
  queryOptions({
    queryKey: userKeys.userClubs(id),
    queryFn: async ({ signal }) => unwrap(await userProfileApi.clubs(id, 0, PROFILE_PAGE_SIZE, signal)),
  });
