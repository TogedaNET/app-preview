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

  /** Hide an event from your own feed, or reveal it again (ticket 2.5). */
  hideOrRevealPost: (postId: string, isHide: boolean) =>
    unwrap(
      "hideOrRevealPost",
      client.POST("/posts/{postId}/hide", {
        params: { path: { postId }, query: { isHide } },
      }),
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

  /** Who may write in the event's chat, and who may share into it. Only the fields sent change. */
  updateChatPermission: (postId: string, body: Schemas["PatchChatPermissionDto"]) =>
    unwrap(
      "updateChatPermission",
      client.PATCH("/posts/{postId}/chat-permission", {
        params: { path: { postId } },
        body,
      }),
    ),

  joinWithTicketCart: (postId: string, body: Schemas["TicketCartDto"]) =>
    unwrap(
      "joinWithTicketCart",
      client.POST("/posts/{postId}/tickets/cart/join", {
        params: { path: { postId } },
        body,
      }),
    ),

  // --- The events feed (ticket 2.1) ---

  /** The feed's page of events around a point. `sortBy`, the centre and the distance are required. */
  getAllPosts: (query: OperationQuery<"getAllPosts">) =>
    unwrap("getAllPosts", client.GET("/posts", { params: { query } })),

  /** Saves or unsaves the event for the signed-in person (the card's bookmark). */
  saveOrUnsavePost: (postId: string, query: OperationQuery<"saveOrUnsavePost">) =>
    unwrap(
      "saveOrUnsavePost",
      client.POST("/posts/{postId}/save", { params: { path: { postId }, query } }),
    ),

  // --- Search (ticket 2.6) ---

  /** Events whose title matches `query`. `askToJoin` is left unset, as iOS leaves it nil. */
  searchPosts: (query: OperationQuery<"searchPosts">) =>
    unwrap("searchPosts", client.GET("/posts/search", { params: { query } })),
  searchPostParticipants: (
    postId: string,
    query: OperationQuery<"searchPostParticipants">,
  ) =>
    unwrap(
      "searchPostParticipants",
      client.GET("/posts/{postId}/participants/search", {
        params: { path: { postId }, query },
      }),
    ),

  /**
   * The people waiting for the host's answer. Despite iOS's name for it
   * (`getEventParticipantsWaitingList`) this is the **join-request** list, not the waitlist. The
   * event page wants only `listCount`.
   */
  getJoinRequestParticipants: (
    postId: string,
    query: OperationQuery<"getJoinRequestParticipants">,
  ) =>
    unwrap(
      "getJoinRequestParticipants",
      client.GET("/posts/{postId}/joinRequests", {
        params: { path: { postId }, query },
      }),
    ),

  /** The waitlist: people the server moves in as seats free up. The event page wants only `listCount`. */
  getWaitRequestParticipants: (
    postId: string,
    query: OperationQuery<"getWaitRequestParticipants">,
  ) =>
    unwrap(
      "getWaitRequestParticipants",
      client.GET("/posts/{postId}/waitRequests", {
        params: { path: { postId }, query },
      }),
    ),

  /** Hides an event from this person's feed, or reveals it again (iOS `hideorRevealEvent`). */
  acceptJoinRequest: (
    postId: string,
    userId: string,
    query: OperationQuery<"acceptJoinRequest">,
  ) =>
    unwrap(
      "acceptJoinRequest",
      client.POST("/posts/{postId}/participants/acceptJoinRequest/{userId}", {
        params: { path: { postId, userId }, query },
      }),
    ),

  /** A host or co-host marking one participant Arrived, Not Shown or back to NONE. */
  updateParticipantLocationStatus: (
    postId: string,
    userId: string,
    query: OperationQuery<"updateParticipantLocationStatus">,
  ) =>
    unwrap(
      "updateParticipantLocationStatus",
      client.POST("/posts/{postId}/locationStatus/{userId}", {
        params: { path: { postId, userId }, query },
      }),
    ),

  /** Checking in the people on one participant's tickets; answers that participant's updated row. */
  updateParticipantArrivals: (
    postId: string,
    userId: string,
    body: Schemas["UpdateParticipantArrivalsDto"],
  ) =>
    unwrap(
      "updateParticipantArrivals",
      client.POST("/posts/{postId}/participants/{userId}/arrivals", {
        params: { path: { postId, userId } },
        body,
      }),
    ),

  addCoHostRole: (postId: string, userId: string) =>
    unwrap(
      "addCoHostRole",
      client.POST("/posts/{postId}/addCoHostRole/{userId}", {
        params: { path: { postId, userId } },
      }),
    ),

  removeCoHostRole: (postId: string, userId: string) =>
    unwrap(
      "removeCoHostRole",
      client.DELETE("/posts/{postId}/removeCoHostRole/{userId}", {
        params: { path: { postId, userId } },
      }),
    ),

  /** Removing someone from a free event; `ban` also keeps them out until a host unbans them. */
  removeParticipant: (
    postId: string,
    userId: string,
    query: OperationQuery<"removeParticipant">,
  ) =>
    unwrap(
      "removeParticipant",
      client.DELETE("/posts/{postId}/removeParticipant/{userId}", {
        params: { path: { postId, userId }, query },
      }),
    ),

  /** Marks everyone still unmarked as a no-show. Once, after the event has ended. */
  applyNoShows: (postId: string) =>
    unwrap(
      "applyNoShows",
      client.POST("/posts/{postId}/applyNoShows", {
        params: { path: { postId } },
      }),
    ),

  /** The people a host or co-host removed and banned from this event (iOS `getEventBans`). */
  getBannedUsers: (postId: string, query: OperationQuery<"getBannedUsers">) =>
    unwrap(
      "getBannedUsers",
      client.GET("/posts/{postId}/bans", {
        params: { path: { postId }, query },
      }),
    ),

  /** Lets them join again (iOS `unbanEventUser`). */
  unbanUser: (postId: string, userId: string) =>
    unwrap(
      "unbanUser",
      client.DELETE("/posts/{postId}/bans/{userId}", {
        params: { path: { postId, userId } },
      }),
    ),

  // --- Rating an ended event and its people (ticket 3.6) ---

  /**
   * A like for one participant, with an optional comment. `liked: false` is never sent: iOS only
   * ever adds or removes the whole entry (`RateParticipantsView.swift:302-335`).
   */
  ratePostParticipant: (postId: string, userId: string, body: Schemas["ParticipationRatingDto"]) =>
    unwrap(
      "ratePostParticipant",
      client.POST("/posts/{postId}/{userId}/rate", {
        params: { path: { postId, userId } },
        body,
      }),
    ),

  /** The event's own 1-5 stars and comment. The host never calls it (`RateParticipantsView.swift:118`). */
  ratePost: (postId: string, body: Schemas["RatingDto"]) =>
    unwrap(
      "ratePost",
      client.POST("/posts/{postId}/rate", { params: { path: { postId } }, body }),
    ),

  /** Clears this person's "review the event" notification; the last step of Finish. */
  removeNotificationForRatePost: (postId: string) =>
    unwrap(
      "removeNotificationForRatePost",
      client.POST("/posts/{postId}/rate/remove-notification", {
        params: { path: { postId } },
      }),
    ),
});
