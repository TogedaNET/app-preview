// The signed-in person's own routes: one function per /api/users/me route. Safe for client
// components. No user id crosses the wire and no token either — the routes read both from the
// session, which rides along in httpOnly cookies.
import { call, postJson, q } from "./core";
import type { AuthErrorResponse } from "./types/auth";
import type { ErrorResponse, SuccessResponse } from "./types/common";
import type {
  BirthdayRequest,
  BirthdayResponse,
  BlockedUsersResponse,
  PatchProfileRequest,
  ChangePasswordRequest,
  DeleteAccountRequest,
  MeBadgesResponse,
  MeClubsResponse,
  MeEventsResponse,
  MembershipsResponse,
  MeStatsResponse,
  PrivacyRequest,
  SavedEventsResponse,
} from "./types/users";

// Two paging shapes, because the routes behind them take different parameter names: the profile's
// lists (1.7) read pageNumber/pageSize, settings' lists (1.10) read page/size. Each helper matches
// its own routes' contract, so neither can stand in for the other.
const pageParams = (pageNumber: number, pageSize: number) =>
  `pageNumber=${q(String(pageNumber))}&pageSize=${q(String(pageSize))}`;
const pagePath = (path: string, pageNumber: number, size: number) => `${path}?page=${pageNumber}&size=${size}`;

export const usersApi = {
  // --- The profile tab (ticket 1.7) ---

  /** Friends, likes and no-shows — the stats row's three numbers. */
  getMyStats: (signal?: AbortSignal) => call<MeStatsResponse>("/api/users/me/stats", { signal }),

  /** The earned badges, the badge task to show, and the remaining badge supply. */
  getMyBadges: (signal?: AbortSignal) => call<MeBadgesResponse>("/api/users/me/badges", { signal }),

  getMyEvents: (pageNumber: number, pageSize: number, signal?: AbortSignal) =>
    call<MeEventsResponse>(`/api/users/me/events?${pageParams(pageNumber, pageSize)}`, { signal }),

  getMyClubs: (pageNumber: number, pageSize: number, signal?: AbortSignal) =>
    call<MeClubsResponse>(`/api/users/me/clubs?${pageParams(pageNumber, pageSize)}`, { signal }),

  // --- Settings (ticket 1.10) ---

  /**
   * Changes the password through Cognito, not the backend's query-string endpoint (see
   * `lib/auth/cognito.ts` `cognitoChangePassword`). Refuses with `AuthErrorResponse`: branch on
   * `code`, never on `message`.
   */
  changePassword: (body: ChangePasswordRequest) =>
    call<SuccessResponse, AuthErrorResponse>("/api/users/me/password", postJson(body)),

  updatePrivacy: (body: PrivacyRequest) =>
    call<SuccessResponse>("/api/users/me/privacy", { ...postJson(body), method: "PATCH" }),

  getBlockedUsers: (pageNumber: number, size: number, signal?: AbortSignal) =>
    call<BlockedUsersResponse>(pagePath("/api/users/me/blocked", pageNumber, size), { signal }),

  unblockUser: (userId: string) =>
    call<SuccessResponse>(`/api/users/me/blocked/${encodeURIComponent(userId)}`, { method: "DELETE" }),

  getSavedEvents: (pageNumber: number, size: number, signal?: AbortSignal) =>
    call<SavedEventsResponse>(pagePath("/api/users/me/saved", pageNumber, size), { signal }),

  /** The club subscriptions behind My Memberships (ticket 4.3). */
  getMemberships: (pageNumber: number, size: number, signal?: AbortSignal) =>
    call<MembershipsResponse>(pagePath("/api/users/me/memberships", pageNumber, size), { signal }),

  /**
   * Deletes the account, after the server has re-checked the typed phrase and asked the backend
   * whether any paid event is still running. Refuses 409 with `code: "HasPaidPosts"` when one is,
   * which is the only refusal the form draws differently.
   */
  deleteAccount: (body: DeleteAccountRequest) =>
    call<SuccessResponse, ErrorResponse>("/api/users/me/delete", postJson(body)),

  // --- Edit profile (ticket 1.8) ---

  /**
   * The one save from the Edit Profile screen. `null` in `details` means "clear this field"; the
   * route turns it into an absent key, which is how iOS clears one.
   */
  saveProfileEdits: (body: PatchProfileRequest) =>
    call<SuccessResponse>("/api/users/me", { ...postJson(body), method: "PATCH" }),

  /**
   * The one-time birthday change. `success: false` in a 200 is a refusal, not a save: the form shows
   * iOS\'s retry copy for it.
   */
  updateBirthday: (body: BirthdayRequest) =>
    call<BirthdayResponse>("/api/users/me/birthday", { ...postJson(body), method: "PATCH" }),
};
