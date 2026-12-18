import "server-only";
import type { ApiClient } from "../client";
import { unwrap } from "../errors";
import type { OperationQuery, Schemas } from "../types";

/** Spec tag post-controller. Each function is named after its operationId. */
export const postsService = (client: ApiClient) => ({
  getPostById: (postId: string) =>
    unwrap(
      "getPostById",
      client.GET("/posts/{postId}", { params: { path: { postId } } }),
    ),

  getPostParticipants: (
    postId: string,
    query: OperationQuery<"getPostParticipants">,
  ) =>
    unwrap(
      "getPostParticipants",
      client.GET("/posts/{postId}/participants", {
        params: { path: { postId }, query },
      }),
    ),

  tryToJoinPost: (postId: string, query?: OperationQuery<"tryToJoinPost">) =>
    unwrap(
      "tryToJoinPost",
      client.POST("/posts/{postId}/tryToJoinPost", {
        params: { path: { postId }, query },
      }),
    ),

  leavePost: (postId: string) =>
    unwrap(
      "leavePost",
      client.DELETE("/posts/{postId}/leave", { params: { path: { postId } } }),
    ),

  cancelJoinRequestForPost: (postId: string) =>
    unwrap(
      "cancelJoinRequestForPost",
      client.POST("/posts/{postId}/cancelJoinRequest", {
        params: { path: { postId } },
      }),
    ),

  sendUserArrival: (postId: string) =>
    unwrap(
      "sendUserArrival",
      client.POST("/posts/{postId}/arrival", { params: { path: { postId } } }),
    ),

  getPostFees: (postId: string) =>
    unwrap(
      "getPostFees",
      client.GET("/posts/{postId}/fees", { params: { path: { postId } } }),
    ),

  getEventTickets: (postId: string) =>
    unwrap(
      "getEventTickets",
      client.GET("/posts/{postId}/tickets", { params: { path: { postId } } }),
    ),

  getEventTicketCartFees: (postId: string, body: Schemas["TicketCartDto"]) =>
    unwrap(
      "getEventTicketCartFees",
      client.POST("/posts/{postId}/tickets/cart/fees", {
        params: { path: { postId } },
        body,
      }),
    ),

  startOrEndPost: (postId: string, query: OperationQuery<"startOrEndPost">) =>
    unwrap(
      "startOrEndPost",
      client.POST("/posts/startOrEndPost/{postId}", {
        params: { path: { postId }, query },
      }),
    ),

  /** The events inside one map region: a centre and a span in degrees, paged (ticket 2.7). */
  findPostsInVisibleRegion: (query: OperationQuery<"findPostsInVisibleRegion">) =>
    unwrap(
      "findPostsInVisibleRegion",
      client.GET("/posts/search/map", { params: { query } }),
    ),

  deletePost: (postId: string) =>
    unwrap(
      "deletePost",
      client.DELETE("/posts/{postId}", { params: { path: { postId } } }),
    ),

  joinWithTicketCart: (postId: string, body: Schemas["TicketCartDto"]) =>
    unwrap(
      "joinWithTicketCart",
      client.POST("/posts/{postId}/tickets/cart/join", {
        params: { path: { postId } },
        body,
      }),
    ),
});
