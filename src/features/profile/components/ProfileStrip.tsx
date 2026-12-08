import Link from "next/link";
import type { ReactNode } from "react";
import { buttonClasses } from "~/components/ui/Button";
import { Icon, type IconName } from "~/components/ui/Icon";
import { Skeleton } from "~/components/ui/Skeleton";
import { formatBigNumbers } from "~/lib/format/numbers";

/** The card width the strip scrolls; the cards themselves fill it (2:3, as on iOS). */
const CARD = "w-40 shrink-0 md:w-44";

/**
 * The Events and Clubs strips (iOS `EventTab` and `ClubsTab`): a heading with its count and View
 * All, then the cards side by side — or, on your own profile, the empty state with its create
 * button. The count and View All appear only once there are rows, as on iOS.
 */
export function ProfileStrip({
  title,
  count,
  viewAllHref,
  loading,
  empty,
  items,
}: {
  title: string;
  count: number;
  viewAllHref: string;
  /** The page is still reading: one placeholder card, no count, no View All. */
  loading: boolean;
  /** iOS's own empty state, with the create destination (a "coming to the web" page until Stage 5). */
  empty: { icon: IconName; title: string; actionLabel: string; actionHref: string };
  /** The cards with their own keys, or nothing at all when there are none. */
  items: readonly { key: string; card: ReactNode }[];
}) {
  const hasRows = items.length > 0;
  return (
    <section className="mt-6">
      <div className="flex items-center gap-3">
        <h2 className="text-base font-bold text-fg">{title}</h2>
        {hasRows && <span className="text-sm text-fg-muted">{formatBigNumbers(count)}</span>}
        {hasRows && (
          <Link
            href={viewAllHref}
            className="ml-auto rounded-md text-sm font-semibold text-fg transition-colors hover:text-fg-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
          >
            View All
          </Link>
        )}
      </div>

      {loading && !hasRows && (
        <div className="mt-3 flex gap-3">
          <Skeleton className={`${CARD} aspect-2/3 rounded-2xl`} />
          <Skeleton className={`${CARD} aspect-2/3 rounded-2xl`} />
        </div>
      )}

      {hasRows && (
        <ul className="mt-3 flex gap-3 overflow-x-auto pb-2 [scrollbar-color:rgb(255_255_255/0.2)_transparent] [scrollbar-width:thin]">
          {items.map((item) => (
            <li key={item.key} className={CARD}>
              {item.card}
            </li>
          ))}
        </ul>
      )}

      {!loading && !hasRows && (
        <div className="mt-3 flex flex-col items-center gap-3 rounded-2xl border border-hairline bg-glass px-6 py-8 text-center">
          <Icon name={empty.icon} className="h-8 w-8 text-fg-muted" />
          <p className="text-sm font-semibold text-fg">{empty.title}</p>
          <Link href={empty.actionHref} className={buttonClasses({ variant: "primary" })}>
            {empty.actionLabel}
          </Link>
        </div>
      )}
    </section>
  );
}
