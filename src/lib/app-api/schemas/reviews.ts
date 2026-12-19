import { z } from "zod";
import type { Schemas } from "~/lib/api/types";

// What `/api/events/[eventId]/review` and the reputation routes accept (ticket 3.6).
// The rater is never in a body: they come from the verified session (web-rules rule 3). The ids
// that do travel are the *rated* participants', which the backend takes as path segments.

/** iOS's participants page size on this screen (`EventViewModel.swift:33`). */
export const RATING_PAGE_SIZE = 15;

/** The stars: 1 to 5, whole, no half star and no way back to 0 (`RatingButtonView.swift:33`). */
export const MIN_STARS = 1;
export const MAX_STARS = 5;

/**
 * The comment fields. The spec gives neither a `maxLength`, and iOS caps neither, so the bound is
 * ours: generous enough for a real review, short enough that no field is unbounded
 * (web-rules rule 2). 5,000 is the app's own ceiling for long text (ROADMAP 5.3).
 */
export const MAX_REVIEW_COMMENT_LENGTH = 5000;

const comment = z.string().trim().max(MAX_REVIEW_COMMENT_LENGTH);

/** One like, as the browser sends it. `liked` is not a field: being in the list *is* the like. */
const likeSchema = z.object({
  userId: z.string().min(1).max(100),
  comment: comment.optional(),
});

/**
 * Everything Finish sends, in one body, because rule 11 is an **ordering** rule and an ordering only
 * the browser enforces is not enforced. `value` is absent for a host, who never rates the event
 * (`RateParticipantsView.swift:118`); the route refuses a `value` from a host and requires one from
 * everybody else, since it cannot be re-asked for once the screen is gone.
 */
export const finishReviewSchema = z.object({
  value: z.number().int().min(MIN_STARS).max(MAX_STARS).optional(),
  comment: comment.optional(),
  likes: z.array(likeSchema).max(200),
});

/** The two bodies that reach the backend, kept in step with the spec. */
export const eventRatingBody = z.object({
  value: z.number().min(MIN_STARS).max(MAX_STARS),
  comment: comment.optional(),
}) satisfies z.ZodType<Schemas["RatingDto"], z.ZodTypeDef, unknown>;

export const participationRatingBody = z.object({
  liked: z.literal(true),
  comment: comment.optional(),
}) satisfies z.ZodType<Schemas["ParticipationRatingDto"], z.ZodTypeDef, unknown>;
