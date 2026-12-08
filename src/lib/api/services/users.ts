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

  addBasicInfo: (body: Schemas["UserDto"]) =>
    unwrap("addBasicInfo", client.POST("/users/addBasicInfo", { body })),

  generatePresignedPutUrl: (query: OperationQuery<"generatePresignedPutUrl">) =>
    unwrap(
      "generatePresignedPutUrl",
      client.GET("/users/generatePresignedPutUrl", { params: { query } }),
    ),

  // Settings (ticket 1.10). `changePassword` is deliberately absent: it takes both passwords as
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
});
