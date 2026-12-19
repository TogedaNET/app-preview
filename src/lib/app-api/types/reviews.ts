// Our own /api routes for reviews (ticket 3.6): the types both sides check against.
// Each route answers with NextResponse.json<T>() and ../reviews.ts returns the same T.
// Types only: safe for client components.
import type { z } from "zod";
import type { PersonRowData } from "./events";
import type { finishReviewSchema } from "../schemas/reviews";

export type FinishReviewRequest = z.input<typeof finishReviewSchema>;

/**
 * What Finish achieved, call by call (SPEC rule 11, decision D3). The browser needs all three,
 * because a flow that saved the rating but could not clear the prompt is *done*, while one that
 * could not save the rating is not — and neither may be drawn as a plain success.
 */
export type FinishReviewResponse = {
  /** The event's own stars were saved, or the rater is a host, who never sends any. */
  rated: boolean;
  /** How many likes the backend refused. iOS tolerates them too, but says nothing at all. */
  likesFailed: number;
  /** `removeNotificationForRatePost` answered. False means the prompt will come back. */
  notificationCleared: boolean;
};

/**
 * The event behind a rating, cut to the three things the capsule tag draws
 * (`ReviewProfileView.swift:337-356`). `RatingResponseDto.post` is a whole `PostResponseDto`: it
 * carries the description, the owner and the venue's **exact coordinates**, none of which this row
 * needs (web-rules rule 6).
 */
export type RatedEvent = { id: string; title: string; image: string | null };

/**
 * A row with nothing to draw. Only ratings and likes that carry a comment are rendered
 * (`ReviewProfileView.swift:137`, `:194`), so the rest travel as an id and nothing else: no name, no
 * photo, no stars. They are not dropped on the server because the list pages at 15 **rows**, not 15
 * comments, and a page whose rows all vanished would read as "nobody has said anything" while there
 * are still pages to load.
 */
export type BlankReviewRow = { id: string; comment: null };

/** One received like, with its comment (iOS draws a green thumb beside the name). */
export type LikeComment = { id: string; comment: string; from: PersonRowData };

/** One received event rating: its stars, its comment and the event it was left on. */
export type RatingComment = {
  id: string;
  comment: string;
  /** 0-5 as the backend sends it; the row rounds it for the stars. */
  value: number;
  from: PersonRowData;
  event: RatedEvent;
};

export type ReceivedLike = LikeComment | BlankReviewRow;

export type ReceivedRating = RatingComment | BlankReviewRow;

/** The three numbers at the top of the reputation screen (SPEC rule 17). */
export type ReputationResponse = {
  /** The backend's own 15-day window (`ReviewProfileView.swift:52`). */
  noShows: number;
  likes: number;
  /** Null when nobody has rated them: the spec marks `averageRating` optional. */
  average: number | null;
};

export type ReceivedLikesResponse = { items: ReceivedLike[]; lastPage: boolean };

export type ReceivedRatingsResponse = { items: ReceivedRating[]; lastPage: boolean };
