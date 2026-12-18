import { Skeleton } from "~/components/ui/Skeleton";

/**
 * A card's shape while the first page loads (iOS `PostSkeleton`): the header row, the photo, the
 * buttons and three chips. The real layout, so nothing moves when the rows arrive.
 */
export function FeedCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-2xl border border-hairline bg-glass" aria-hidden>
      <div className="flex items-center gap-3 p-3">
        <Skeleton className="h-12.5 w-12.5 shrink-0 rounded-full" />
        <div className="flex-1 space-y-2">
          <Skeleton className="h-4 w-1/2 rounded-full" />
          <Skeleton className="h-3 w-1/4 rounded-full" />
        </div>
        <Skeleton className="h-6 w-6 shrink-0 rounded-full" />
      </div>
      <Skeleton className="aspect-square w-full rounded-none" />
      <div className="flex gap-2 px-3 py-2.5">
        {Array.from({ length: 3 }, (_, i) => (
          <Skeleton key={i} className="h-11 w-11 rounded-full" />
        ))}
      </div>
      <div className="flex gap-1.5 px-3 pb-3">
        {/* Literal widths: Tailwind only sees the classes that are written out. */}
        {["w-20", "w-16", "w-24"].map((width) => (
          <Skeleton key={width} className={`h-6 ${width} rounded-full`} />
        ))}
      </div>
    </div>
  );
}
