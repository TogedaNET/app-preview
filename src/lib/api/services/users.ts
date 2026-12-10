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
});
