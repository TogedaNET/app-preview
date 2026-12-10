import "server-only";
import type { ApiClient } from "../client";
import { unwrap } from "../errors";
import type { OperationQuery, Schemas } from "../types";

/** Spec tag user-controller. Each function is named after its operationId. */
export const usersService = (client: ApiClient) => ({
  getUserInfo: (userId: string) =>
    unwrap(
      "getUserInfo",
      client.GET("/users/{userId}", { params: { path: { userId } } }),
    ),

  /** Has this account finished onboarding? The gate in `(main)/layout.tsx` asks (ticket 1.5). */
  hasBasicInfo: () => unwrap("hasBasicInfo", client.GET("/users/hasBasicInfo", {})),

  addBasicInfo: (body: Schemas["UserDto"]) =>
    unwrap("addBasicInfo", client.POST("/users/addBasicInfo", { body })),

  generatePresignedPutUrl: (query: OperationQuery<"generatePresignedPutUrl">) =>
    unwrap(
      "generatePresignedPutUrl",
      client.GET("/users/generatePresignedPutUrl", { params: { query } }),
    ),

  // --- The profile tab (ticket 1.7) ---

  /** This operation pages with a `pageable` object, not `pageNumber`/`pageSize`. */
  getUserPosts: (userId: string, query: OperationQuery<"getUserPosts">) =>
    unwrap("getUserPosts", client.GET("/users/{userId}/posts", { params: { path: { userId }, query } })),

  getUserClubs: (userId: string, query: OperationQuery<"getUserClubs">) =>
    unwrap("getUserClubs", client.GET("/users/{userId}/clubs", { params: { path: { userId }, query } })),

  getUserNoShows: (userId: string) =>
    unwrap("getUserNoShows", client.GET("/users/{userId}/no-shows", { params: { path: { userId } } })),

  /** The ratings a person received for events they joined; the profile reads only its `listCount`. */
  receivedRatingsForParticipatedEvents: (
    userId: string,
    query: OperationQuery<"receivedRatingsForParticipatedEvents">,
  ) =>
    unwrap(
      "receivedRatingsForParticipatedEvents",
      client.GET("/users/{userId}/receivedRatingsForParticipatedEvents", { params: { path: { userId }, query } }),
    ),

  getFriends: (userId: string, query: OperationQuery<"getFriends">) =>
    unwrap("getFriends", client.GET("/users/friends/{userId}", { params: { path: { userId }, query } })),

  getBadges: (userId: string) =>
    unwrap("getBadges", client.GET("/users/{userId}/badges", { params: { path: { userId } } })),

  getBadgeTasks: () => unwrap("getBadgeTasks", client.GET("/users/badge-tasks")),

  getBadgeSupply: () => unwrap("getBadgeSupply", client.GET("/users/badges/supply")),

  // --- Settings (ticket 1.10). `changePassword` is deliberately absent: it takes both passwords as
  // query parameters, so the web calls Cognito's own ChangePassword instead (lib/auth/cognito.ts).

  getUserSavedPosts: (query: OperationQuery<"getUserSavedPosts">) =>
    unwrap("getUserSavedPosts", client.GET("/users/savedPosts", { params: { query } })),

  getBlockedUsers: (query: OperationQuery<"getBlockedUsers">) =>
    unwrap("getBlockedUsers", client.GET("/users/blockedUsers", { params: { query } })),

  removeBlock: (userId: string) =>
    unwrap("removeBlock", client.DELETE("/users/blockUser/{userId}", { params: { path: { userId } } })),

  updatePrivacy: (query: OperationQuery<"updatePrivacy">) =>
    unwrap("updatePrivacy", client.PATCH("/users/privacy", { params: { query } })),

  /** `data` is the string "true" or "false", as iOS reads it (`Bool(response.data)`). */
  hasPaidPosts: () => unwrap("hasPaidPosts", client.GET("/users/posts/paid", {})),

  deleteUser: () => unwrap("deleteUser", client.DELETE("/users/", {})),

  // --- Edit profile (ticket 1.8) ---

  /** The one save from the Edit Profile screen. `birthDate` is not part of this body. */
  patchUser: (body: Schemas["PatchUserDto"]) =>
    unwrap("patchUser", client.PATCH("/users/updateUserInfo", { body })),

  /**
   * The one-time birthday change. Answers `SuccessDto`, and `success: false` means the backend
   * declined without raising an error — the UI must show that rather than treat it as saved
   * (iOS `EditProfileBirthdayView.swift:160-164`).
   */
  updateBirthday: (body: Schemas["UpdateBirthdayDto"]) =>
    unwrap("updateBirthday", client.PATCH("/users/birthday", { body })),

  /**
   * Whether the birthday has already been used up: `success: true` means it has. Read server-side
   * only, so there is no browser route for it.
   */
  hasBirthdayBeenEdited: () =>
    unwrap("hasBirthdayBeenEdited", client.GET("/users/birthday/edited", {})),
});
