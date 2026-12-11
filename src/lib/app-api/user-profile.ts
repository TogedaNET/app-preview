// Somebody else's profile (ticket 1.9): one function per `/api/users/[userId]` route. Safe for
// client components.
//
// Unlike `./users.ts`, these routes do take a user id — that is what identifies whose profile is
// being read. They never take the *viewer's* id or a token: the routes read who is asking from the
// session, which rides along in httpOnly cookies. So a crafted id can only ever ask about someone
// else, never pretend to be someone else, and the privacy rules are applied on the server against
// the session's own identity.
import { call, postJson, q } from "./core";
import type { ErrorResponse, SuccessResponse } from "./types/common";
import type {
  MeClubsResponse,
  MeEventsResponse,
  UserBadgesResponse,
  UserProfileResponse,
  UserStatsResponse,
} from "./types/users";

const pageParams = (pageNumber: number, pageSize: number) =>
  `pageNumber=${pageNumber}&pageSize=${pageSize}`;

export const userProfileApi = {
  /** Their profile, or the reason it is covered up. */
  get: (userId: string, signal?: AbortSignal) =>
    call<UserProfileResponse>(`/api/users/${q(userId)}`, { signal }),

  /** Friends, likes, no-shows and mutuals. */
  stats: (userId: string, signal?: AbortSignal) =>
    call<UserStatsResponse>(`/api/users/${q(userId)}/stats`, { signal }),

  /** Their earned badges, for the About card. */
  badges: (userId: string, signal?: AbortSignal) =>
    call<UserBadgesResponse, ErrorResponse>(`/api/users/${q(userId)}/badges`, { signal }),

  /** Their events. 403 when the owner keeps them for friends only. */
  events: (userId: string, pageNumber: number, pageSize: number, signal?: AbortSignal) =>
    call<MeEventsResponse, ErrorResponse>(
      `/api/users/${q(userId)}/events?${pageParams(pageNumber, pageSize)}`,
      { signal },
    ),

  /** Their clubs. 403 when the owner keeps them for friends only. */
  clubs: (userId: string, pageNumber: number, pageSize: number, signal?: AbortSignal) =>
    call<MeClubsResponse, ErrorResponse>(
      `/api/users/${q(userId)}/clubs?${pageParams(pageNumber, pageSize)}`,
      { signal },
    ),

  /** Ask to be friends, or answer someone who asked. */
  friendship: (userId: string, action: "send" | "accept" | "deny") =>
    call<SuccessResponse>(`/api/users/${q(userId)}/friendship`, postJson({ action })),

  /** Take back a request you sent, or end the friendship. */
  unfriend: (userId: string, what: "request" | "friendship") =>
    call<SuccessResponse>(`/api/users/${q(userId)}/friendship?what=${what}`, { method: "DELETE" }),

  /** Block them. Unblocking is in settings, with the list of everyone you have blocked. */
  block: (userId: string) => call<SuccessResponse>(`/api/users/${q(userId)}/block`, postJson({})),
};
