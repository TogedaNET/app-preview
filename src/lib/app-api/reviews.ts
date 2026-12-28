// Reviews: the rating a person leaves after an event, and the reputation they have earned.
// One function per route; safe for client components. The session rides along in the cookie, so
// nothing here takes a token, and the person being read is always a path segment.
import { call, postJson, q } from "./core";
import type {
  FinishReviewRequest,
  FinishReviewResponse,
  ReceivedLikesResponse,
  ReceivedRatingsResponse,
  ReputationResponse,
} from "./types/reviews";

const paging = (page: number, size: number) => `page=${page}&size=${size}`;

export const reviewsApi = {
  /**
   * Finish: the likes, the event's stars and the cleared prompt, in that order on the server
   * (`/api/events/[eventId]/review`).
   */
  finish: (eventId: string, body: FinishReviewRequest) =>
    call<FinishReviewResponse>(`/api/events/${q(eventId)}/review`, postJson(body)),

  /** The no-shows, the likes count and the average, for the top of the reputation screen. */
  reputation: (userId: string, signal?: AbortSignal) =>
    call<ReputationResponse>(`/api/users/${q(userId)}/reputation`, { signal }),

  likes: (userId: string, page: number, size: number, signal?: AbortSignal) =>
    call<ReceivedLikesResponse>(`/api/users/${q(userId)}/likes?${paging(page, size)}`, { signal }),

  ratings: (userId: string, page: number, size: number, signal?: AbortSignal) =>
    call<ReceivedRatingsResponse>(`/api/users/${q(userId)}/ratings?${paging(page, size)}`, { signal }),
};
