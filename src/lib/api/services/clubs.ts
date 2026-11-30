import "server-only";
import type { ApiClient } from "../client";
import { unwrap } from "../errors";
import type { OperationQuery } from "../types";

/** Spec tag club-controller. Each function is named after its operationId. */
export const clubsService = (client: ApiClient) => ({
  getClubById: (clubId: string) =>
    unwrap(
      "getClubById",
      client.GET("/clubs/{clubId}", { params: { path: { clubId } } }),
    ),

  getClubMembers: (clubId: string, query: OperationQuery<"getClubMembers">) =>
    unwrap(
      "getClubMembers",
      client.GET("/clubs/{clubId}/members", {
        params: { path: { clubId }, query },
      }),
    ),

  tryToJoinClub: (clubId: string, query?: OperationQuery<"tryToJoinClub">) =>
    unwrap(
      "tryToJoinClub",
      client.POST("/clubs/{clubId}/members", {
        params: { path: { clubId }, query },
      }),
    ),

  leaveClub: (clubId: string) =>
    unwrap(
      "leaveClub",
      client.POST("/clubs/{clubId}/leave", { params: { path: { clubId } } }),
    ),

  cancelJoinRequestForClub: (clubId: string) =>
    unwrap(
      "cancelJoinRequestForClub",
      client.POST("/clubs/{clubId}/cancelJoinRequest", {
        params: { path: { clubId } },
      }),
    ),
});
