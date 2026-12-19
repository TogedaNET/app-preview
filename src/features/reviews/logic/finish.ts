// What Finish does, and in what order (iOS `RateParticipantsView.swift:117-161`).
//
// This is the heart of ticket 3.6, so it is a pure function over three injected callers: the route
// runs it on the server — an ordering only the browser enforces is not enforced — and the tests run
// it over a recorder to prove the sequence without a backend.

/** The event's own stars, or null for a host, who never rates the event (`:118`). */
export type EventRatingToSend = { value: number; comment?: string } | null;

export type FinishPlan = {
  likes: readonly { userId: string; comment?: string }[];
  rating: EventRatingToSend;
};

/** The three backend calls, injected. Each rejects on failure, as the service functions do. */
export type FinishCalls = {
  rateParticipant: (userId: string, body: { liked: true; comment?: string }) => Promise<unknown>;
  rateEvent: (body: { value: number; comment?: string }) => Promise<unknown>;
  clearNotification: () => Promise<unknown>;
};

export type FinishOutcome = {
  /** The stars were saved, or there were none to save (a host). */
  rated: boolean;
  /** How many likes the backend refused. */
  likesFailed: number;
  /** The review prompt was cleared. False means it will come back. */
  notificationCleared: boolean;
};

/**
 * Finish, in iOS's order:
 *
 * 1. `ratePostParticipant` for **every** pending like — together, as iOS's task group does
 *    (`RatingViewModel.swift:52-66`). A like that fails is **not** retried and does **not** stop the
 *    flow, which is iOS's own tolerance (`:60-62`), but it is counted, because iOS only `print`s it
 *    and the person is never told (SPEC decision D3).
 * 2. `ratePost`, unless the rater is the host. **A failure stops here:** the rating genuinely did
 *    not land, so the prompt must survive to let them try again. iOS stops here too — its `catch`
 *    skips the remaining calls (`RateParticipantsView.swift:139-141`) — it just says nothing.
 * 3. `removeNotificationForRatePost`. Its failure does **not** fail the flow: the rating is saved,
 *    and a prompt that comes back once is the lesser evil. iOS treats it the same way (`:125`:
 *    without a `true` it simply does not pop the screen).
 *
 * With no likes, step 1 is skipped entirely (`RatingViewModel.swift:47`).
 */
export async function runFinish(plan: FinishPlan, calls: FinishCalls): Promise<FinishOutcome> {
  let likesFailed = 0;
  if (plan.likes.length > 0) {
    const results = await Promise.allSettled(
      plan.likes.map((like) =>
        calls.rateParticipant(like.userId, {
          liked: true,
          ...(like.comment === undefined ? {} : { comment: like.comment }),
        }),
      ),
    );
    likesFailed = results.filter((result) => result.status === "rejected").length;
  }

  if (plan.rating) {
    // Let it throw: the route turns it into the answer, bans and blocks included.
    await calls.rateEvent(plan.rating);
  }

  const notificationCleared = await calls
    .clearNotification()
    .then(() => true)
    .catch(() => false);

  return { rated: true, likesFailed, notificationCleared };
}
