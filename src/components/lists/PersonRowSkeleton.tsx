import { Skeleton } from "~/components/ui/Skeleton";

/** iOS `UserListSkeleton.nameWidths` (`UserListSkeleton.swift:24`), so the bars vary down the list. */
const NAME_WIDTHS = [150, 110, 175, 95, 140, 125, 165, 100, 135, 115, 160, 105];

/** iOS shows eight rows while a people list's first page loads, and five comments (`:26-32`). */
const ROWS = 8;
const COMMENT_ROWS = 5;

export type RowSkeletonStyle = "row" | "request" | "comment" | "comment-tag";

/**
 * The placeholder rows a people list draws on its first load (iOS `UserListSkeleton`):
 * - `row` — a 60 px circle and a name bar: participants, the waitlist, friends, members;
 * - `request` — the same plus the two decision buttons: join requests;
 * - `comment` / `comment-tag` — a 40 px circle beside a comment bubble, the second with the event
 *   capsule under it: the reputation screen's likes and ratings (`UserListSkeleton.swift:107-126`).
 *   iOS draws five of these, not eight.
 *
 * The pulse is staggered by 50 ms a row so it ripples down the list, and the whole thing is hidden
 * from assistive technology and takes no clicks, as iOS hides it too.
 */
export function PersonRowSkeleton({
  style = "row",
  count,
}: {
  style?: RowSkeletonStyle;
  count?: number;
}) {
  const comment = style === "comment" || style === "comment-tag";
  const rows = count ?? (comment ? COMMENT_ROWS : ROWS);
  return (
    <ul aria-hidden className="pointer-events-none space-y-1">
      {Array.from({ length: rows }, (_, i) => {
        const delay = i * 50;
        const width = NAME_WIDTHS[i % NAME_WIDTHS.length] ?? 140;
        if (comment) {
          return (
            <li key={i} className="flex items-start gap-3 py-2">
              <Skeleton delay={delay} className="h-10 w-10 shrink-0 rounded-full" />
              <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                <Skeleton delay={delay} className="h-14 rounded-2xl" />
                {style === "comment-tag" && (
                  <Skeleton delay={delay} className="h-8 rounded-full" width={width} />
                )}
              </div>
            </li>
          );
        }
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
