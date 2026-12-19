import { NextResponse } from "next/server";
import { ratesTheEvent, reviewRefusal } from "~/features/reviews/logic/entry";
import { runFinish } from "~/features/reviews/logic/finish";
import { readPeopleContext } from "~/features/events/server/people";
import { isConflict } from "~/lib/api/errors";
import { defineRoute } from "~/lib/http/defineRoute";
import { finishReviewSchema } from "~/lib/app-api/schemas/reviews";
import type { ErrorResponse } from "~/lib/app-api/types/common";
import type { FinishReviewResponse } from "~/lib/app-api/types/reviews";
import { eventIdParams } from "~/lib/validation/params";

/** A rating that is already on record has reached the state Finish was aiming for (SPEC D5). */
const alreadyDone = (err: unknown): true => {
  if (isConflict(err)) return true;
  throw err;
};

/**
 * Finish, on the server (iOS `RateParticipantsView.swift:117-161`).
 *
 * **The ordering is the rule,** so it runs here and not in the browser: `ratePostParticipant` for
 * each like, then `ratePost` unless the rater is the host, then `removeNotificationForRatePost`
 * (`features/reviews/logic/finish.ts`). One route rather than three also means one rate-limit budget
 * per Finish, and — the point — the browser cannot skip step 2 or reorder the three.
 *
 * The rater is the session's own person, never a body field. The ids that *do* travel are the rated
 * participants', which the backend takes as path segments; the backend decides whether this person
 * may rate them at all.
 *
 * The role and the event's state are re-read here rather than trusted from the page. A host who
 * sent stars, or a guest who sent none, is refused: that is the same gate the screen draws,
 * enforced where it counts.
 */
export const POST = defineRoute({
  rateLimit: { key: "events:review", perMinute: 10 },
  auth: "user",
  params: eventIdParams,
  body: finishReviewSchema,
  async handler({ api, params, body, user }) {
    const { eventId } = params;
    const context = await readPeopleContext(api, user.username, eventId);
    const refusal = reviewRefusal({
      role: context.viewer.role,
      status: context.status,
      participating: context.isParticipating,
    });
    if (refusal) {
      return NextResponse.json<ErrorResponse>(
        {
          error:
            refusal === "notEnded"
              ? "This event hasn't ended yet."
              : "Only the people who went can review this event.",
        },
        { status: 403 },
      );
    }

    const needsStars = ratesTheEvent(context.viewer.role);
    if (needsStars === (body.value === undefined)) {
      return NextResponse.json<ErrorResponse>(
        { error: needsStars ? "Please select a rating!" : "The host doesn't rate the event." },
        { status: 400 },
      );
    }

    // Nobody rates themselves: iOS never draws their own row (`RateParticipantsView.swift:61-63`).
    const likes = body.likes.filter((like) => like.userId !== user.username);

    const outcome = await runFinish(
      {
        likes,
        rating:
          body.value === undefined
            ? null
            : { value: body.value, ...(body.comment ? { comment: body.comment } : {}) },
      },
      {
        rateParticipant: (userId, rating) =>
          api.posts.ratePostParticipant(eventId, userId, rating).catch(alreadyDone),
        rateEvent: (rating) => api.posts.ratePost(eventId, rating).catch(alreadyDone),
        clearNotification: () => api.posts.removeNotificationForRatePost(eventId),
      },
    );

    return NextResponse.json<FinishReviewResponse>(outcome);
  },
  // The backend's wording for a refused rating isn't written for the person who left it.
  errors: { fallback: "Couldn't save your review. Please try again.", forwardMessage: false },
});
