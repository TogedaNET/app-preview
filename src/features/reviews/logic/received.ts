// The reviews a person received, as the reputation screen draws them (iOS `ReviewProfileView`).
// Pure: the routes shape the rows with it, the screen filters with it, and the tests pin rule 22.
import type { ReceivedEventRating, ReceivedParticipationRating } from "~/lib/api/types";
import type {
  ReceivedLike,
  ReceivedRating,
  RatedEvent,
} from "~/lib/app-api/types/reviews";
import { toPersonRow } from "~/features/events/logic/participant-row";

/** The event's capsule tag: its id, title and first photo, and nothing else (web-rules rule 6). */
const toRatedEvent = (post: { id: string; title: string; images: string[] }): RatedEvent => ({
  id: post.id,
  title: post.title,
  image: post.images[0] ?? null,
});

/**
 * One received like. A row with no comment keeps its id and loses everything else: iOS draws
 * nothing for it (`ReviewProfileView.swift:137`), so the person who left it has no business
 * travelling to the browser.
 */
export function toReceivedLike(dto: ReceivedParticipationRating): ReceivedLike {
  const comment = dto.comment?.trim();
  if (!comment) return { id: dto.id, comment: null };
  return { id: dto.id, comment, from: toPersonRow(dto.userFrom) };
}

/** One received event rating, the same way (`:194`). */
export function toReceivedRating(dto: ReceivedEventRating): ReceivedRating {
  const comment = dto.comment?.trim();
  if (!comment) return { id: dto.id, comment: null };
  return {
    id: dto.id,
    comment,
    value: dto.value,
    from: toPersonRow(dto.user),
    event: toRatedEvent(dto.post),
  };
}

/** Narrows a loaded page to the rows that draw something. */
export const hasComment = <T extends { comment: string | null }>(
  row: T,
): row is T & { comment: string } => row.comment !== null;

/**
 * Whether to show 💭 "No comments yet".
 *
 * iOS's condition is `!list.contains(where: { $0.comment != nil })` **and** `lastPage`
 * (`ReviewProfileView.swift:115-118`): with rows loaded but no comments among them and more pages
 * to come, it shows neither the empty state nor anything else and keeps paging. The web does the
 * same, so a reputation whose first fifteen likes are wordless doesn't claim nobody has spoken.
 */
export function showsNoComments(rows: readonly { comment: string | null }[], lastPage: boolean): boolean {
  return lastPage && !rows.some(hasComment);
}
