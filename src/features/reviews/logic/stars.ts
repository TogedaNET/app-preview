// The 1-5 stars, both as a control and as a reading (iOS `RatingButtonView`, `RatingView`).
// Pure: the screens and the routes share it, and its tests pin the rounding.

export const MAX_STARS = 5;

/**
 * How many stars to fill for a value the backend sends — an average, or one person's rating.
 * iOS rounds (`Int(round(rating))`, `ReviewProfileView.swift:86`, `:211`), so 4.5 is five stars and
 * 4.49 is four. Anything outside 0-5 is clamped, because the value comes from outside.
 */
export function starCount(value: number | null | undefined): number {
  if (value === null || value === undefined || Number.isNaN(value)) return 0;
  return Math.min(MAX_STARS, Math.max(0, Math.round(value)));
}

/**
 * Whether Next may be taken. iOS's gate is `rating > 0` (`EventReviewView.swift:65`): the stars
 * start at 0, one tap sets 1-5, and there is no way back to 0.
 */
export function canSubmitRating(rating: number): boolean {
  return Number.isInteger(rating) && rating >= 1 && rating <= MAX_STARS;
}

/** iOS's exact words when Next is pressed with no rating (`EventReviewView.swift:41`). */
export const RATING_REQUIRED_MESSAGE = "Please select a rating!";

/**
 * Whether the "Please select a rating!" line is showing: once Next has been pressed, and while the
 * rating is still missing (iOS's own `displayWarrning && rating == 0`, `EventReviewView.swift:40`,
 * so picking a star clears it).
 *
 * iOS *toggles* `displayWarrning` (`:98`), so a second press on the dead Next hides the warning
 * again. The web latches it instead: a message a second press takes away is one a screen reader may
 * never finish reading (SPEC adaptation A4).
 */
export function showsRatingWarning(pressed: boolean, rating: number): boolean {
  return pressed && !canSubmitRating(rating);
}
