import "server-only";
import type { ApiClient } from "../client";
import { unwrap } from "../errors";
import type { OperationQuery, Schemas } from "../types";

/**
 * A `Pageable` as the backend reads one: `page=0&size=15`, not the nested object the spec describes.
 *
 * Spring resolves a `Pageable` argument from bare `page`, `size` and `sort` query parameters, while
 * the spec types the whole thing as one object. Left to the default serializer that becomes
 * `pageable[page]=0&pageable[size]=15`, which names nothing Spring looks for, so the request arrives
 * with no paging at all and the endpoint answers 400.
 *
 * Only `getUserPosts` pages this way, so this stays here rather than in the shared client: every
 * other paged operation takes plain `pageNumber` and `pageSize` and needs no help.
 */
export function pageableQuery(pageable: Schemas["Pageable"]): string {
  const query = new URLSearchParams();
  if (pageable.page !== undefined) query.set("page", String(pageable.page));
  if (pageable.size !== undefined) query.set("size", String(pageable.size));
  for (const sort of pageable.sort ?? []) query.append("sort", sort);
  return query.toString();
}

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

  /**
   * This operation pages with a `pageable` object, not `pageNumber`/`pageSize`, and it is the only
   * one in the spec that does. `pageableQuery` is why: see its note.
   */
  getUserPosts: (userId: string, query: OperationQuery<"getUserPosts">) =>
    unwrap(
      "getUserPosts",
      client.GET("/users/{userId}/posts", {
        params: { path: { userId }, query },
        querySerializer: ({ pageable }) => pageableQuery(pageable),
      }),
    ),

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

  // --- Friendship and blocking (ticket 1.9) ---

  /**
   * Asks to be someone's friend. The operation accepts an optional `message`, and iOS never sends
   * one (`APIClient.swift:637-640`), so neither does this.
   */
  sendFriendRequest: (userId: string) =>
    unwrap("sendFriendRequest", client.POST("/users/sendFriendRequest/{userId}", { params: { path: { userId } } })),

  /** Takes back a request you sent. */
  cancelFriendRequest: (userId: string) =>
    unwrap("cancelFriendRequest", client.DELETE("/users/friendRequest/{userId}", { params: { path: { userId } } })),

  /** Answers a request you received. */
  acceptOrDenyFriendRequest: (userId: string, action: OperationQuery<"acceptOrDenyFriendRequest">["action"]) =>
    unwrap(
      "acceptOrDenyFriendRequest",
      client.POST("/users/acceptOrDenyFriendRequest/{userId}", { params: { path: { userId }, query: { action } } }),
    ),

  /** Stops being someone's friend. */
  removeFriend: (userId: string) =>
    unwrap("removeFriend", client.DELETE("/users/friends/{userId}", { params: { path: { userId } } })),

  /**
   * Blocks someone. `reason` and `blockedUntil` are the staff tooling's arguments; a person blocking
   * another person sends neither, as iOS does (`UserProfileView.swift:547`).
   */
  blockUser: (userId: string) =>
    unwrap("blockUser", client.POST("/users/blockUser/{userId}", { params: { path: { userId } } })),

  /**
   * Friends you have in common. The profile wants only the number, which comes from `listCount` on
   * page 0 at size 1 — never from counting rows (`ProfileViewModel.swift:174-180`).
   */
  getMutualFriends: (userId: string, query: OperationQuery<"getMutualFriendsWithUser">) =>
    unwrap(
      "getMutualFriendsWithUser",
      client.GET("/users/mutualFriends/user/{userId}", { params: { path: { userId }, query } }),
    ),

  // --- The friends feed (ticket 2.1) ---

  /** What the signed-in person's friends have joined and created lately. */
  getActivityFeed: (query: OperationQuery<"getActivityFeed">) =>
    unwrap("getActivityFeed", client.GET("/users/friends/activity", { params: { query } })),

  // --- Search (ticket 2.6) ---

  /** People whose name matches `query`. */
  searchUsers: (query: OperationQuery<"searchUsers">) =>
    unwrap("searchUsers", client.GET("/users/search", { params: { query } })),
  /**
   * Friends you have in common with the people going to one event. The participants list's
   * Mutual tab reads the rows (`UsersListView.swift:273-320`); the event page wants only the
   * number, from `listCount` on page 0 at size 1 (iOS `EventViewModel.fetchMutualListCount`).
   */
  getMutualFriendsInPost: (postId: string, query: OperationQuery<"getMutualFriendsInPost">) =>
    unwrap(
      "getMutualFriendsInPost",
      client.GET("/users/mutualFriends/post/{postId}", { params: { path: { postId }, query } }),
    ),

  /**
   * Friends you have in common with a club's members. The club page wants only the number, from
   * `listCount` on page 0 at size 1 (iOS `ClubViewModel.fetchMutualClubMembersCount`); 4.2's
   * Mutual tab reads the rows.
   */
  getMutualFriendsInClub: (clubId: string, query: OperationQuery<"getMutualFriendsInClub">) =>
    unwrap(
      "getMutualFriendsInClub",
      client.GET("/users/mutualFriends/club/{clubId}", { params: { path: { clubId }, query } }),
    ),

  // --- Reputation: the reviews a person received (ticket 3.6) ---

  /**
   * The ratings a person was given for events they hosted or joined, each with its event
   * (`ReviewProfileView.swift:270`). Only rows with a comment are drawn, but every row counts
   * towards `listCount`.
   */
  receivedEventRatings: (userId: string, query: OperationQuery<"receivedEventRatings">) =>
    unwrap(
      "receivedEventRatings",
      client.GET("/users/{userId}/receivedEventRatings", { params: { path: { userId }, query } }),
    ),

  /** The average of those ratings; `averageRating` is absent when nobody has rated them. */
  receivedEventRatingsAverage: (userId: string) =>
    unwrap(
      "receivedEventRatingsAverage",
      client.GET("/users/{userId}/receivedEventRatings/average", { params: { path: { userId } } }),
    ),
});
