/** A placeholder block shaped like the content that is loading. */
export function Skeleton({ className = "" }: { className?: string }) {
  return <div aria-hidden className={`motion-safe:animate-pulse rounded-lg bg-fill-strong ${className}`} />;
}
