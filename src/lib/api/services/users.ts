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
});
