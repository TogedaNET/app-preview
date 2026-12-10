// The two height limits, which are not the same number (ticket 1.8).

/** iOS's valid range, the one the Save gate uses — `EditProfileView.swift:909-919`. */
export const MIN_HEIGHT_CM = 60;
export const MAX_HEIGHT_CM = 280;

/**
 * What the height input itself refuses: anything over 300 reverts the keystroke
 * (`EditProfileHeightView.swift:41-45`).
 *
 * It is deliberately looser than the valid range. 281 to 300 can be typed and then blocks Save with
 * "Invalid height.", which is iOS's behaviour and is kept: the message explains the problem, whereas
 * a field that silently refuses a keystroke at 281 would not.
 */
export const MAX_HEIGHT_INPUT_CM = 300;

/**
 * `null` when the height is acceptable.
 *
 * An absent height is acceptable: height is optional, and iOS's check returns true for anything that
 * doesn't parse as a number (`EditProfileView.swift:917`). Only a number outside the range is an
 * error.
 */
export function heightIssue(height: number | null): "outOfRange" | null {
  if (height === null) return null;
  if (!Number.isFinite(height)) return null;
  return height < MIN_HEIGHT_CM || height > MAX_HEIGHT_CM ? "outOfRange" : null;
}

/**
 * What the height field does with a keystroke: keep the previous value when the new one is over the
 * input ceiling, as iOS does. Non-numeric text is passed through so the field can be cleared.
 */
export function acceptHeightInput(next: string, previous: string): string {
  if (next.trim() === "") return "";
  if (!/^\d+$/.test(next)) return previous;
  return Number(next) > MAX_HEIGHT_INPUT_CM ? previous : next;
}

/** The stored value: a number in range, or null when the field is empty or not a number. */
export function parseHeight(raw: string): number | null {
  const trimmed = raw.trim();
  if (trimmed === "" || !/^\d+$/.test(trimmed)) return null;
  return Number(trimmed);
}
