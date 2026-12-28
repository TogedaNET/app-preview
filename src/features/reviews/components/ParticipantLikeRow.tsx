"use client";

import { PersonRow } from "~/components/lists/PersonRow";
import { Icon } from "~/components/ui/Icon";
import { TextArea } from "~/components/ui/TextArea";
import { StatusBadge } from "~/features/events/components/people/ParticipantRowView";
import type { ParticipantRow } from "~/lib/app-api/types/events";
import { userPath } from "~/lib/links/urls";
import { MAX_REVIEW_COMMENT_LENGTH } from "~/lib/app-api/schemas/reviews";

/**
 * One person to like (iOS `PostParticipantRatingTab`): their identity, the badge their role or
 * arrival earns, the thumb that likes them, and — once liked — a comment field.
 *
 * iOS hides the comment behind a second button (`RateParticipantsView.swift:303-308`) and the field
 * appears under the row. Here the field opens with the like and stays, which is the same state in
 * one fewer press: a second icon-only button next to the first is a poor pointer target and a
 * confusing tab stop, and the field is the thing it would have revealed.
 *
 * The thumb is a toggle, and the green tint carries the liked state — iOS fills the symbol and puts
 * it on a green disc; the web uses the tint it uses everywhere for "yes, done".
 */
export function ParticipantLikeRow({
  row,
  liked,
  comment,
  onToggle,
  onComment,
}: {
  row: ParticipantRow;
  liked: boolean;
  comment: string;
  onToggle: () => void;
  onComment: (value: string) => void;
}) {
  const name = `${row.firstName} ${row.lastName}`.trim();

  return (
    <div className="border-b border-hairline pb-2 last:border-0">
      <PersonRow
        name={name}
        photo={row.photo}
        userRole={row.userRole}
        href={userPath(row.id)}
        meta={<StatusBadge row={row} />}
        trailing={
          <button
            type="button"
            onClick={onToggle}
            aria-pressed={liked}
            aria-label={liked ? `Remove your like for ${row.firstName}` : `Like ${row.firstName}`}
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus ${
              liked
                ? "border-emerald-500/30 bg-emerald-500/20 text-emerald-300"
                : "border-hairline-strong text-fg-muted hover:bg-glass"
            }`}
          >
            <Icon name="hand-thumb-up" className="h-5 w-5" strokeWidth={liked ? 2 : 1.5} />
          </button>
        }
      />

      {liked && (
        <TextArea
          label={`Your comment about ${row.firstName}`}
          labelHidden
          rows={2}
          value={comment}
          maxLength={MAX_REVIEW_COMMENT_LENGTH}
          onChange={(event) => onComment(event.target.value)}
          placeholder={`Tell us what you liked about ${row.firstName}? (Optional)`}
          className="pb-2 pl-[72px]"
        />
      )}
    </div>
  );
}
