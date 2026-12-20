"use client";

import { type ReactNode, useEffect, useRef } from "react";
import { Button } from "~/components/ui/Button";
import { EmptyState } from "~/components/ui/EmptyState";
import type { IconName } from "~/components/ui/Icon";
import { Skeleton } from "~/components/ui/Skeleton";
import type { PagedList } from "./PeopleList";

const GRID = "grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3";

/**
 * A paged grid of photo cards — a profile's events or clubs (iOS `AllUserEventsView`,
 * `AllUserGroupsView`) and a club's events (`AllClubEventsView`) — with every state those screens
 * share: the skeleton on the first load, the cards, Load more, "No more …" at the end, the empty
 * state, and a first-page failure with Try again.
 *
 * `PeopleList`'s grid-shaped sibling, and it pages the same way: an `IntersectionObserver` also
 * triggers Load more, as iOS's `ListLoadingButton` loads itself `onAppear`, and a page that failed
 * stops the observer so the button becomes a manual retry rather than a loop.
 *
 * A failed **first** page gets its own state. iOS conflates it with "nothing here":
 * `PagedListViewModel.refresh()` only prints the error, so a dropped connection reads as
 * "No events yet" (QA-FINDINGS § 22).
 */
export function CardGrid<T>({
  list,
  emptyIcon,
  emptyTitle,
  failedTitle,
  lastPageLabel,
  children,
}: {
  list: PagedList<T>;
  emptyIcon: IconName;
  emptyTitle: string;
  /** What the first page's failure says, e.g. "Couldn't load the events". */
  failedTitle: string;
  /** iOS's end-of-list line: "No more posts", "No more clubs". */
  lastPageLabel: string;
  /** The cards: one `<li>` per item. */
  children: ReactNode;
}) {
  const sentinel = useRef<HTMLDivElement>(null);
  const canLoadMore = list.hasLoaded && !list.lastPage && !list.pageLoadFailed;

  useEffect(() => {
    const target = sentinel.current;
    if (!target || !canLoadMore) return;
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) void list.loadNextPage();
    });
    observer.observe(target);
    return () => observer.disconnect();
    // `list` is a fresh object on every render; the flags above are what decides.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canLoadMore, list.items.length]);

  if (!list.hasLoaded) {
    return (
      <div className={GRID} aria-hidden>
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="aspect-2/3 w-full rounded-2xl" />
        ))}
      </div>
    );
  }

  if (list.loadFailed) {
    return (
      <EmptyState
        icon="exclamation-circle"
        title={failedTitle}
        message="Check your connection and try again."
        action={
          <Button variant="secondary" onClick={() => void list.refresh()}>
            Try again
          </Button>
        }
      />
    );
  }

  if (list.items.length === 0) return <EmptyState icon={emptyIcon} title={emptyTitle} />;

  return (
    <>
      <ul className={GRID}>{children}</ul>

      {list.lastPage ? (
        <p className="mt-4 border-t border-hairline pt-4 text-center text-sm font-semibold text-fg-muted">
          {lastPageLabel}
        </p>
      ) : (
        <div className="mt-4">
          <div ref={sentinel} aria-hidden className="h-px" />
          <Button
            variant="secondary"
            fullWidth
            loading={list.isLoadingPage}
            loadingLabel="Loading…"
            onClick={() => void list.loadNextPage()}
          >
            {list.pageLoadFailed ? "Try again" : "Load more"}
          </Button>
        </div>
      )}
    </>
  );
}
