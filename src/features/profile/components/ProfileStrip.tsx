import Link from "next/link";
import type { ReactNode } from "react";
import { Banner } from "~/components/ui/Banner";
import { Button, buttonClasses } from "~/components/ui/Button";
import { Icon, type IconName } from "~/components/ui/Icon";
import { Skeleton } from "~/components/ui/Skeleton";
import { formatBigNumbers } from "~/lib/format/numbers";

/** The card width the strip scrolls; the cards themselves fill it (2:3, as on iOS). */
const CARD = "w-40 shrink-0 md:w-44";

/**
 * The Events and Clubs strips (iOS `EventTab` and `ClubsTab`): a heading with its count and View
 * All, then the cards side by side — or, on your own profile, the empty state with its create
 * button. The count and View All appear only once there are rows, as on iOS.
 *
 * A read that failed says so and offers a retry; it never falls through to the empty state, which
 * would tell someone with fifty events that they have none (ticket 1.10 found that reading of a
 * failure in `usePagedList`). Rows already on screen stay there when a refresh fails.
 */
export function ProfileStrip({
  title,
  count,
  viewAllHref,
  loading,
  failed,
  onRetry,
  empty,
  failedMessage,
  items,
}: {
  title: string;
  count: number;
  viewAllHref: string;
  /** The page is still reading: one placeholder card, no count, no View All. */
  loading: boolean;
  /** The read failed. With no rows to show, that is said out loud instead of an empty state. */
  failed: boolean;
  onRetry: () => void;
  /**
   * iOS's own empty state, with the create destination (a "coming to the web" page until Stage 5).
   * Left out on somebody else's profile (ticket 1.9): iOS doesn't draw the strip at all when
   * another person has nothing in it (`UserProfileView.swift:393-397`), and "Create Event" would be
   * an odd thing to offer on their page.
   */
  empty?: { icon: IconName; title: string; actionLabel: string; actionHref: string };
  /** Replaces "We couldn't load your …", which is the wrong word on somebody else's profile. */
  failedMessage?: string;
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
            // Both strips show iOS's "View All", so the heading goes in the name a screen reader
            // reads out of context. It keeps the visible words, which is what voice control hears.
            aria-label={`View All ${title}`}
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

      {failed && !hasRows && (
        <div className="mt-3">
          <Banner
            tone="error"
            action={
              <Button variant="secondary" size="sm" onClick={onRetry}>
                Try again
              </Button>
            }
          >
            {failedMessage ?? `We couldn't load your ${title.toLowerCase()}.`}
          </Banner>
        </div>
      )}

      {!loading && !failed && !hasRows && empty && (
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
