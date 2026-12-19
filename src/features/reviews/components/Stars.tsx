import { Icon } from "~/components/ui/Icon";
import { MAX_STARS, starCount } from "../logic/stars";

/**
 * A rating, read-only (iOS `RatingView`): five stars, filled up to the value and hollow after it.
 *
 * It is one label to assistive technology — "4 out of 5" — rather than five anonymous shapes, and
 * the stars themselves are hidden, because a screen reader counting five images says nothing useful.
 */
export function Stars({
  value,
  className = "h-4 w-4",
  label,
}: {
  value: number | null | undefined;
  className?: string;
  /** What the number means here, e.g. "Average rating". Left out inside a labelled control. */
  label?: string;
}) {
  const filled = starCount(value);
  return (
    <span
      className="inline-flex items-center gap-0.5"
      role="img"
      aria-label={`${label ? `${label}: ` : ""}${filled} out of ${MAX_STARS}`}
    >
      {Array.from({ length: MAX_STARS }, (_, i) => (
        <Icon
          key={i}
          name="star"
          filled={i < filled}
          className={`${className} ${i < filled ? "text-amber-300" : "text-fg-ghost"}`}
        />
      ))}
    </span>
  );
}
