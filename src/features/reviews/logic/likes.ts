// The pending likes on the rate-participants step (iOS `RatingViewModel.ratePostParticipants`).
// Pure: the screen holds the list in state and the route receives it; the tests pin the toggle.

/** One pending like. `liked: true` is implied — being in the list *is* the like (SPEC rule 7). */
export type PendingLike = { userId: string; comment: string };

/** Whether this person is liked: iOS's `contains(where:)` (`RateParticipantsView.swift:302`). */
export const isLiked = (likes: readonly PendingLike[], userId: string): boolean =>
  likes.some((like) => like.userId === userId);

/**
 * The thumb, pressed. Liking appends `{liked: true, comment: ""}`
 * (`RateParticipantsView.swift:327`); un-liking removes the whole entry, **and with it any comment
 * typed into it** (`:312`), which is iOS's behaviour and not an oversight — the comment belongs to
 * the like.
 *
 * A person cannot like themselves: their row is never drawn (`:61-63`), and the guard is here as
 * well so the route cannot be handed one either.
 */
export function toggleLike(
  likes: readonly PendingLike[],
  userId: string,
  viewerId: string,
): PendingLike[] {
  if (userId === viewerId) return [...likes];
  if (isLiked(likes, userId)) return likes.filter((like) => like.userId !== userId);
  return [...likes, { userId, comment: "" }];
}

/** Typing in a liked person's comment field. A comment for somebody not liked goes nowhere (`:241`). */
export function setLikeComment(
  likes: readonly PendingLike[],
  userId: string,
  comment: string,
): PendingLike[] {
  return likes.map((like) => (like.userId === userId ? { ...like, comment } : like));
}

/** This person's comment, or "" (iOS's `commentBinding` getter, `:235-239`). */
export const likeComment = (likes: readonly PendingLike[], userId: string): string =>
  likes.find((like) => like.userId === userId)?.comment ?? "";

/**
 * The likes as Finish sends them: an empty comment is left out rather than sent as `""`, because
 * `ParticipationRatingDto.comment` is optional and an empty string is not a comment.
 */
export const likesToSubmit = (
  likes: readonly PendingLike[],
): { userId: string; comment?: string }[] =>
  likes.map(({ userId, comment }) => {
    const trimmed = comment.trim();
    return trimmed.length > 0 ? { userId, comment: trimmed } : { userId };
  });
