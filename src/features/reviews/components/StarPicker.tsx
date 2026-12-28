"use client";

import { useRef } from "react";
import { Icon } from "~/components/ui/Icon";
import { MAX_STARS } from "../logic/stars";

/**
 * The 1-5 stars as a control (iOS `RatingButtonView`).
 *
 * iOS has five plain buttons, which on the web would be five tab stops and nothing a keyboard could
 * make sense of. This is a radio group instead (SPEC adaptation A3): one tab stop, the arrow keys
 * and Home/End move between the stars, typing 1-5 jumps straight to one, and each star reports its
 * own value, so the control says "3 stars" rather than "button".
 *
 * There is no way back to 0 once a star is picked, as on iOS.
 */
export function StarPicker({
  value,
  onChange,
  describedBy,
}: {
  value: number;
  onChange: (value: number) => void;
  /** The warning line, so the group points at it while the rating is missing. */
  describedBy?: string;
}) {
  const stars = useRef<(HTMLButtonElement | null)[]>([]);

  function move(to: number) {
    const next = Math.min(MAX_STARS, Math.max(1, to));
    onChange(next);
    stars.current[next - 1]?.focus();
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    const key = event.key;
    if (key === "ArrowRight" || key === "ArrowUp") move(value + 1);
    else if (key === "ArrowLeft" || key === "ArrowDown") move(value === 0 ? 1 : value - 1);
    else if (key === "Home") move(1);
    else if (key === "End") move(MAX_STARS);
    else if (/^[1-5]$/.test(key)) move(Number(key));
    else return;
    event.preventDefault();
  }

  return (
    <div
      role="radiogroup"
      aria-label="Your rating"
      aria-describedby={describedBy}
      onKeyDown={onKeyDown}
      className="flex items-center justify-center gap-1"
    >
      {Array.from({ length: MAX_STARS }, (_, i) => {
        const star = i + 1;
        const on = star <= value;
        return (
          <button
            key={star}
            ref={(node) => {
              stars.current[i] = node;
            }}
            type="button"
            role="radio"
            aria-checked={star === value}
            // One tab stop for the group: the arrow keys do the rest.
            tabIndex={star === (value || 1) ? 0 : -1}
            onClick={() => onChange(star)}
            className="flex h-11 w-11 items-center justify-center rounded-full transition-colors hover:bg-glass focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
          >
            <span className="sr-only">{star === 1 ? "1 star" : `${star} stars`}</span>
            <Icon
              name="star"
              filled={on}
              className={`h-7 w-7 transition-colors motion-safe:duration-150 ${on ? "text-amber-300" : "text-fg-ghost"}`}
            />
          </button>
        );
      })}
    </div>
  );
}
