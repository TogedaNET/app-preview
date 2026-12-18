import { TopBar } from "~/components/layout/TopBar";
import { Skeleton } from "~/components/ui/Skeleton";

/** The event page's own shape while its data lands, so nothing jumps when the real thing arrives. */
export function EventPageSkeleton() {
  return (
    <div className="min-h-dvh">
      <TopBar back="/" />
      <div className="mx-auto w-full max-w-300">
        <div className="md:grid md:grid-cols-2">
          <div className="flex flex-col gap-3 p-6 lg:p-10">
            <Skeleton className="aspect-[9/13] w-full rounded-2xl" />
          </div>
          <div className="flex flex-col gap-5 px-6 pt-2 pb-28 md:py-8 lg:px-10 lg:py-12">
            <Skeleton className="h-9 w-3/4" />
            <div className="flex items-center gap-3">
              <Skeleton className="h-12.5 w-12.5 rounded-full" />
              <div className="flex flex-col gap-2">
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-3 w-20" />
              </div>
            </div>
            <Skeleton className="h-14 w-full rounded-2xl" />
            {[0, 1, 2, 3, 4].map((row) => (
              <Skeleton key={row} className="h-18 w-full rounded-2xl" />
            ))}
          </div>
        </div>
      </div>
      <span className="sr-only" role="status">
        Loading event
      </span>
    </div>
  );
}
