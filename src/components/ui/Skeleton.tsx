/**
 * A placeholder block shaped like the content that is loading.
 *
 * `delay` (ms) staggers the pulse down a list and `width` (px) varies the bars, which is what iOS's
 * `UserListSkeleton` does with `blinking(delay:)` and its table of name widths. Both are inline
 * styles because they come from a loop, and Tailwind can only generate classes it can see.
 */
export function Skeleton({
  className = "",
  delay,
  width,
}: {
  className?: string;
  delay?: number;
  width?: number;
}) {
  const style =
    delay || width
      ? { ...(delay ? { animationDelay: `${delay}ms` } : {}), ...(width ? { width } : {}) }
      : undefined;
  return <div aria-hidden style={style} className={`motion-safe:animate-pulse rounded-lg bg-fill-strong ${className}`} />;
}
