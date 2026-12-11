import { Card } from "~/components/ui/Card";
import { Skeleton } from "~/components/ui/Skeleton";

/**
 * The profile while it loads (iOS `UserProfileSkeletonView`), in the shapes the web actually
 * paints: the photo, the name and its two meta lines, three stat cells, the two buttons, an About
 * card and the two strip headings. iOS's own skeleton still draws the badges row it no longer
 * shows, and three identical chip rows for About.
 */
export function ProfileSkeleton({ label = "Loading your profile" }: { label?: string } = {}) {
  return (
    <div role="status" aria-label={label}>
      <Skeleton className="mx-auto aspect-2/3 w-full max-w-125 rounded-2xl md:mx-0 md:aspect-4/5 md:max-w-none" />

      <div className="mt-4 flex flex-col items-center gap-2">
        <Skeleton className="h-7 w-48" />
        <Skeleton className="h-4 w-56" />
        <Skeleton className="h-4 w-32" />
      </div>

      <div className="mt-4 flex items-start">
        {[0, 1, 2].map((cell) => (
          <div key={cell} className="flex flex-1 flex-col items-center gap-1.5 py-2">
            <Skeleton className="h-6 w-10" />
            <Skeleton className="h-3 w-14" />
          </div>
        ))}
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2.5">
        <Skeleton className="h-11 rounded-xl" />
        <Skeleton className="h-11 rounded-xl" />
      </div>

      <Card padding="lg" className="mt-4 flex flex-col gap-6">
        <div>
          <Skeleton className="h-5 w-24" />
          <div className="mt-2.5 flex flex-wrap gap-2">
            <Skeleton className="h-6 w-24 rounded-full" />
            <Skeleton className="h-6 w-32 rounded-full" />
            <Skeleton className="h-6 w-20 rounded-full" />
          </div>
        </div>
        <div>
          <Skeleton className="h-5 w-20" />
          <div className="mt-2.5 flex flex-wrap gap-2">
            <Skeleton className="h-6 w-28 rounded-full" />
            <Skeleton className="h-6 w-20 rounded-full" />
          </div>
        </div>
      </Card>

      {["events", "clubs"].map((strip) => (
        <div key={strip} className="mt-6">
          <Skeleton className="h-5 w-24" />
          <div className="mt-3 flex gap-3">
            <Skeleton className="aspect-2/3 w-40 shrink-0 rounded-2xl md:w-44" />
            <Skeleton className="aspect-2/3 w-40 shrink-0 rounded-2xl md:w-44" />
          </div>
        </div>
      ))}
    </div>
  );
}
