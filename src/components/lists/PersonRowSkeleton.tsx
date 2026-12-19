import { Skeleton } from "~/components/ui/Skeleton";

/** iOS `UserListSkeleton.nameWidths` (`UserListSkeleton.swift:24`), so the bars vary down the list. */
const NAME_WIDTHS = [150, 110, 175, 95, 140, 125, 165, 100, 135, 115, 160, 105];

/** iOS shows eight rows while a people list's first page loads (`UserListSkeleton.swift:26-32`). */
const ROWS = 8;

/**
 * The placeholder rows a people list draws on its first load (iOS `UserListSkeleton`):
 * - `row` — a 60 px circle and a name bar: participants, the waitlist, friends, members;
 * - `request` — the same plus the two decision buttons: join requests.
 *
 * The pulse is staggered by 50 ms a row so it ripples down the list, and the whole thing is hidden
 * from assistive technology and takes no clicks, as iOS hides it too.
 */
export function PersonRowSkeleton({ style = "row", count = ROWS }: { style?: "row" | "request"; count?: number }) {
  return (
    <ul aria-hidden className="pointer-events-none space-y-1">
      {Array.from({ length: count }, (_, i) => {
        const delay = i * 50;
        const width = NAME_WIDTHS[i % NAME_WIDTHS.length] ?? 140;
        return (
          <li key={i} className="flex items-center gap-3 py-2">
            <Skeleton delay={delay} className="h-15 w-15 shrink-0 rounded-full" />
            {style === "row" ? (
              <Skeleton delay={delay} className="h-3.5 rounded-full" width={width} />
            ) : (
              <div className="flex min-w-0 flex-1 flex-col gap-2">
                <Skeleton delay={delay} className="h-3 rounded-full" width={width} />
                <div className="flex gap-2.5">
                  <Skeleton delay={delay} className="h-8 flex-1 rounded-xl" />
                  <Skeleton delay={delay} className="h-8 flex-1 rounded-xl" />
                </div>
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
