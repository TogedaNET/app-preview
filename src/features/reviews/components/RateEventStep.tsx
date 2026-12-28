"use client";

import { Button } from "~/components/ui/Button";
import { Icon } from "~/components/ui/Icon";
import { TextArea } from "~/components/ui/TextArea";
import { MAX_REVIEW_COMMENT_LENGTH } from "~/lib/app-api/schemas/reviews";
import { RATING_REQUIRED_MESSAGE, showsRatingWarning } from "../logic/stars";
import { StarPicker } from "./StarPicker";

/** iOS's placeholder, word for word (`EventReviewView.swift:21`). */
const PLACEHOLDER =
  "Share your experience...\nTell us what you thought about the event. What was the highlight for you? Was there anything that could be improved? Your feedback helps others decide which events to attend and assists organizers in making future events even better. Whether it\u2019s the atmosphere, the music, the people, or the venue, let us know your thoughts! \nRemember to keep your review respectful and constructive \u2013 everyone reads these!";

/**
 * Step one (iOS `EventReviewView`): the event's photo and title, the five stars, and an optional
 * comment. Next is pressable either way — a disabled button cannot explain itself — and a press with
 * no rating shows iOS's warning instead of moving on.
 */
export function RateEventStep({
  title,
  image,
  rating,
  comment,
  pressed,
  onRating,
  onComment,
  onNext,
}: {
  title: string;
  image: string | null;
  rating: number;
  comment: string;
  /** Next has been pressed with no rating: the warning is latched on (adaptation A4). */
  pressed: boolean;
  onRating: (value: number) => void;
  onComment: (value: string) => void;
  onNext: () => void;
}) {
  const warning = showsRatingWarning(pressed, rating);

  return (
    <div className="flex flex-col gap-7">
      <div className="mx-auto w-full max-w-sm">
        {image ? (
          <img
            src={image}
            alt=""
            aria-hidden
            width={600}
            height={800}
            loading="lazy"
            decoding="async"
            className="aspect-[3/4] w-full rounded-2xl object-cover"
          />
        ) : (
          <div className="flex aspect-[3/4] w-full items-center justify-center rounded-2xl bg-elevated/60">
            <Icon name="photo" className="h-14 w-14 text-fg-ghost" strokeWidth={1} />
          </div>
        )}
      </div>

      <h1 className="text-center text-2xl font-bold tracking-tight text-fg">{title}</h1>

      <div>
        <StarPicker value={rating} onChange={onRating} describedBy={warning ? "rating-warning" : undefined} />
        {/* The live region is always here, so the warning is announced when it appears. */}
        <p id="rating-warning" aria-live="polite" className="mt-2 text-center text-sm font-semibold text-red-400">
          {warning && (
            <span className="inline-flex items-center gap-1.5">
              <Icon name="exclamation-circle" className="h-4 w-4" />
              {RATING_REQUIRED_MESSAGE}
            </span>
          )}
        </p>
      </div>

      <TextArea
        label="Comment"
        rows={6}
        value={comment}
        maxLength={MAX_REVIEW_COMMENT_LENGTH}
        onChange={(event) => onComment(event.target.value)}
        placeholder={PLACEHOLDER}
      />

      <Button size="lg" fullWidth onClick={onNext} softDisabled={rating === 0}>
        Next
      </Button>
    </div>
  );
}
